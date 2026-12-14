"""Automatic audit trail: every insert / update / soft-delete / delete of a
BaseEntity row is written to audit_logs in the SAME transaction as the change
(so a rolled-back change leaves no audit row, and a committed one always has one).

Enable once:  `import app.core.audit  # noqa` in app/main.py.
Requires AuditAction to have CREATE, UPDATE, DELETE members.

Note: old values are only known for attributes that are loaded when you change them.
Load the row (select/get) in the request, then mutate it, as the endpoints do; do not
mutate an object that was expired by an earlier commit in the same session.
"""
import datetime as dt
import enum
import uuid
from decimal import Decimal
from typing import Any

from sqlalchemy import event, inspect
from sqlalchemy.orm import Session

IGNORED = {"created_at", "updated_at", "created_by", "updated_by"}
MASKED = {"password_hash"}


def _json(v: Any) -> Any:
    if isinstance(v, (uuid.UUID, Decimal)):
        return str(v)
    if isinstance(v, (dt.datetime, dt.date)):
        return v.isoformat()
    if isinstance(v, enum.Enum):
        return v.value
    return v


def _val(key: str, v: Any) -> Any:
    return "***" if key in MASKED and v is not None else _json(v)


def _snapshot(obj) -> dict[str, Any]:
    mapper = inspect(obj).mapper
    return {a.key: _val(a.key, getattr(obj, a.key, None)) for a in mapper.column_attrs if a.key not in IGNORED}


def _changes(obj) -> tuple[dict, dict]:
    old, new = {}, {}
    state = inspect(obj)
    for a in state.mapper.column_attrs:
        if a.key in IGNORED:
            continue
        hist = state.attrs[a.key].history
        if not hist.has_changes():
            continue
        old[a.key] = _val(a.key, hist.deleted[0] if hist.deleted else None)
        new[a.key] = _val(a.key, hist.added[0] if hist.added else None)
    return old, new


def _before_flush(session: Session, flush_context, instances) -> None:
    from app.models import AuditLog
    from app.models.base_model import BaseEntity
    from app.models.enums import AuditAction

    ctx = session.info.get("audit") or {}

    def make(obj, action, old, new):
        return AuditLog(
            tenant_id=getattr(obj, "tenant_id", None),
            action=action,
            model_name=type(obj).__name__,
            record_id=obj.id,
            user_id=ctx.get("user_id"),
            old_values=old,
            new_values=new,
            ip_address=ctx.get("ip"),
            user_agent=ctx.get("user_agent"),
        )

    logs = []
    for obj in session.new:
        if isinstance(obj, BaseEntity):
            if obj.id is None:
                obj.id = uuid.uuid4()  # need the PK now to reference it
            logs.append(make(obj, AuditAction.CREATE, None, _snapshot(obj)))

    for obj in session.dirty:
        if not isinstance(obj, BaseEntity) or not session.is_modified(obj, include_collections=False):
            continue
        old, new = _changes(obj)
        if not new:
            continue
        soft_deleted = new.get("deleted_at") is not None and old.get("deleted_at") is None
        logs.append(make(obj, AuditAction.DELETE if soft_deleted else AuditAction.UPDATE, old, new))

    for obj in session.deleted:
        if isinstance(obj, BaseEntity):
            logs.append(make(obj, AuditAction.DELETE, _snapshot(obj), None))

    session.add_all(logs)


event.listen(Session, "before_flush", _before_flush)


def log_event(db: Session, action, model_name: str, record_id: uuid.UUID, *, old=None, new=None) -> None:
    """Manual entry for actions that are not row changes (login, export, ...)."""
    from app.models import AuditLog

    ctx = db.info.get("audit") or {}
    db.add(AuditLog(
        tenant_id=ctx.get("tenant_id"), action=action, model_name=model_name, record_id=record_id,
        user_id=ctx.get("user_id"), old_values=old, new_values=new,
        ip_address=ctx.get("ip"), user_agent=ctx.get("user_agent"),
    ))