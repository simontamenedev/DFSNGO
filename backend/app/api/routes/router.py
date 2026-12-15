# app/api/routes/__init__.py
from fastapi import APIRouter

from app.api.routes import (
    auth, beneficiaries, contributions, dashboard, disbursements, donors, funds, ledger,
    permissions, programs, regions, tenants, users,branches,allocations,
)

api_router = APIRouter()

for module in (auth, dashboard, programs, regions, tenants, users, permissions,branches,
               donors, beneficiaries, contributions, ledger, funds, disbursements, allocations):
    api_router.include_router(module.router)