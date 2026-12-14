"""Abstract base for every tenant-scoped table."""

import uuid

from sqlalchemy import ForeignKey, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base_model import BaseEntity


class TenantEntity(BaseEntity):
    """BaseEntity + tenant_id. Inherit from this for all business tables."""

    __abstract__ = True

    tenant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("tenants.id"), nullable=False, index=True
    )
