# app/api/routes/dashboard.py
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter
from sqlalchemy import and_, case, func, select

from app.api.deps import DB, CurrentUser
from app.models import (
    Allocation, Beneficiary, Branch, Contribution, Disbursement, Fund, Program, Region, Tenant,
)
from app.models.enums import ApprovalStatus, UserRole
from app.schemas.dashboard import AgeBucket, BranchPoint, MonthPoint, ProgramRow, SummaryOut, Slice
from app.services.scoping import scope


router = APIRouter(prefix="/dashboard", tags=["dashboard"])

AGE_LABELS = ["0-4", "5-17", "18-34", "35-49", "50-64", "65+", "Unknown"]
DONE = ApprovalStatus.DISBURSED


def _last_months(n: int = 12) -> list[tuple[int, int]]:
    now = datetime.now(timezone.utc)
    y, m, out = now.year, now.month, []
    for _ in range(n):
        out.append((y, m))
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    return out[::-1]


@router.get("/summary", response_model=SummaryOut)
def summary(user: CurrentUser, db: DB, tenant_id: uuid.UUID | None = None,
            program_id: uuid.UUID | None = None, region_id: uuid.UUID | None = None,
            currency: str | None = None):
    region = user.region_id or region_id  # field officers are always limited to their own region
    cur = currency.upper() if currency else None

    def narrow(stmt):  # program / region filters (Program must be in the statement)
        if program_id:
            stmt = stmt.where(Program.id == program_id)
        if region:
            stmt = stmt.where(Program.region_id == region)
        return stmt

    def disb(cols, *outer, done=True):
        stmt = (
            select(*cols).select_from(Disbursement)
            .join(Program, Program.id == Disbursement.program_id)
            .join(Beneficiary, Beneficiary.id == Disbursement.beneficiary_id)
        )
        for target, on in outer:
            stmt = stmt.outerjoin(target, on)
        stmt = stmt.where(Disbursement.deleted_at.is_(None))
        if done:
            stmt = stmt.where(Disbursement.approval_status == DONE)
        if cur:
            stmt = stmt.where(Disbursement.currency == cur)
        return narrow(scope(stmt, Disbursement, user, tenant_id))

    people = func.count(func.distinct(Disbursement.beneficiary_id))
    n = func.count(Disbursement.id)
    amt = func.coalesce(func.sum(Disbursement.amount), 0)

    def slices(key, *outer, done=True, limit=None):
        k = key.label("k")
        stmt = disb([k, people, n, amt], *outer, done=done).group_by(k).order_by(amt.desc())
        if limit:
            stmt = stmt.limit(limit)
        return [Slice(label=str(getattr(r[0], "value", r[0])), beneficiaries=r[1],
                      disbursements=r[2], amount=float(r[3])) for r in db.execute(stmt)]

    by_status = slices(Disbursement.approval_status, done=False)
    by_region = slices(func.coalesce(Region.name, "No region"), (Region, Region.id == Program.region_id))
    by_branch = slices(func.coalesce(Branch.name, "No branch"), (Branch, Branch.id == Disbursement.branch_id), limit=8)
    by_sex = slices(func.coalesce(Beneficiary.sex, "unknown"))

    # Age range x sex (distinct people)
    years = func.date_part("year", func.age(func.current_date(), Beneficiary.date_of_birth))
    bucket = case(
        (Beneficiary.date_of_birth.is_(None), "Unknown"),
        (years < 5, "0-4"), (years < 18, "5-17"), (years < 35, "18-34"),
        (years < 50, "35-49"), (years < 65, "50-64"), else_="65+",
    ).label("b")
    sex = func.coalesce(Beneficiary.sex, "unknown").label("s")
    ages = {label: AgeBucket(label=label) for label in AGE_LABELS}
    for b, s, c, a in db.execute(disb([bucket, sex, people, amt]).group_by(bucket, sex)):
        row = ages[b]
        setattr(row, s if s in ("male", "female") else "unknown", c)
        row.amount += float(a)

    # Last 12 months (missing months are filled with zeros)
    when = func.coalesce(Disbursement.disbursed_at, Disbursement.created_at)
    month = func.date_trunc("month", when).label("m")
    y0, m0 = _last_months()[0]
    cutoff = datetime(y0, m0, 1, tzinfo=timezone.utc)
    got = {f"{r[0]:%Y-%m}": r for r in db.execute(disb([month, n, amt]).where(when >= cutoff).group_by(month))}
    by_month = []
    for y, m in _last_months():
        key = f"{y}-{m:02d}"
        r = got.get(key)
        by_month.append(MonthPoint(month=key, disbursements=r[1] if r else 0, amount=float(r[2]) if r else 0.0))

    # Programs: allocated vs disbursed vs people reached
    allocated = {
        pid: float(a) for pid, a in db.execute(narrow(scope(
            select(Allocation.program_id, func.coalesce(func.sum(Allocation.amount), 0))
            .select_from(Allocation).join(Program, Program.id == Allocation.program_id)
            .where(Allocation.deleted_at.is_(None), Allocation.approval_status == ApprovalStatus.APPROVED)
            .group_by(Allocation.program_id),
            Allocation, user, tenant_id)))
    }
    on = [Disbursement.program_id == Program.id, Disbursement.deleted_at.is_(None), Disbursement.approval_status == DONE]
    if cur:
        on.append(Disbursement.currency == cur)
    prog_stmt = narrow(scope(
        select(Program.id, Program.name, Program.code, Region.name, people, n, amt)
        .select_from(Program)
        .outerjoin(Region, Region.id == Program.region_id)
        .outerjoin(Disbursement, and_(*on))
        .where(Program.deleted_at.is_(None))
        .group_by(Program.id, Program.name, Program.code, Region.name),
        Program, user, tenant_id,
    )).order_by(amt.desc()).limit(10)
    by_program = [
        ProgramRow(id=r[0], name=r[1], code=r[2], region=r[3], beneficiaries=r[4], disbursements=r[5],
                   allocated=allocated.get(r[0], 0.0), disbursed=float(r[6]))
        for r in db.execute(prog_stmt)
    ]
        # Branch map: every branch with coordinates, plus what was delivered through it
    on = [Disbursement.branch_id == Branch.id, Disbursement.deleted_at.is_(None),
          Disbursement.approval_status == DONE]
    if cur:
        on.append(Disbursement.currency == cur)
    if program_id:
        on.append(Disbursement.program_id == program_id)
    pts_stmt = scope(
        select(Branch.id, Branch.name, Branch.code, Region.name, Branch.latitude, Branch.longitude,
               Branch.is_active, people, n, amt)
        .select_from(Branch)
        .join(Region, Region.id == Branch.region_id)
        .outerjoin(Disbursement, and_(*on))
        .where(Branch.deleted_at.is_(None), Branch.latitude.is_not(None), Branch.longitude.is_not(None))
        .group_by(Branch.id, Branch.name, Branch.code, Region.name, Branch.latitude,
                  Branch.longitude, Branch.is_active),
        Branch, user, tenant_id,
    )
    if region:
        pts_stmt = pts_stmt.where(Branch.region_id == region)
    branch_points = [
        BranchPoint(id=r[0], name=r[1], code=r[2], region=r[3], latitude=r[4], longitude=r[5],
                    is_active=r[6], beneficiaries=r[7], disbursements=r[8], amount=float(r[9]))
        for r in db.execute(pts_stmt.order_by(amt.desc()))
    ]

    # Headline numbers
    def live_count(model, *extra, limit_region=False):
        stmt = scope(select(func.count(model.id)).where(model.deleted_at.is_(None), *extra), model, user, tenant_id)
        return db.scalar(narrow(stmt) if limit_region else stmt) or 0

    contributions_total = float(db.scalar(scope(
        select(func.coalesce(func.sum(Contribution.amount), 0)).where(Contribution.deleted_at.is_(None)),
        Contribution, user, tenant_id)) or 0)
    status = {s.label: s for s in by_status}
    is_platform = user.role == UserRole.PLATFORM_ADMIN

    return SummaryOut(
        contributions_total=contributions_total,
        allocated_total=sum(allocated.values()),
        disbursed_total=status["disbursed"].amount if "disbursed" in status else 0.0,
        pending_total=status["pending"].amount if "pending" in status else 0.0,
        funds_count=live_count(Fund),
        programs_count=live_count(Program, limit_region=True),
        tenants_count=(db.scalar(select(func.count(Tenant.id)).where(Tenant.deleted_at.is_(None))) if is_platform else None),
        beneficiaries_registered=live_count(Beneficiary),
        beneficiaries_reached=db.scalar(disb([people])) or 0,
        disbursements_count=db.scalar(disb([n])) or 0,
        pending_count=status["pending"].disbursements if "pending" in status else 0,
        by_status=by_status, by_region=by_region, by_branch=by_branch, by_sex=by_sex,
        by_age=[ages[label] for label in AGE_LABELS], by_month=by_month, by_program=by_program,
        branch_points=branch_points,
    )