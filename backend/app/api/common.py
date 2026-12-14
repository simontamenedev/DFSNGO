"""Helpers shared by the routers: tenant scoping, FK checks, audit history, totals."""
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select

from app.models import AuditLog, LedgerEntry, Program, Tenant, User
from app.schemas.common import HistoryItem, LedgerItem, MoneyTotal


def get_scoped(db, model, obj_id: uuid.UUID, user: User, label: str):
    """One active row. tenant_id None = platform staff (any tenant); otherwise own tenant only.
    Out-of-scope rows are a 404, so existence never leaks across tenants."""
    stmt = select(model).where(model.id == obj_id, model.deleted_at.is_(None))
    if user.tenant_id is not None:
        stmt = stmt.where(model.tenant_id == user.tenant_id)
    obj = db.scalar(stmt)
    if obj is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"{label} not found")
    return obj


def resolve_tenant(db, user: User, body_tenant_id: uuid.UUID | None) -> uuid.UUID:
    """Tenant users always create in their own tenant; platform staff must name one."""
    tenant_id = user.tenant_id or body_tenant_id
    if tenant_id is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "tenant_id is required")
    if user.tenant_id is None and not db.scalar(
        select(Tenant.id).where(Tenant.id == tenant_id, Tenant.deleted_at.is_(None))
    ):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown tenant")
    return tenant_id


def ensure_ref(db, model, ref_id: uuid.UUID, tenant_id: uuid.UUID, label: str) -> None:
    """A referenced row (donor, fund, program...) must exist in the SAME tenant."""
    if not db.scalar(
        select(model.id).where(model.id == ref_id, model.tenant_id == tenant_id, model.deleted_at.is_(None))
    ):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Unknown {label}")


def ensure_program_region(db, program_id: uuid.UUID, user: User) -> None:
    if user.region_id is not None:
        if db.scalar(select(Program.region_id).where(Program.id == program_id)) != user.region_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only manage programs in your region")


def ensure_unique(db, model, tenant_id: uuid.UUID, column: str, value: Any, msg: str,
                  exclude_id: uuid.UUID | None = None) -> None:
    stmt = select(model.id).where(
        model.tenant_id == tenant_id, getattr(model, column) == value, model.deleted_at.is_(None)
    )
    if exclude_id:
        stmt = stmt.where(model.id != exclude_id)
    if db.scalar(stmt):
        raise HTTPException(status.HTTP_409_CONFLICT, msg)


def count_rows(db, model, *where) -> int:
    return db.scalar(select(func.count()).select_from(model).where(*where, model.deleted_at.is_(None))) or 0


def apply_update(obj, data: dict, user: User) -> None:
    for key, value in data.items():
        setattr(obj, key, value)
    obj.updated_by = user.id


def soft_delete(obj, user: User) -> None:
    obj.deleted_at = datetime.now(timezone.utc)
    obj.updated_by = user.id


def to_out(schema, obj, **extra):
    """ORM row -> schema, plus joined/aggregated extras (the extra fields must exist on the schema)."""
    return schema.model_validate(obj).model_copy(update=extra)


def history_for(db, model_name: str, record_id: uuid.UUID) -> list[HistoryItem]:
    rows = db.scalars(
        select(AuditLog).where(AuditLog.model_name == model_name, AuditLog.record_id == record_id)
        .order_by(AuditLog.created_at.desc()).limit(100)
    ).all()
    return [
        HistoryItem(
            id=r.id, action=getattr(r.action, "value", str(r.action)),
            user_name=r.user.full_name if r.user else None,
            created_at=r.created_at, old_values=r.old_values, new_values=r.new_values,
        ) for r in rows
    ]


def ledger_items(db, column, record_id: uuid.UUID, limit: int = 50) -> list[LedgerItem]:
    rows = db.scalars(
        select(LedgerEntry).where(column == record_id, LedgerEntry.deleted_at.is_(None))
        .order_by(LedgerEntry.created_at.desc()).limit(limit)
    ).all()
    return [LedgerItem.model_validate(r) for r in rows]


def money_totals(db, model, *where, by_currency: bool = True, by_status: bool = False) -> list[MoneyTotal]:
    """Count + sum of `amount`, grouped by currency and/or approval_status."""
    cols = ([model.currency] if by_currency else []) + ([model.approval_status] if by_status else [])
    stmt = select(*cols, func.count(), func.coalesce(func.sum(model.amount), 0)).where(
        *where, model.deleted_at.is_(None)
    )
    if cols:
        stmt = stmt.group_by(*cols)
    out = []
    for row in db.execute(stmt).all():
        keys = list(row[: len(cols)])
        n, total = row[len(cols):]
        cur = keys.pop(0) if by_currency else None
        st = keys.pop(0) if by_status else None
        out.append(MoneyTotal(currency=cur, approval_status=getattr(st, "value", st), count=n, total=total))
    return out