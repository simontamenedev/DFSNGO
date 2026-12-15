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
from app.models import Beneficiary, Disbursement, Program, Tenant, User
from app.schemas.beneficiary import (
    BeneficiaryCreate, BeneficiaryDetail, BeneficiaryDisbursementItem, BeneficiaryOut, BeneficiaryUpdate,
)
from app.schemas.common import HistoryItem
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/beneficiaries", tags=["beneficiaries"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("beneficiaries", "view"))]
CanCreate = Annotated[User, Depends(require_permission("beneficiaries", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("beneficiaries", "update"))]
CanDelete = Annotated[User, Depends(require_permission("beneficiaries", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

_count = (
    select(func.count()).select_from(Disbursement)
    .where(Disbursement.beneficiary_id == Beneficiary.id, Disbursement.deleted_at.is_(None)).scalar_subquery()
)

# national_id is filterable (duplicate checks) but NOT in the free-text columns.
# bank_account / mobile_money_number are intentionally not searchable.
SPEC = SearchSpec(
    pk=Beneficiary.id,
    fields={
        "name": Beneficiary.full_name,   # alias: the shared dropdown hook sorts by "name"
        "external_ref": Beneficiary.external_ref, "full_name": Beneficiary.full_name,
        "national_id": Beneficiary.national_id, "phone": Beneficiary.phone, "region": Beneficiary.region,
        "household_size": Beneficiary.household_size, "tenant_name": Tenant.name,
        "disbursement_count": _count,
        "created_at": Beneficiary.created_at, "updated_at": Beneficiary.updated_at,
    },
    text=[Beneficiary.full_name, Beneficiary.external_ref, Beneficiary.phone, Beneficiary.region, Tenant.name],
)


def _out_for(db, b: Beneficiary) -> BeneficiaryOut:
    return to_out(BeneficiaryOut, b, tenant_name=db.get(Tenant, b.tenant_id).name,
                  disbursement_count=count_rows(db, Disbursement, Disbursement.beneficiary_id == b.id))


@router.get("", response_model=Page[BeneficiaryOut])
def list_beneficiaries(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                       tenant_id: uuid.UUID | None = None):
    stmt = (
        select(Beneficiary, Tenant.name.label("tenant_name"), _count.label("disbursement_count"))
        .select_from(Beneficiary).join(Tenant, Tenant.id == Beneficiary.tenant_id)
        .where(Beneficiary.deleted_at.is_(None))
    )
    stmt = scope(stmt, Beneficiary, user, tenant_id)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([to_out(BeneficiaryOut, b, tenant_name=t, disbursement_count=n) for b, t, n in rows],
                     total, sq)


@router.get("/{beneficiary_id}", response_model=BeneficiaryDetail)
def get_beneficiary(beneficiary_id: uuid.UUID, db: DB, user: CanView,
                    nested_limit: int = Query(25, ge=1, le=200)):
    b = get_scoped(db, Beneficiary, beneficiary_id, user, "Beneficiary")
    rows = db.execute(
        select(Disbursement, Program.name).select_from(Disbursement)
        .join(Program, Program.id == Disbursement.program_id)
        .where(Disbursement.beneficiary_id == b.id, Disbursement.deleted_at.is_(None))
        .order_by(Disbursement.created_at.desc()).limit(nested_limit)
    ).all()
    return to_out(
        BeneficiaryDetail, b,
        tenant_name=db.get(Tenant, b.tenant_id).name,
        disbursement_count=count_rows(db, Disbursement, Disbursement.beneficiary_id == b.id),
        totals=money_totals(db, Disbursement, Disbursement.beneficiary_id == b.id, by_status=True),
        disbursements=[to_out(BeneficiaryDisbursementItem, d, program_name=pn) for d, pn in rows],
    )


@router.post("", response_model=BeneficiaryOut, status_code=status.HTTP_201_CREATED)
def create_beneficiary(body: BeneficiaryCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    ensure_unique(db, Beneficiary, tenant_id, "external_ref", body.external_ref,
                  "This external reference is already used")
    b = Beneficiary(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(b)
    db.commit()
    db.refresh(b)
    return _out_for(db, b)


@router.put("/{beneficiary_id}", response_model=BeneficiaryOut)
def update_beneficiary(beneficiary_id: uuid.UUID, body: BeneficiaryUpdate, db: DB, user: CanUpdate):
    b = get_scoped(db, Beneficiary, beneficiary_id, user, "Beneficiary")
    if body.external_ref != b.external_ref:
        ensure_unique(db, Beneficiary, b.tenant_id, "external_ref", body.external_ref,
                      "This external reference is already used", exclude_id=b.id)
    apply_update(b, body.model_dump(), user)
    db.commit()
    db.refresh(b)
    return _out_for(db, b)


@router.delete("/{beneficiary_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_beneficiary(beneficiary_id: uuid.UUID, db: DB, user: CanDelete):
    b = get_scoped(db, Beneficiary, beneficiary_id, user, "Beneficiary")
    if count_rows(db, Disbursement, Disbursement.beneficiary_id == b.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Beneficiary has disbursements and cannot be deleted")
    soft_delete(b, user)
    db.commit()


@router.get("/{beneficiary_id}/history", response_model=list[HistoryItem])
def beneficiary_history(beneficiary_id: uuid.UUID, db: DB, user: CanSeeAudit):
    get_scoped(db, Beneficiary, beneficiary_id, user, "Beneficiary")
    return history_for(db, "Beneficiary", beneficiary_id)