"""Read-only: ledger rows are written by services (append-only), never through this API."""
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from app.api.audit_ctx import bind_audit_context
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Fund, LedgerEntry, Program, Tenant, User
from app.schemas.common import LedgerItem
from app.schemas.ledger import LedgerDetail, LedgerOut, LedgerSummaryRow
from app.api.common import to_out
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, apply_filters, make_page, run_search

router = APIRouter(prefix="/ledger", tags=["ledger"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("ledger", "view"))]

SPEC = SearchSpec(
    pk=LedgerEntry.id,
    fields={
        "entry_type": LedgerEntry.entry_type, "amount": LedgerEntry.amount, "currency": LedgerEntry.currency,
        "fund_id": LedgerEntry.fund_id, "fund_name": Fund.name,
        "program_id": LedgerEntry.program_id, "program_name": Program.name, "program_code": Program.code,
        "contribution_id": LedgerEntry.contribution_id, "allocation_id": LedgerEntry.allocation_id,
        "disbursement_id": LedgerEntry.disbursement_id, "reverses_id": LedgerEntry.reverses_id,
        "tenant_name": Tenant.name, "created_at": LedgerEntry.created_at,
    },
    text=[Fund.name, Program.name, Program.code, Tenant.name],
)


def _joins(stmt):
    return (
        stmt.select_from(LedgerEntry)
        .join(Tenant, Tenant.id == LedgerEntry.tenant_id)
        .outerjoin(Fund, Fund.id == LedgerEntry.fund_id)
        .outerjoin(Program, Program.id == LedgerEntry.program_id)
        .where(LedgerEntry.deleted_at.is_(None))
    )


def _base():
    return _joins(select(LedgerEntry, Tenant.name.label("tenant_name"), Fund.name.label("fund_name"),
                         Program.name.label("program_name"), Program.code.label("program_code")))


def _restrict_region(stmt, user: User):
    # entries with no program (e.g. contributions) are hidden from region-limited users
    return stmt.where(Program.region_id == user.region_id) if user.region_id is not None else stmt


def _row(row, cls=LedgerOut, **extra):
    e, t, f, pn, pc = row
    return to_out(cls, e, tenant_name=t, fund_name=f, program_name=pn, program_code=pc, **extra)


@router.get("", response_model=Page[LedgerOut])
def list_ledger(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                tenant_id: uuid.UUID | None = None):
    stmt = _restrict_region(scope(_base(), LedgerEntry, user, tenant_id), user)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([_row(r) for r in rows], total, sq)


# Declared before /{entry_id} so "summary" is not parsed as a UUID.
@router.get("/summary", response_model=list[LedgerSummaryRow])
def ledger_summary(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                   tenant_id: uuid.UUID | None = None):
    """Count + total per entry_type and currency, for the same filters the list accepts."""
    stmt = _joins(select(LedgerEntry.entry_type, LedgerEntry.currency, func.count(),
                         func.coalesce(func.sum(LedgerEntry.amount), 0)))
    stmt = _restrict_region(scope(stmt, LedgerEntry, user, tenant_id), user)
    stmt = apply_filters(stmt, SPEC, sq).group_by(LedgerEntry.entry_type, LedgerEntry.currency)
    return [LedgerSummaryRow(entry_type=t, currency=c, count=n, total=s) for t, c, n, s in db.execute(stmt).all()]


@router.get("/{entry_id}", response_model=LedgerDetail)
def get_ledger_entry(entry_id: uuid.UUID, db: DB, user: CanView):
    stmt = _restrict_region(_base().where(LedgerEntry.id == entry_id), user)
    if user.tenant_id is not None:
        stmt = stmt.where(LedgerEntry.tenant_id == user.tenant_id)
    row = db.execute(stmt).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ledger entry not found")
    e = row[0]
    original = db.get(LedgerEntry, e.reverses_id) if e.reverses_id else None
    reversals = db.scalars(
        select(LedgerEntry).where(LedgerEntry.reverses_id == e.id, LedgerEntry.deleted_at.is_(None))
        .order_by(LedgerEntry.created_at)
    ).all()
    return _row(row, LedgerDetail,
                reverses=LedgerItem.model_validate(original) if original else None,
                reversed_by=[LedgerItem.model_validate(r) for r in reversals])