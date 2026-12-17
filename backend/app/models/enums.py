"""Domain enums. Values must be <= 20 chars (enum_column stores short strings).
Status lives in app/core/enum.py already."""

import enum


class UserRole(str, enum.Enum):
    PLATFORM_ADMIN = "platform_admin"   # cross-tenant, tenant_id is NULL
    TENANT_ADMIN = "tenant_admin"
    FUND_MANAGER = "fund_manager"
    FIELD_OFFICER = "field_officer"
    AUDITOR = "auditor"                 # read-only


class FundType(str, enum.Enum):
    RESTRICTED = "restricted"           # must go to specific programs
    UNRESTRICTED = "unrestricted"


class ApprovalStatus(str, enum.Enum):
    DRAFT = "draft"
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    DISBURSED = "disbursed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class PaymentMethod(str, enum.Enum):
    BANK_TRANSFER = "bank_transfer"
    MOBILE_MONEY = "mobile_money"
    CASH = "cash"
    VOUCHER = "voucher"


class LedgerEntryType(str, enum.Enum):
    CONTRIBUTION = "contribution"       # donor -> fund   (+fund)
    ALLOCATION = "allocation"           # fund -> program (-fund, +program)
    DISBURSEMENT = "disbursement"       # program -> beneficiary (-program)
    REVERSAL = "reversal"


class AuditAction(str, enum.Enum):
    CREATE = "create"
    UPDATE = "update"
    DELETE = "delete"                   # soft delete
    RESTORE = "restore"
    APPROVE = "approve"
    REJECT = "reject"
    LOGIN = "login"
    LOGOUT = "logout"

class BranchScope(str, enum.Enum):
    ALL = "all"            # every branch in the tenant, including future ones (default)
    REGION = "region"      # every branch in user.region_id, including future ones
    SELECTED = "selected"  # only the branches listed in user_branches