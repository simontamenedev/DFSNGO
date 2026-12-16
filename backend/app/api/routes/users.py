"""app/api/routes/users.py"""
import secrets
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select

from app.api.audit_ctx import bind_audit_context
from app.api.common import apply_update, history_for, resolve_tenant, soft_delete
from app.api.deps import DB
from app.api.perm import require_permission
from app.core.enum import Status
from app.core.permissions import default_permissions
from app.core.security import hash_password
from app.models import Region, Tenant, User
from app.models.enums import UserRole
from app.schemas.common import HistoryItem
from app.schemas.user import (
    PasswordResetIn, PasswordResetOut, UserAdminDetail, UserAdminOut, UserCreate, UserUpdate,
)
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/users", tags=["users"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("users", "view"))]
CanCreate = Annotated[User, Depends(require_permission("users", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("users", "update"))]
CanDelete = Annotated[User, Depends(require_permission("users", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

SPEC = SearchSpec(
    pk=User.id,
    fields={
        "email": User.email, "full_name": User.full_name, "role": User.role, "status": User.status,
        "tenant_name": Tenant.name, "region_name": Region.name,
        "last_login_at": User.last_login_at, "created_at": User.created_at,
    },
    text=[User.full_name, User.email, Tenant.name],
)


def _base():
    return (
        select(User, Tenant.name.label("tenant_name"), Region.name.label("region_name"))
        .select_from(User)
        .outerjoin(Tenant, Tenant.id == User.tenant_id)
        .outerjoin(Region, Region.id == User.region_id)
        .where(User.deleted_at.is_(None))
    )


def _fields(u: User, tenant_name, region_name) -> dict:
    return dict(
        id=u.id, email=u.email, full_name=u.full_name, role=u.role, status=u.status,
        tenant_id=u.tenant_id, tenant_name=tenant_name, region_id=u.region_id, region_name=region_name,
        last_login_at=u.last_login_at, created_at=u.created_at,
    )


def _fetch(db, user_id: uuid.UUID, actor: User):
    row = db.execute(scope(_base().where(User.id == user_id), User, actor, None)).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return row


def _check_region(db, region_id: uuid.UUID | None) -> None:
    if region_id and not db.scalar(select(Region.id).where(Region.id == region_id, Region.deleted_at.is_(None))):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown region")


def _check_tenant(db, tenant_id: uuid.UUID | None) -> None:
    """An organization is optional, but if one is given it must exist."""
    if tenant_id and not db.scalar(select(Tenant.id).where(Tenant.id == tenant_id, Tenant.deleted_at.is_(None))):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Unknown organization")


@router.get("", response_model=Page[UserAdminOut])
def list_users(db: DB, actor: CanView, sq: Annotated[SearchQuery, Depends()], tenant_id: uuid.UUID | None = None):
    stmt = scope(_base(), User, actor, tenant_id)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([UserAdminOut(**_fields(u, t, r)) for u, t, r in rows], total, sq)


@router.get("/{user_id}", response_model=UserAdminDetail)
def get_user(user_id: uuid.UUID, db: DB, actor: CanView):
    u, t, r = _fetch(db, user_id, actor)
    return UserAdminDetail(**_fields(u, t, r), permissions=u.permissions or {}, updated_at=u.updated_at)


@router.post("", response_model=UserAdminOut, status_code=status.HTTP_201_CREATED)
def create_user(body: UserCreate, db: DB, actor: CanCreate):
    if body.role == UserRole.PLATFORM_ADMIN:
        if actor.role != UserRole.PLATFORM_ADMIN:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Only platform admins can create platform admins")
        tenant_id = None  # ck_users_role_tenant: platform admins have no tenant
    elif actor.tenant_id is None:
        # The creator is not under a tenant: choosing an organization for the new user is optional.
        tenant_id = body.tenant_id
        _check_tenant(db, tenant_id)
    else:
        tenant_id = resolve_tenant(db, actor, body.tenant_id)  # tenant creators always use their own tenant
    if db.scalar(select(User.id).where(func.lower(User.email) == body.email.lower(), User.deleted_at.is_(None))):
        raise HTTPException(status.HTTP_409_CONFLICT, "This email is already in use")
    _check_region(db, body.region_id)

    u = User(
        email=body.email.lower(), full_name=body.full_name, role=body.role, tenant_id=tenant_id,
        region_id=body.region_id, password_hash=hash_password(body.password),
        permissions=default_permissions(body.role), created_by=actor.id,
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return UserAdminOut(**_fields(u, db.get(Tenant, u.tenant_id).name if u.tenant_id else None,
                                  db.get(Region, u.region_id).name if u.region_id else None))


@router.put("/{user_id}", response_model=UserAdminOut)
def update_user(user_id: uuid.UUID, body: UserUpdate, db: DB, actor: CanUpdate):
    u, _, _ = _fetch(db, user_id, actor)
    role_changed = body.role != u.role
    if role_changed and UserRole.PLATFORM_ADMIN in (body.role, u.role):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Role cannot be changed to or from platform admin")
    if u.id == actor.id and (role_changed or body.status != Status.ACTIVE):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot change your own role or deactivate yourself")
    _check_region(db, body.region_id)

    apply_update(u, body.model_dump(), actor)
    if role_changed:
        u.permissions = default_permissions(body.role)  # new role -> that role's default rights
    db.commit()
    row = _fetch(db, user_id, actor)
    return UserAdminOut(**_fields(*row))


@router.post("/{user_id}/reset-password", response_model=PasswordResetOut)
def reset_password(user_id: uuid.UUID, body: PasswordResetIn, db: DB, actor: CanUpdate):
    u, _, _ = _fetch(db, user_id, actor)
    password = body.new_password or secrets.token_urlsafe(9)
    u.password_hash = hash_password(password)
    u.updated_by = actor.id
    db.commit()
    return PasswordResetOut(temporary_password=None if body.new_password else password)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(user_id: uuid.UUID, db: DB, actor: CanDelete):
    u, _, _ = _fetch(db, user_id, actor)
    if u.id == actor.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot delete your own account")
    soft_delete(u, actor)
    db.commit()


@router.get("/{user_id}/history", response_model=list[HistoryItem])
def user_history(user_id: uuid.UUID, db: DB, actor: CanSeeAudit):
    _fetch(db, user_id, actor)
    return history_for(db, "User", user_id)