import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select

from app.api.audit_ctx import bind_audit_context
from app.api.common import (
    apply_update, count_rows, ensure_unique, history_for, money_totals, resolve_tenant, soft_delete, to_out,
)
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Allocation, Beneficiary, Disbursement, Fund, Program, Region, Tenant, User
from app.schemas.common import HistoryItem
from app.schemas.program import ProgramCreate, ProgramOut, ProgramUpdate
from app.schemas.program_detail import (
    ProgramAllocationItem, ProgramDetail, ProgramDisbursementItem,
)
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/programs", tags=["programs"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("programs", "view"))]
CanCreate = Annotated[User, Depends(require_permission("programs", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("programs", "update"))]
CanDelete = Annotated[User, Depends(require_permission("programs", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

_alloc_count = (
    select(func.count()).select_from(Allocation)
    .where(Allocation.program_id == Program.id, Allocation.deleted_at.is_(None)).scalar_subquery()
)
_disb_count = (
    select(func.count()).select_from(Disbursement)
    .where(Disbursement.program_id == Program.id, Disbursement.deleted_at.is_(None)).scalar_subquery()
)

SPEC = SearchSpec(
    pk=Program.id,
    fields={
        "name": Program.name, "code": Program.code, "description": Program.description,
        "start_date": Program.start_date, "end_date": Program.end_date,
        "region_id": Program.region_id, "region_name": Region.name, "region_code": Region.code,
        "tenant_name": Tenant.name,
        "allocation_count": _alloc_count, "disbursement_count": _disb_count,
        "created_at": Program.created_at, "updated_at": Program.updated_at,
    },
    text=[Program.name, Program.code, Program.description, Region.name, Tenant.name],
)


# ---------- helpers ----------

def _out(p: Program, tenant_name: str, region_name: str | None) -> ProgramOut:
    return ProgramOut(
        id=p.id, tenant_id=p.tenant_id, tenant_name=tenant_name, name=p.name, code=p.code,
        region_id=p.region_id, region_name=region_name, start_date=p.start_date,
        end_date=p.end_date, description=p.description,
    )


def _out_for(db, p: Program) -> ProgramOut:
    tenant = db.get(Tenant, p.tenant_id)
    return _out(p, tenant.name, p.region.name if p.region else None)


def _get(db, program_id: uuid.UUID, user: User) -> Program:
    """Visibility is identical to the list endpoint: scope() decides tenant access, region-limited users see their region only.

    Using scope() here (instead of a hand-written tenant check) guarantees that any row the list shows can also be opened.
    """
    stmt = select(Program).where(Program.id == program_id, Program.deleted_at.is_(None))
    stmt = scope(stmt, Program, user, None)  # None = no explicit tenant filter requested
    if user.region_id is not None:
        stmt = stmt.where(Program.region_id == user.region_id)
    program = db.scalar(stmt)
    if program is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Program not found")
    return program


def _check_region(db, region_id: uuid.UUID | None, user: User) -> None:
    if region_id and not db.scalar(select(Region.id).where(Region.id == region_id, Region.deleted_at.is_(None))):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown region")
    if user.region_id and region_id != user.region_id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only manage programs in your region")


def _check_dates(start, end) -> None:
    if start and end and end < start:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "end_date must be on or after start_date")


# ---------- endpoints ----------

@router.get("", response_model=Page[ProgramOut])
def list_programs(
    db: DB,
    user: CanView,
    sq: Annotated[SearchQuery, Depends()],
    tenant_id: uuid.UUID | None = None,  # platform staff only (handled by scope())
):
    stmt = (
        select(Program, Tenant.name.label("tenant_name"), Region.name.label("region_name"))
        .select_from(Program)
        .join(Tenant, Tenant.id == Program.tenant_id)
        .outerjoin(Region, Region.id == Program.region_id)
        .where(Program.deleted_at.is_(None))
    )
    stmt = scope(stmt, Program, user, tenant_id)
    if user.region_id is not None:
        stmt = stmt.where(Program.region_id == user.region_id)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([_out(p, t, r) for p, t, r in rows], total, sq)


@router.get("/{program_id}", response_model=ProgramDetail)
def get_program(program_id: uuid.UUID, db: DB, user: CanView,
                nested_limit: int = Query(25, ge=1, le=200, description="Max rows per nested list")):
    p = _get(db, program_id, user)
    allocs = db.execute(
        select(Allocation, Fund.name).select_from(Allocation).join(Fund, Fund.id == Allocation.fund_id)
        .where(Allocation.program_id == p.id, Allocation.deleted_at.is_(None))
        .order_by(Allocation.created_at.desc()).limit(nested_limit)
    ).all()
    disbs = db.execute(
        select(Disbursement, Beneficiary.full_name).select_from(Disbursement)
        .join(Beneficiary, Beneficiary.id == Disbursement.beneficiary_id)
        .where(Disbursement.program_id == p.id, Disbursement.deleted_at.is_(None))
        .order_by(Disbursement.created_at.desc()).limit(nested_limit)
    ).all()
    return ProgramDetail(
        **_out_for(db, p).model_dump(),
        created_at=p.created_at, updated_at=p.updated_at,
        allocation_count=count_rows(db, Allocation, Allocation.program_id == p.id),
        disbursement_count=count_rows(db, Disbursement, Disbursement.program_id == p.id),
        allocated=money_totals(db, Allocation, Allocation.program_id == p.id, by_currency=False, by_status=True),
        disbursed=money_totals(db, Disbursement, Disbursement.program_id == p.id, by_status=True),
        allocations=[to_out(ProgramAllocationItem, a, fund_name=fn) for a, fn in allocs],
        disbursements=[to_out(ProgramDisbursementItem, d, beneficiary_name=bn) for d, bn in disbs],
    )


@router.post("", response_model=ProgramOut, status_code=status.HTTP_201_CREATED)
def create_program(body: ProgramCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    _check_region(db, body.region_id, user)
    _check_dates(body.start_date, body.end_date)
    ensure_unique(db, Program, tenant_id, "code", body.code, "This program code is already used")

    program = Program(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(program)
    db.commit()  # audit row (CREATE) written in this same transaction
    db.refresh(program)
    return _out_for(db, program)


@router.put("/{program_id}", response_model=ProgramOut)
def update_program(program_id: uuid.UUID, body: ProgramUpdate, db: DB, user: CanUpdate):
    program = _get(db, program_id, user)
    _check_region(db, body.region_id, user)
    _check_dates(body.start_date, body.end_date)
    if body.code != program.code:
        ensure_unique(db, Program, program.tenant_id, "code", body.code,
                      "This program code is already used", exclude_id=program.id)
    apply_update(program, body.model_dump(), user)  # ProgramUpdate must not contain tenant_id
    db.commit()
    db.refresh(program)
    return _out_for(db, program)


@router.delete("/{program_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_program(program_id: uuid.UUID, db: DB, user: CanDelete):
    program = _get(db, program_id, user)
    if count_rows(db, Allocation, Allocation.program_id == program.id) or \
       count_rows(db, Disbursement, Disbursement.program_id == program.id):
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "Program has allocations or disbursements and cannot be deleted")
    soft_delete(program, user)
    db.commit()


@router.get("/{program_id}/history", response_model=list[HistoryItem])
def program_history(program_id: uuid.UUID, db: DB, user: CanSeeAudit):
    _get(db, program_id, user)
    return history_for(db, "Program", program_id)