"""app/api/routes/branches.py: list, detail, create, update, delete, history.

Branches are shared by all organizations; only platform admins may change them.
"""
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from app.api.audit_ctx import bind_audit_context
from app.api.common import apply_update, count_rows, history_for, soft_delete, to_out
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Branch, Disbursement, Region, User, UserBranch
from app.models.enums import BranchScope, UserRole
from app.schemas.branch_schemas import BranchCreate, BranchDetail, BranchOut, BranchUpdate
from app.schemas.common import HistoryItem
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/branches", tags=["branches"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("branches", "view"))]
CanCreate = Annotated[User, Depends(require_permission("branches", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("branches", "update"))]
CanDelete = Annotated[User, Depends(require_permission("branches", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]


def _count(user: User):
    """Disbursements per branch. Organization users only count their own."""
    stmt = select(func.count()).select_from(Disbursement).where(
        Disbursement.branch_id == Branch.id, Disbursement.deleted_at.is_(None)
    )
    if user.tenant_id is not None:
        stmt = stmt.where(Disbursement.tenant_id == user.tenant_id)
    return stmt.correlate(Branch).scalar_subquery()


def _spec(user: User) -> SearchSpec:
    return SearchSpec(
        pk=Branch.id,
        fields={
            "name": Branch.name, "code": Branch.code, "name_am": Branch.name_am,
            "address": Branch.address, "phone": Branch.phone, "is_active": Branch.is_active,
            "region_id": Branch.region_id, "region_name": Region.name,
            "latitude": Branch.latitude, "longitude": Branch.longitude, "area_km2": Branch.area_km2,
            "disbursement_count": _count(user),
            "created_at": Branch.created_at, "updated_at": Branch.updated_at,
        },
        text=[Branch.name, Branch.code, Branch.name_am, Branch.address, Region.name],
    )


def _base(user: User):
    """Branches this user is allowed to see."""
    stmt = (
        select(Branch, Region.name.label("region_name"), _count(user).label("disbursement_count"))
        .join(Region, Region.id == Branch.region_id)
        .where(Branch.deleted_at.is_(None))
    )
    if user.role == UserRole.PLATFORM_ADMIN:
        return stmt
    if user.region_id is not None:
        stmt = stmt.where(Branch.region_id == user.region_id)
    if user.branch_scope == BranchScope.SELECTED:
        stmt = stmt.where(Branch.id.in_(
            select(UserBranch.branch_id).where(
                UserBranch.user_id == user.id, UserBranch.deleted_at.is_(None)
            )
        ))
    return stmt


def _row(row, cls=BranchOut, **extra):
    b, region_name, n = row
    return to_out(cls, b, region_name=region_name, disbursement_count=n, **extra)


def _fetch(db, branch_id: uuid.UUID, user: User):
    row = db.execute(_base(user).where(Branch.id == branch_id)).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Branch not found")
    return row


def _require_platform(user: User) -> None:
    if user.role != UserRole.PLATFORM_ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only platform admins can change branches")


def _ensure_region(db, region_id: uuid.UUID) -> None:
    region = db.get(Region, region_id)
    if region is None or getattr(region, "deleted_at", None) is not None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Region not found")


def _ensure_code_free(db, code: str) -> None:
    if db.scalar(select(Branch.id).where(Branch.code == code, Branch.deleted_at.is_(None))):
        raise HTTPException(status.HTTP_409_CONFLICT, "A branch with this code already exists")


@router.get("", response_model=Page[BranchOut])
def list_branches(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()]):
    rows, total = run_search(db, _base(user), _spec(user), sq)
    return make_page([_row(r) for r in rows], total, sq)


@router.get("/{branch_id}", response_model=BranchDetail)
def get_branch(branch_id: uuid.UUID, db: DB, user: CanView):
    row = _fetch(db, branch_id, user)
    return _row(row, BranchDetail, updated_at=row[0].updated_at)


@router.post("", response_model=BranchOut, status_code=status.HTTP_201_CREATED)
def create_branch(body: BranchCreate, db: DB, user: CanCreate):
    _require_platform(user)
    _ensure_region(db, body.region_id)
    _ensure_code_free(db, body.code)
    b = Branch(**body.model_dump(exclude={"tenant_id"}), created_by=user.id)
    db.add(b)
    db.commit()
    return _row(_fetch(db, b.id, user))


@router.put("/{branch_id}", response_model=BranchOut)
def update_branch(branch_id: uuid.UUID, body: BranchUpdate, db: DB, user: CanUpdate):
    _require_platform(user)
    b = _fetch(db, branch_id, user)[0]
    if body.region_id != b.region_id:
        _ensure_region(db, body.region_id)
    if body.code != b.code:
        _ensure_code_free(db, body.code)
    apply_update(b, body.model_dump(), user)
    db.commit()
    return _row(_fetch(db, b.id, user))


@router.delete("/{branch_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_branch(branch_id: uuid.UUID, db: DB, user: CanDelete):
    _require_platform(user)
    b = _fetch(db, branch_id, user)[0]
    if count_rows(db, Disbursement, Disbursement.branch_id == b.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Branch has disbursements and cannot be deleted")
    soft_delete(b, user)
    db.commit()


@router.get("/{branch_id}/history", response_model=list[HistoryItem])
def branch_history(branch_id: uuid.UUID, db: DB, user: CanSeeAudit):
    _fetch(db, branch_id, user)
    return history_for(db, "Branch", branch_id)