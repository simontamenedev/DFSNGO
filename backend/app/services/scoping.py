import uuid

from sqlalchemy import Select

from app.models.user import User
from app.models.enums import UserRole
from app.models.region import Region  # adjust to your path
from app.models.branch import Branch  # adjust to your path

# reference data with no tenant owner
SHARED_MODELS = (Region, Branch)


def _apply_tenant(stmt: Select, model, tenant_id: uuid.UUID) -> Select:
    if model in SHARED_MODELS:
        return stmt
    # any other model without tenant_id raises here instead of leaking rows
    return stmt.where(model.tenant_id == tenant_id)


def scope(stmt: Select, model, user: User, tenant_id: uuid.UUID | None = None) -> Select:
    stmt = stmt.where(model.deleted_at.is_(None))

    if user.role == UserRole.PLATFORM_ADMIN:
        if tenant_id:
            stmt = _apply_tenant(stmt, model, tenant_id)
        return stmt

    stmt = _apply_tenant(stmt, model, user.tenant_id)
    if user.region_id and hasattr(model, "region_id"):
        stmt = stmt.where(model.region_id == user.region_id)
    return stmt