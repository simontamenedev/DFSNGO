from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import func, select

from app.api.deps import DB, CurrentUser
from app.core.enum import Status
from app.core.security import create_access_token, verify_password
from app.models import AuditLog, Region, Tenant, User
from app.models.enums import AuditAction
from app.schemas.auth import LoginIn, TokenOut, UserOut
from app.schemas.tenant import TenantOut
from app.core.permissions import full_permissions
from app.models.enums import AuditAction, UserRole
from app.core.security import hash_password
from app.schemas.user import ChangePasswordIn

router = APIRouter(prefix="/auth", tags=["auth"])


def build_user_out(user: User, db: DB) -> UserOut:
    tenant = db.get(Tenant, user.tenant_id) if user.tenant_id else None
    region = db.get(Region, user.region_id) if user.region_id else None
    # has_permission() always allows platform admins, so send the full matrix even if the stored JSON is stale.
    permissions = full_permissions() if user.role == UserRole.PLATFORM_ADMIN else (user.permissions or {})
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        tenant_id=user.tenant_id,
        region_id=user.region_id,
        region_name=region.name if region else None,
        tenant=TenantOut.model_validate(tenant) if tenant else None,
        permissions=permissions,
    )


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, request: Request, db: DB):
    user = db.scalar(
        select(User).where(func.lower(User.email) == body.email.lower(), User.deleted_at.is_(None))
    )
    if not user or user.status != Status.ACTIVE or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email or password")

    user.last_login_at = datetime.now(timezone.utc)
    db.add(
        AuditLog(
            action=AuditAction.LOGIN,
            model_name="User",
            record_id=user.id,
            tenant_id=user.tenant_id,
            user_id=user.id,
            ip_address=request.client.host if request.client else None,
            user_agent=(request.headers.get("user-agent") or "")[:500] or None,
        )
    )
    db.commit()

    token, expires_in = create_access_token(user)
    return TokenOut(access_token=token, expires_in=expires_in, user=build_user_out(user, db))


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser, db: DB):
    return build_user_out(user, db)

@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(body: ChangePasswordIn, user: CurrentUser, db: DB):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    if body.current_password == body.new_password:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Choose a different password")
    user.password_hash = hash_password(body.new_password)
    user.updated_by = user.id
    db.commit()
