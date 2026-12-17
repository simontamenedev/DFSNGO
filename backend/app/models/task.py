"""app/models/task.py (example: merge branch_id into your own model)"""
import uuid

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.tenant_base import TenantEntity


class Task(TenantEntity):
    __tablename__ = "tasks"

    # NULL = general task, not tied to a branch
    branch_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("branches.id"), index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
