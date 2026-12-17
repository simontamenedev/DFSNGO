"""Per-user permissions: {"users": ["view","create"], "regions": ["view"], ...}.

The stored JSON is the source of truth for non-admins, except that shared modules
(GLOBAL_MODULES) are always view-only for them. Platform admins are always
allowed everything (checked in code), and also get the full matrix stored so the
UI and audits show it explicitly.
"""
from app.models.enums import UserRole

ACTIONS = ("view", "create", "update", "delete")

# module -> allowed actions. Add a module here when you add a model/router.
MODULES: dict[str, tuple[str, ...]] = {
    "users": ACTIONS,
    "tenants": ACTIONS,
    "regions": ACTIONS,
    "programs": ACTIONS,
    "donors": ACTIONS,
    "beneficiaries": ACTIONS,
    "contributions": ACTIONS,
    "allocations": ACTIONS,
    "disbursements": ACTIONS,
    "funds": ACTIONS,
    "branches": ACTIONS,
    "tasks": ACTIONS,
    "ledger": ("view",),      # append-only, written by services only
    "audit_logs": ("view",),  # append-only
}

# Modules added after users already existed; scripts/backfill_permissions.py grants these.
NEW_MODULES = (
    "donors", "beneficiaries", "contributions", "allocations", "disbursements", "ledger",
    "branches", "tasks",
)

# Shared reference data: only platform admins may change it.
GLOBAL_MODULES = {"tenants", "regions", "branches"}

Permissions = dict[str, list[str]]

_WORK = ("programs", "donors", "beneficiaries", "contributions", "allocations", "disbursements", "tasks")


def full_permissions() -> Permissions:
    return {m: list(a) for m, a in MODULES.items()}


def default_permissions(role: UserRole) -> Permissions:
    if role == UserRole.PLATFORM_ADMIN:
        return full_permissions()
    if role == UserRole.TENANT_ADMIN:
        return {m: (["view"] if m in GLOBAL_MODULES else list(a)) for m, a in MODULES.items()}
    if role == UserRole.FUND_MANAGER:
        perms = {m: ["view", "create", "update"] for m in _WORK}  # no delete
        perms.update({"regions": ["view"], "branches": ["view"], "ledger": ["view"]})
        return perms
    if role == UserRole.AUDITOR:
        return {m: ["view"] for m in (*_WORK, "regions", "branches", "users", "ledger", "audit_logs")}
    # field officer: registers beneficiaries, works on tasks, can see programs and payouts
    return {"programs": ["view"], "regions": ["view"], "branches": ["view"],
            "disbursements": ["view"], "tasks": ["view", "update"],
            "beneficiaries": ["view", "create", "update"]}


def validate_permissions(value: Permissions) -> Permissions:
    """Reject unknown modules/actions; de-duplicate and sort actions."""
    clean: Permissions = {}
    for module, actions in value.items():
        if module not in MODULES:
            raise ValueError(f"Unknown module: {module}")
        bad = set(actions) - set(MODULES[module])
        if bad:
            raise ValueError(f"Invalid actions for {module}: {sorted(bad)}")
        if actions:
            clean[module] = [a for a in MODULES[module] if a in set(actions)]
    return clean


def has_permission(user, module: str, action: str) -> bool:
    if user.role == UserRole.PLATFORM_ADMIN:
        return True
    # overrides whatever is stored for the user
    if module in GLOBAL_MODULES and action != "view":
        return False
    return action in (user.permissions or {}).get(module, [])