import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from app.api.audit_ctx import bind_audit_context
from app.api.common import (
    apply_update, count_rows, ensure_ref, get_scoped, history_for, ledger_items,
    resolve_tenant, soft_delete, to_out,
)
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Contribution, Donor, Fund, LedgerEntry, Tenant, User
from app.schemas.common import HistoryItem
from app.schemas.contribution import (
    ContributionCreate, ContributionDetail, ContributionOut, ContributionUpdate,
)
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/contributions", tags=["contributions"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("contributions", "view"))]
CanCreate = Annotated[User, Depends(require_permission("contributions", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("contributions", "update"))]
CanDelete = Annotated[User, Depends(require_permission("contributions", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

SPEC = SearchSpec(
    pk=Contribution.id,
    fields={
        "amount": Contribution.amount, "currency": Contribution.currency,
        "received_on": Contribution.received_on, "reference": Contribution.reference,
        "donor_id": Contribution.donor_id, "donor_name": Donor.name,
        "fund_id": Contribution.fund_id, "fund_name": Fund.name,
        "tenant_name": Tenant.name,
        "created_at": Contribution.created_at, "updated_at": Contribution.updated_at,
    },
    text=[Contribution.reference, Donor.name, Fund.name, Tenant.name],
    default_sort="-received_on",
)


def _base():
    return (
        select(Contribution, Tenant.name.label("tenant_name"), Donor.name.label("donor_name"),
               Fund.name.label("fund_name"))
        .select_from(Contribution)
        .join(Tenant, Tenant.id == Contribution.tenant_id)
        .join(Donor, Donor.id == Contribution.donor_id)
        .join(Fund, Fund.id == Contribution.fund_id)
        .where(Contribution.deleted_at.is_(None))
    )


def _row(row, cls=ContributionOut, **extra):
    c, t, d, f = row
    return to_out(cls, c, tenant_name=t, donor_name=d, fund_name=f, **extra)


def _fetch(db, contribution_id: uuid.UUID, user: User):
    stmt = _base().where(Contribution.id == contribution_id)
    if user.tenant_id is not None:
        stmt = stmt.where(Contribution.tenant_id == user.tenant_id)
    row = db.execute(stmt).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Contribution not found")
    return row


def _not_in_ledger(db, c: Contribution) -> None:
    if count_rows(db, LedgerEntry, LedgerEntry.contribution_id == c.id):
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "This contribution is already in the ledger; post a reversal instead")


@router.get("", response_model=Page[ContributionOut])
def list_contributions(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                       tenant_id: uuid.UUID | None = None):
    stmt = scope(_base(), Contribution, user, tenant_id)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([_row(r) for r in rows], total, sq)


@router.get("/{contribution_id}", response_model=ContributionDetail)
def get_contribution(contribution_id: uuid.UUID, db: DB, user: CanView):
    row = _fetch(db, contribution_id, user)
    return _row(row, ContributionDetail, updated_at=row[0].updated_at,
                ledger_entries=ledger_items(db, LedgerEntry.contribution_id, row[0].id))


@router.post("", response_model=ContributionOut, status_code=status.HTTP_201_CREATED)
def create_contribution(body: ContributionCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    ensure_ref(db, Donor, body.donor_id, tenant_id, "donor")
    ensure_ref(db, Fund, body.fund_id, tenant_id, "fund")
    c = Contribution(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(c)
    db.commit()
    return _row(_fetch(db, c.id, user))


@router.put("/{contribution_id}", response_model=ContributionOut)
def update_contribution(contribution_id: uuid.UUID, body: ContributionUpdate, db: DB, user: CanUpdate):
    c = _fetch(db, contribution_id, user)[0]
    _not_in_ledger(db, c)
    ensure_ref(db, Donor, body.donor_id, c.tenant_id, "donor")
    ensure_ref(db, Fund, body.fund_id, c.tenant_id, "fund")
    apply_update(c, body.model_dump(), user)
    db.commit()
    return _row(_fetch(db, c.id, user))


@router.delete("/{contribution_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contribution(contribution_id: uuid.UUID, db: DB, user: CanDelete):
    c = _fetch(db, contribution_id, user)[0]
    _not_in_ledger(db, c)
    soft_delete(c, user)
    db.commit()


@router.get("/{contribution_id}/history", response_model=list[HistoryItem])
def contribution_history(contribution_id: uuid.UUID, db: DB, user: CanSeeAudit):
    get_scoped(db, Contribution, contribution_id, user, "Contribution")
    return history_for(db, "Contribution", contribution_id)