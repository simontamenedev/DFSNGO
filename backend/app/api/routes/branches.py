"""app/api/routes/branches.py: list, detail, create, update, delete, history."""
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from app.api.audit_ctx import bind_audit_context
from app.api.common import (
    apply_update, count_rows, ensure_unique, history_for, resolve_tenant, soft_delete, to_out,
)
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Branch, Disbursement, Region, Tenant, User
from app.schemas.branch_schemas import BranchCreate, BranchDetail, BranchOut, BranchUpdate
from app.schemas.common import HistoryItem
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/branches", tags=["branches"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("branches", "view"))]
CanCreate = Annotated[User, Depends(require_permission("branches", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("branches", "update"))]
CanDelete = Annotated[User, Depends(require_permission("branches", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

_count = (
    select(func.count()).select_from(Disbursement)
    .where(Disbursement.branch_id == Branch.id, Disbursement.deleted_at.is_(None)).scalar_subquery()
)

SPEC = SearchSpec(
    pk=Branch.id,
    fields={
        "name": Branch.name, "code": Branch.code, "name_am": Branch.name_am,
        "address": Branch.address, "phone": Branch.phone, "is_active": Branch.is_active,
        "region_id": Branch.region_id, "region_name": Region.name,
        "latitude": Branch.latitude, "longitude": Branch.longitude, "area_km2": Branch.area_km2,
        "tenant_name": Tenant.name, "disbursement_count": _count,
        "created_at": Branch.created_at, "updated_at": Branch.updated_at,
    },
    text=[Branch.name, Branch.code, Branch.name_am, Branch.address, Region.name, Tenant.name],
)


def _base():
    return (
        select(Branch, Tenant.name.label("tenant_name"), Region.name.label("region_name"),
               _count.label("disbursement_count"))
        .select_from(Branch)
        .join(Tenant, Tenant.id == Branch.tenant_id)
        .join(Region, Region.id == Branch.region_id)
        .where(Branch.deleted_at.is_(None))
    )


def _restrict_region(stmt, user: User):
    """Region-limited users (field officers) only see branches of their own region."""
    return stmt.where(Branch.region_id == user.region_id) if user.region_id is not None else stmt


def _row(row, cls=BranchOut, **extra):
    b, tenant_name, region_name, n = row
    return to_out(cls, b, tenant_name=tenant_name, region_name=region_name, disbursement_count=n, **extra)


def _fetch(db, branch_id: uuid.UUID, user: User):
    stmt = _restrict_region(_base().where(Branch.id == branch_id), user)
    if user.tenant_id is not None:
        stmt = stmt.where(Branch.tenant_id == user.tenant_id)
    row = db.execute(stmt).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Branch not found")
    return row


def _ensure_region(db, region_id: uuid.UUID, user: User) -> None:
    region = db.get(Region, region_id)
    if region is None or getattr(region, "deleted_at", None) is not None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Region not found")
    if user.region_id is not None and region_id != user.region_id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "You can only manage branches in your own region")


@router.get("", response_model=Page[BranchOut])
def list_branches(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                  tenant_id: uuid.UUID | None = None):
    stmt = _restrict_region(scope(_base(), Branch, user, tenant_id), user)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([_row(r) for r in rows], total, sq)


@router.get("/{branch_id}", response_model=BranchDetail)
def get_branch(branch_id: uuid.UUID, db: DB, user: CanView):
    row = _fetch(db, branch_id, user)
    return _row(row, BranchDetail, updated_at=row[0].updated_at)


@router.post("", response_model=BranchOut, status_code=status.HTTP_201_CREATED)
def create_branch(body: BranchCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    _ensure_region(db, body.region_id, user)
    ensure_unique(db, Branch, tenant_id, "code", body.code, "A branch with this code already exists")
    b = Branch(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(b)
    db.commit()
    return _row(_fetch(db, b.id, user))


@router.put("/{branch_id}", response_model=BranchOut)
def update_branch(branch_id: uuid.UUID, body: BranchUpdate, db: DB, user: CanUpdate):
    b = _fetch(db, branch_id, user)[0]
    if body.region_id != b.region_id:
        _ensure_region(db, body.region_id, user)
    if body.code != b.code:
        ensure_unique(db, Branch, b.tenant_id, "code", body.code,
                      "A branch with this code already exists", exclude_id=b.id)
    apply_update(b, body.model_dump(), user)
    db.commit()
    return _row(_fetch(db, b.id, user))


@router.delete("/{branch_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_branch(branch_id: uuid.UUID, db: DB, user: CanDelete):
    b = _fetch(db, branch_id, user)[0]
    if count_rows(db, Disbursement, Disbursement.branch_id == b.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Branch has disbursements and cannot be deleted")
    soft_delete(b, user)
    db.commit()


@router.get("/{branch_id}/history", response_model=list[HistoryItem])
def branch_history(branch_id: uuid.UUID, db: DB, user: CanSeeAudit):
    _fetch(db, branch_id, user)
    return history_for(db, "Branch", branch_id)
