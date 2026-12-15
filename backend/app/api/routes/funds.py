"""app/api/routes/funds.py: full CRUD (list, detail, create, update, delete, history).
The list response is a Page, which the frontend's useAll() also accepts, so dropdowns keep working."""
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
from app.models import Allocation, Contribution, Donor, Fund, Tenant, User
from app.schemas.common import HistoryItem
from app.schemas.funds import FundContributionItem, FundCreate, FundDetail, FundOut, FundUpdate
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/funds", tags=["funds"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("funds", "view"))]
CanCreate = Annotated[User, Depends(require_permission("funds", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("funds", "update"))]
CanDelete = Annotated[User, Depends(require_permission("funds", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

_count = (
    select(func.count()).select_from(Contribution)
    .where(Contribution.fund_id == Fund.id, Contribution.deleted_at.is_(None)).scalar_subquery()
)

SPEC = SearchSpec(
    pk=Fund.id,
    fields={
        "name": Fund.name, "code": Fund.code, "fund_type": Fund.fund_type, "currency": Fund.currency,
        "description": Fund.description, "tenant_name": Tenant.name,
        "contribution_count": _count,
        "created_at": Fund.created_at, "updated_at": Fund.updated_at,
    },
    text=[Fund.name, Fund.code, Fund.description, Tenant.name],
)


def _out_for(db, f: Fund) -> FundOut:
    return to_out(FundOut, f, tenant_name=db.get(Tenant, f.tenant_id).name,
                  contribution_count=count_rows(db, Contribution, Contribution.fund_id == f.id))


@router.get("", response_model=Page[FundOut])
def list_funds(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
               tenant_id: uuid.UUID | None = None):
    stmt = (
        select(Fund, Tenant.name.label("tenant_name"), _count.label("contribution_count"))
        .select_from(Fund).join(Tenant, Tenant.id == Fund.tenant_id)
        .where(Fund.deleted_at.is_(None))
    )
    stmt = scope(stmt, Fund, user, tenant_id)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([to_out(FundOut, f, tenant_name=t, contribution_count=n) for f, t, n in rows], total, sq)


@router.get("/{fund_id}", response_model=FundDetail)
def get_fund(fund_id: uuid.UUID, db: DB, user: CanView,
             nested_limit: int = Query(25, ge=1, le=200)):
    f = get_scoped(db, Fund, fund_id, user, "Fund")
    rows = db.execute(
        select(Contribution, Donor.name).select_from(Contribution)
        .join(Donor, Donor.id == Contribution.donor_id)
        .where(Contribution.fund_id == f.id, Contribution.deleted_at.is_(None))
        .order_by(Contribution.received_on.desc()).limit(nested_limit)
    ).all()
    return to_out(
        FundDetail, f,
        tenant_name=db.get(Tenant, f.tenant_id).name,
        contribution_count=count_rows(db, Contribution, Contribution.fund_id == f.id),
        allocation_count=count_rows(db, Allocation, Allocation.fund_id == f.id),
        totals=money_totals(db, Contribution, Contribution.fund_id == f.id),
        contributions=[to_out(FundContributionItem, c, donor_name=dn) for c, dn in rows],
    )


@router.post("", response_model=FundOut, status_code=status.HTTP_201_CREATED)
def create_fund(body: FundCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    ensure_unique(db, Fund, tenant_id, "code", body.code, "A fund with this code already exists")
    fund = Fund(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(fund)
    db.commit()
    db.refresh(fund)
    return _out_for(db, fund)


@router.put("/{fund_id}", response_model=FundOut)
def update_fund(fund_id: uuid.UUID, body: FundUpdate, db: DB, user: CanUpdate):
    fund = get_scoped(db, Fund, fund_id, user, "Fund")
    if body.code != fund.code:
        ensure_unique(db, Fund, fund.tenant_id, "code", body.code,
                      "A fund with this code already exists", exclude_id=fund.id)
    if body.currency != fund.currency and count_rows(db, Contribution, Contribution.fund_id == fund.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "The currency can't change once the fund has contributions")
    apply_update(fund, body.model_dump(), user)
    db.commit()
    db.refresh(fund)
    return _out_for(db, fund)


@router.delete("/{fund_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_fund(fund_id: uuid.UUID, db: DB, user: CanDelete):
    fund = get_scoped(db, Fund, fund_id, user, "Fund")
    if count_rows(db, Contribution, Contribution.fund_id == fund.id) or \
            count_rows(db, Allocation, Allocation.fund_id == fund.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Fund has contributions or allocations and cannot be deleted")
    soft_delete(fund, user)
    db.commit()


@router.get("/{fund_id}/history", response_model=list[HistoryItem])
def fund_history(fund_id: uuid.UUID, db: DB, user: CanSeeAudit):
    get_scoped(db, Fund, fund_id, user, "Fund")
    return history_for(db, "Fund", fund_id)