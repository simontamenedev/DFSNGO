import enum
import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import event, inspect as sa_inspect
from sqlalchemy.orm import Session

from app.models import AuditLog
from app.models.enums import AuditAction

SKIP_COLUMNS = {"updated_at", "updated_by"}


def _json(v):
    if isinstance(v, enum.Enum):
        return v.value
    if isinstance(v, (uuid.UUID, Decimal)):
        return str(v)
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    return v


def _entry(session, obj, action, old, new):
    ctx = session.info.get("audit") or {}
    return AuditLog(
        tenant_id=getattr(obj, "tenant_id", None) or ctx.get("tenant_id"),
        action=action,
        model_name=type(obj).__name__,
        record_id=obj.id,
        user_id=ctx.get("user_id"),
        old_values=old,
        new_values=new,
        ip_address=ctx.get("ip"),
        user_agent=ctx.get("user_agent"),
    )


@event.listens_for(Session, "after_flush")  # after flush: new rows already have ids, history still readable
def audit_after_flush(session, flush_context):
    entries = []

    for obj in list(session.new):
        if isinstance(obj, AuditLog) or not hasattr(obj, "id"):
            continue
        new = {a.key: _json(getattr(obj, a.key))
               for a in sa_inspect(obj).mapper.column_attrs if a.key not in SKIP_COLUMNS}
        entries.append(_entry(session, obj, AuditAction.CREATE, None, new))

    for obj in list(session.dirty):
        if isinstance(obj, AuditLog) or not hasattr(obj, "id") or not session.is_modified(obj):
            continue
        state = sa_inspect(obj)
        old, new = {}, {}
        for a in state.mapper.column_attrs:
            if a.key in SKIP_COLUMNS:
                continue
            h = state.attrs[a.key].history
            if h.has_changes():
                old[a.key] = _json(h.deleted[0]) if h.deleted else None
                new[a.key] = _json(h.added[0]) if h.added else None
        if not new:
            continue
        soft_deleted = bool(new.get("deleted_at")) and not old.get("deleted_at")
        entries.append(_entry(session, obj, AuditAction.DELETE if soft_deleted else AuditAction.UPDATE, old, new))

    if entries:
        session.add_all(entries)  # commit() keeps flushing until clean; AuditLog is skipped above, so no loop