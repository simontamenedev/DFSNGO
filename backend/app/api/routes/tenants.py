import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from sqlalchemy import select

from app.api.deps import DB, CurrentUser, require_roles
from app.core.config import MAX_LOGO_BYTES, PUBLIC_BASE_URL, UPLOAD_DIR
from app.models import Tenant, User
from app.models.enums import UserRole
from app.schemas.tenant import BrandingUpdate, TenantCreate, TenantOut
from app.api.common import apply_update, count_rows, soft_delete
from app.schemas.tenant import TenantUpdate

router = APIRouter(prefix="/tenants", tags=["tenants"])

PlatformAdmin = Annotated[User, Depends(require_roles(UserRole.PLATFORM_ADMIN))]
TenantAdmin = Annotated[User, Depends(require_roles(UserRole.TENANT_ADMIN))]

# SVG is deliberately not allowed (can carry scripts).
LOGO_TYPES = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}


def _my_tenant(user: User, db: DB) -> Tenant:
    tenant = db.get(Tenant, user.tenant_id) if user.tenant_id else None
    if not tenant or tenant.deleted_at is not None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organization not found")
    return tenant


@router.get("", response_model=list[TenantOut])
def list_tenants(_: PlatformAdmin, db: DB):
    return db.scalars(select(Tenant).where(Tenant.deleted_at.is_(None)).order_by(Tenant.name)).all()


@router.post("", response_model=TenantOut, status_code=status.HTTP_201_CREATED)
def create_tenant(body: TenantCreate, user: PlatformAdmin, db: DB):
    if db.scalar(select(Tenant.id).where(Tenant.slug == body.slug, Tenant.deleted_at.is_(None))):
        raise HTTPException(status.HTTP_409_CONFLICT, "This slug is already taken")
    data = body.model_dump(exclude={"country"})
    tenant = Tenant(**data, country=body.country.upper() if body.country else None, created_by=user.id)
    db.add(tenant)
    db.commit()
    db.refresh(tenant)
    return tenant


@router.get("/me", response_model=TenantOut)
def get_my_tenant(user: CurrentUser, db: DB):
    return _my_tenant(user, db)


@router.patch("/me/branding", response_model=TenantOut)
def update_branding(
    body: BrandingUpdate,
    user: TenantAdmin,
    db: DB
):
    tenant = _my_tenant(user, db)

    fields = body.model_fields_set

    if "name" in fields and body.name is not None:
        tenant.name = body.name

    if "primary_color" in fields and body.primary_color is not None:
        tenant.primary_color = body.primary_color.lower()

    if "secondary_color" in fields and body.secondary_color is not None:
        tenant.secondary_color = body.secondary_color.lower()

    if "welcome_message" in fields:
        tenant.welcome_message = body.welcome_message or None

    if body.remove_logo:
        tenant.logo_url = None

    tenant.updated_by = user.id

    db.commit()
    db.refresh(tenant)

    return tenant


@router.post("/me/logo", response_model=TenantOut)
async def upload_logo(file: UploadFile, user: TenantAdmin, db: DB):
    ext = LOGO_TYPES.get(file.content_type or "")
    if not ext:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Use a PNG, JPG or WebP image")
    data = await file.read(MAX_LOGO_BYTES + 1)
    if len(data) > MAX_LOGO_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Logo must be 2 MB or smaller")

    tenant = _my_tenant(user, db)
    folder = UPLOAD_DIR / "logos"
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{tenant.id}-{uuid.uuid4().hex[:8]}.{ext}"
    (folder / name).write_bytes(data)

    tenant.logo_url = f"{PUBLIC_BASE_URL}/uploads/logos/{name}"
    tenant.updated_by = user.id
    db.commit()
    db.refresh(tenant)
    return tenant
@router.get("/{tenant_id}", response_model=TenantOut)
def get_tenant(tenant_id: uuid.UUID, _: PlatformAdmin, db: DB):
    return _tenant_or_404(db, tenant_id)


@router.put("/{tenant_id}", response_model=TenantOut)
def update_tenant(tenant_id: uuid.UUID, body: TenantUpdate, user: PlatformAdmin, db: DB):
    tenant = _tenant_or_404(db, tenant_id)
    data = body.model_dump()
    data["country"] = data["country"].upper() if data["country"] else None
    apply_update(tenant, data, user)
    db.commit()
    db.refresh(tenant)
    return tenant


@router.delete("/{tenant_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tenant(tenant_id: uuid.UUID, user: PlatformAdmin, db: DB):
    tenant = _tenant_or_404(db, tenant_id)
    if count_rows(db, User, User.tenant_id == tenant.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Organization still has users and cannot be deleted")
    soft_delete(tenant, user)
    db.commit()


def _tenant_or_404(db, tenant_id: uuid.UUID) -> Tenant:
    tenant = db.get(Tenant, tenant_id)
    if not tenant or tenant.deleted_at is not None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organization not found")
    return tenant
