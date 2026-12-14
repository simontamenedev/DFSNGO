"""Minimal read-only lookup so the contribution form can offer a fund dropdown.
Assumes Fund has id, tenant_id, name and soft-delete (adjust if your Fund model differs).
Gated by contributions.view: anyone who can see contributions may pick a fund."""
import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select

from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Fund, User

router = APIRouter(prefix="/funds", tags=["funds"])

CanLookup = Annotated[User, Depends(require_permission("contributions", "view"))]


class FundLookup(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    name: str


@router.get("", response_model=list[FundLookup])
def list_funds(db: DB, user: CanLookup):
    stmt = select(Fund).where(Fund.deleted_at.is_(None)).order_by(Fund.name)
    if user.tenant_id is not None:  # tenant users only see their own funds
        stmt = stmt.where(Fund.tenant_id == user.tenant_id)
    return [FundLookup(id=f.id, tenant_id=f.tenant_id, name=f.name) for f in db.scalars(stmt)]