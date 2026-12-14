import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select

from app.api.audit_ctx import bind_audit_context
from app.api.deps import DB, CurrentUser
from app.api.perm import require_permission
from app.core.permissions import GLOBAL_MODULES, MODULES, Permissions, default_permissions, validate_permissions
from app.models import User
from app.models.enums import UserRole

router = APIRouter(tags=["permissions"], dependencies=[Depends(bind_audit_context)])

ROLE_INFO = {
    UserRole.PLATFORM_ADMIN: ("Platform admin", "Runs the platform: every organization, region and user."),
    UserRole.TENANT_ADMIN: ("Organization admin", "Manages one organization: its users, data and branding."),
    UserRole.FUND_MANAGER: ("Fund manager", "Records donors, contributions, allocations and disbursements."),
    UserRole.FIELD_OFFICER: ("Field officer", "Registers beneficiaries and sees programs and payouts in one region."),
    UserRole.AUDITOR: ("Auditor", "Read-only access to work data, users and the audit trail."),
}


class PermissionsBody(BaseModel):
    permissions: Permissions


@router.get("/permissions/catalog")
def catalog(_: CurrentUser) -> dict[str, list[str]]:
    """Modules and the actions each supports (drives the permission editor UI)."""
    return {m: list(a) for m, a in MODULES.items()}


@router.get("/roles")
def roles(actor: CurrentUser) -> list[dict]:
    """Role catalog with each role's default permissions (drives the Roles tab and the user form)."""
    return [
        {
            "role": role.value, "label": label, "description": desc,
            "assignable": role != UserRole.PLATFORM_ADMIN or actor.role == UserRole.PLATFORM_ADMIN,
            "permissions": default_permissions(role),
        }
        for role, (label, desc) in ROLE_INFO.items()
    ]


def _target(db, user_id: uuid.UUID, actor: User) -> User:
    target = db.scalar(select(User).where(User.id == user_id, User.deleted_at.is_(None)))
    if target is None or (actor.tenant_id is not None and target.tenant_id != actor.tenant_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    return target


@router.put("/users/{user_id}/permissions", response_model=PermissionsBody)
def set_permissions(
    user_id: uuid.UUID, body: PermissionsBody, db: DB,
    actor: Annotated[User, Depends(require_permission("users", "update"))],
):
    target = _target(db, user_id, actor)
    if target.role == UserRole.PLATFORM_ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Platform admin permissions are fixed")
    try:
        clean = validate_permissions(body.permissions)
    except ValueError as e:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(e))
    if actor.tenant_id is not None:
        # Tenant admins cannot hand out rights they don't hold, or write to global data.
        for module, actions in clean.items():
            if module in GLOBAL_MODULES and set(actions) - {"view"}:
                raise HTTPException(status.HTTP_403_FORBIDDEN, f"Only platform admins can grant write access to {module}")
            if not set(actions) <= set((actor.permissions or {}).get(module, [])):
                raise HTTPException(status.HTTP_403_FORBIDDEN, f"You cannot grant rights you do not hold on {module}")
    target.permissions = clean  # new dict -> change is detected and audited
    target.updated_by = actor.id
    db.commit()
    return PermissionsBody(permissions=target.permissions)


@router.post("/users/{user_id}/permissions/reset", response_model=PermissionsBody)
def reset_permissions(
    user_id: uuid.UUID, db: DB, actor: Annotated[User, Depends(require_permission("users", "update"))],
):
    target = _target(db, user_id, actor)
    if target.role == UserRole.PLATFORM_ADMIN:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Platform admin permissions are fixed")
    target.permissions = default_permissions(target.role)
    target.updated_by = actor.id
    db.commit()
    return PermissionsBody(permissions=target.permissions)
