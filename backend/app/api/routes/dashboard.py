import uuid

from fastapi import APIRouter
from sqlalchemy import func, select

from app.api.deps import DB, CurrentUser
from app.models import Allocation, Contribution, Disbursement, Fund, Program, Region, Tenant
from app.models.enums import ApprovalStatus, UserRole
from app.schemas.dashboard import RegionCount, SummaryOut
from app.services.scoping import scope

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=SummaryOut)
def summary(user: CurrentUser, db: DB, tenant_id: uuid.UUID | None = None):
    def total(model, *conds) -> float:
        stmt = scope(select(func.coalesce(func.sum(model.amount), 0)), model, user, tenant_id)
        return float(db.scalar(stmt.where(*conds)) or 0)

    def count(model) -> int:
        return db.scalar(scope(select(func.count(model.id)), model, user, tenant_id)) or 0

    by_region = db.execute(
        scope(
            select(Region.name, func.count(Program.id))
            .join(Program, Program.region_id == Region.id)
            .group_by(Region.name)
            .order_by(func.count(Program.id).desc()),
            Program, user, tenant_id,
        )
    ).all()

    is_platform = user.role == UserRole.PLATFORM_ADMIN
    return SummaryOut(
        contributions_total=total(Contribution),
        allocated_total=total(Allocation, Allocation.approval_status == ApprovalStatus.APPROVED),
        disbursed_total=total(Disbursement, Disbursement.approval_status == ApprovalStatus.DISBURSED),
        funds_count=count(Fund),
        programs_count=count(Program),
        tenants_count=(
            db.scalar(select(func.count(Tenant.id)).where(Tenant.deleted_at.is_(None)))
            if is_platform else None
        ),
        programs_by_region=[RegionCount(region=r, programs=n) for r, n in by_region],
    )