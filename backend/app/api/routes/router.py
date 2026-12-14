# app/api/routes/__init__.py
from fastapi import APIRouter

from app.api.routes import (
    auth, beneficiaries, contributions, dashboard, donors, ledger, permissions, programs, regions, tenants, users,funds
)
api_router = APIRouter()


for module in (auth, dashboard, programs, regions, tenants, users, permissions,
               donors, beneficiaries, contributions, ledger, funds):
    api_router.include_router(module.router)