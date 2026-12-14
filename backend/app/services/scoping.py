"""One place that decides which rows a user may see.

- platform_admin: everything (optionally narrowed with ?tenant_id=)
- everyone else : only their own tenant
- users with region_id (e.g. field officers): also only their region, on models that have one
"""

import uuid

from sqlalchemy import Select

from app.models.user import User
from app.models.enums import UserRole


def scope(stmt: Select, model, user: User, tenant_id: uuid.UUID | None = None) -> Select:
    stmt = stmt.where(model.deleted_at.is_(None))

    if user.role == UserRole.PLATFORM_ADMIN:
        if tenant_id:
            stmt = stmt.where(model.tenant_id == tenant_id)
        return stmt

    stmt = stmt.where(model.tenant_id == user.tenant_id)
    if user.region_id and hasattr(model, "region_id"):
        stmt = stmt.where(model.region_id == user.region_id)
    return stmt