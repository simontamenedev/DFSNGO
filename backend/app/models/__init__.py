
"""Import every model so SQLAlchemy / Alembic see all tables and relationships."""

from app.models.allocation import Allocation
from app.models.audit_log import AuditLog
from app.models.beneficiary import Beneficiary
from app.models.branch import Branch
from app.models.contribution import Contribution
from app.models.disbursement import Disbursement
from app.models.donor import Donor
from app.models.fund import Fund
from app.models.ledger import LedgerEntry
from app.models.program import Program
from app.models.region import Region
from app.models.task import Task
from app.models.tenant import Tenant
from app.models.tenant_base import TenantEntity
from app.models.user import User
from app.models.user_branch import UserBranch

__all__ = [
    "Allocation",
    "AuditLog",
    "Beneficiary",
    "Branch",
    "Contribution",
    "Disbursement",
    "Donor",
    "Fund",
    "LedgerEntry",
    "Program",
    "Region",
    "Task",
    "Tenant",
    "TenantEntity",
    "User",
    "UserBranch",
]
