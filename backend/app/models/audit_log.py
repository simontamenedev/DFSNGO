"""Who changed what, when. Matches app.schemas.audit.AuditLogRead.

Deliberately NOT a BaseEntity: audit rows are append-only (no status, no
updated_at, no soft delete, no created_by/updated_by pointing at themselves).
"""

import uuid
from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Uuid, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.base_model import enum_column
from app.models.enums import AuditAction
from app.models.user import User

# JSONB on Postgres, plain JSON elsewhere (e.g. SQLite in tests)
JsonType = JSON().with_variant(JSONB(), "postgresql")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)

    # NULL for platform-admin / system actions that are not tied to one tenant
    tenant_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("tenants.id"), index=True
    )

    action: Mapped[AuditAction] = mapped_column(enum_column(AuditAction), nullable=False)
    model_name: Mapped[str] = mapped_column(String(100), nullable=False)  # e.g. "Fund"
    record_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)    # PK of the row

    user_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"))
    user: Mapped[User | None] = relationship(lazy="selectin", foreign_keys=[user_id])

    old_values: Mapped[dict | None] = mapped_column(JsonType)
    new_values: Mapped[dict | None] = mapped_column(JsonType)

    ip_address: Mapped[str | None] = mapped_column(String(45))   # fits IPv6
    user_agent: Mapped[str | None] = mapped_column(String(500))

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    __table_args__ = (
        Index("ix_audit_model_record", "model_name", "record_id"),
        Index("ix_audit_tenant_created", "tenant_id", "created_at"),
        Index("ix_audit_user_created", "user_id", "created_at"),
    )
