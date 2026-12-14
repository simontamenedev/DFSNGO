import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select

from app.api.audit_ctx import bind_audit_context
from app.api.common import (
    apply_update, count_rows, ensure_unique, get_scoped, history_for, money_totals,
    resolve_tenant, soft_delete, to_out,
)
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Contribution, Donor, Fund, Tenant, User
from app.schemas.common import HistoryItem
from app.schemas.donor import (
    DonorContributionItem, DonorCreate, DonorDetail, DonorOut, DonorUpdate,
)
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/donors", tags=["donors"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("donors", "view"))]
CanCreate = Annotated[User, Depends(require_permission("donors", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("donors", "update"))]
CanDelete = Annotated[User, Depends(require_permission("donors", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

_count = (
    select(func.count()).select_from(Contribution)
    .where(Contribution.donor_id == Donor.id, Contribution.deleted_at.is_(None)).scalar_subquery()
)
_last = (
    select(func.max(Contribution.received_on)).select_from(Contribution)
    .where(Contribution.donor_id == Donor.id, Contribution.deleted_at.is_(None)).scalar_subquery()
)

SPEC = SearchSpec(
    pk=Donor.id,
    fields={
        "name": Donor.name, "donor_type": Donor.donor_type, "email": Donor.email, "phone": Donor.phone,
        "notes": Donor.notes, "tenant_name": Tenant.name,
        "contribution_count": _count, "last_contribution_on": _last,
        "created_at": Donor.created_at, "updated_at": Donor.updated_at,
    },
    text=[Donor.name, Donor.email, Donor.phone, Donor.notes, Tenant.name],
)


def _out_for(db, d: Donor) -> DonorOut:
    return to_out(DonorOut, d, tenant_name=db.get(Tenant, d.tenant_id).name,
                  contribution_count=count_rows(db, Contribution, Contribution.donor_id == d.id))


@router.get("", response_model=Page[DonorOut])
def list_donors(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                tenant_id: uuid.UUID | None = None):
    stmt = (
        select(Donor, Tenant.name.label("tenant_name"), _count.label("contribution_count"))
        .select_from(Donor).join(Tenant, Tenant.id == Donor.tenant_id)
        .where(Donor.deleted_at.is_(None))
    )
    stmt = scope(stmt, Donor, user, tenant_id)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([to_out(DonorOut, d, tenant_name=t, contribution_count=n) for d, t, n in rows], total, sq)


@router.get("/{donor_id}", response_model=DonorDetail)
def get_donor(donor_id: uuid.UUID, db: DB, user: CanView,
              nested_limit: int = Query(25, ge=1, le=200)):
    d = get_scoped(db, Donor, donor_id, user, "Donor")
    rows = db.execute(
        select(Contribution, Fund.name).select_from(Contribution).join(Fund, Fund.id == Contribution.fund_id)
        .where(Contribution.donor_id == d.id, Contribution.deleted_at.is_(None))
        .order_by(Contribution.received_on.desc()).limit(nested_limit)
    ).all()
    return to_out(
        DonorDetail, d,
        tenant_name=db.get(Tenant, d.tenant_id).name,
        contribution_count=count_rows(db, Contribution, Contribution.donor_id == d.id),
        totals=money_totals(db, Contribution, Contribution.donor_id == d.id),
        contributions=[to_out(DonorContributionItem, c, fund_name=fn) for c, fn in rows],
    )


@router.post("", response_model=DonorOut, status_code=status.HTTP_201_CREATED)
def create_donor(body: DonorCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    ensure_unique(db, Donor, tenant_id, "name", body.name, "A donor with this name already exists")
    donor = Donor(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(donor)
    db.commit()
    db.refresh(donor)
    return _out_for(db, donor)


@router.put("/{donor_id}", response_model=DonorOut)
def update_donor(donor_id: uuid.UUID, body: DonorUpdate, db: DB, user: CanUpdate):
    donor = get_scoped(db, Donor, donor_id, user, "Donor")
    if body.name != donor.name:
        ensure_unique(db, Donor, donor.tenant_id, "name", body.name,
                      "A donor with this name already exists", exclude_id=donor.id)
    apply_update(donor, body.model_dump(), user)
    db.commit()
    db.refresh(donor)
    return _out_for(db, donor)


@router.delete("/{donor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_donor(donor_id: uuid.UUID, db: DB, user: CanDelete):
    donor = get_scoped(db, Donor, donor_id, user, "Donor")
    if count_rows(db, Contribution, Contribution.donor_id == donor.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Donor has contributions and cannot be deleted")
    soft_delete(donor, user)
    db.commit()


@router.get("/{donor_id}/history", response_model=list[HistoryItem])
def donor_history(donor_id: uuid.UUID, db: DB, user: CanSeeAudit):
    get_scoped(db, Donor, donor_id, user, "Donor")
    return history_for(db, "Donor", donor_id)