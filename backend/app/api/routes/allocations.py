"""app/api/routes/allocations.py: CRUD plus the approve / reject transition."""
import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Body, Depends, HTTPException, status
from sqlalchemy import select

from app.api.audit_ctx import bind_audit_context
from app.api.common import (
    apply_update, count_rows, ensure_program_region, ensure_ref, history_for,
    ledger_items, resolve_tenant, soft_delete, to_out,
)
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Allocation, Fund, LedgerEntry, Program, Tenant, User
from app.models.enums import ApprovalStatus, LedgerEntryType
from app.schemas.allocation import (
    AllocationAction, AllocationCreate, AllocationDetail, AllocationOut, AllocationUpdate,
)
from app.schemas.common import HistoryItem
from app.services.ledger import post_entry
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/allocations", tags=["allocations"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("allocations", "view"))]
CanCreate = Annotated[User, Depends(require_permission("allocations", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("allocations", "update"))]
CanDelete = Annotated[User, Depends(require_permission("allocations", "delete"))]
CanApprove = Annotated[User, Depends(require_permission("allocations", "approve"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

# Set to False while testing with a single account. In production keep True: the person who
# created an allocation should not be the one who approves it.
REQUIRE_SEPARATE_APPROVER = True

SPEC = SearchSpec(
    pk=Allocation.id,
    fields={
        "amount": Allocation.amount, "approval_status": Allocation.approval_status,
        "approved_by": Allocation.approved_by, "approved_at": Allocation.approved_at,
        "fund_id": Allocation.fund_id, "fund_name": Fund.name,
        "program_id": Allocation.program_id, "program_name": Program.name, "program_code": Program.code,
        "tenant_name": Tenant.name,
        "created_at": Allocation.created_at, "updated_at": Allocation.updated_at,
    },
    text=[Fund.name, Program.name, Program.code, Tenant.name],
)


def _base():
    return (
        select(Allocation, Tenant.name.label("tenant_name"), Fund.name.label("fund_name"),
               Program.name.label("program_name"), Program.code.label("program_code"))
        .select_from(Allocation)
        .join(Tenant, Tenant.id == Allocation.tenant_id)
        .join(Fund, Fund.id == Allocation.fund_id)
        .join(Program, Program.id == Allocation.program_id)
        .where(Allocation.deleted_at.is_(None))
    )


def _restrict_region(stmt, user: User):
    """Region-limited users only see allocations of programs in their region."""
    return stmt.where(Program.region_id == user.region_id) if user.region_id is not None else stmt


def _row(row, cls=AllocationOut, **extra):
    a, t, f, pn, pc = row
    return to_out(cls, a, tenant_name=t, fund_name=f, program_name=pn, program_code=pc, **extra)


def _fetch(db, allocation_id: uuid.UUID, user: User):
    stmt = _restrict_region(_base().where(Allocation.id == allocation_id), user)
    if user.tenant_id is not None:
        stmt = stmt.where(Allocation.tenant_id == user.tenant_id)
    row = db.execute(stmt).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Allocation not found")
    return row


def _editable(db, a: Allocation) -> None:
    if a.approval_status != ApprovalStatus.DRAFT:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only draft allocations can be changed or deleted")
    if count_rows(db, LedgerEntry, LedgerEntry.allocation_id == a.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Allocation is already in the ledger; post a reversal")


@router.get("", response_model=Page[AllocationOut])
def list_allocations(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                     tenant_id: uuid.UUID | None = None):
    stmt = _restrict_region(scope(_base(), Allocation, user, tenant_id), user)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([_row(r) for r in rows], total, sq)


@router.get("/{allocation_id}", response_model=AllocationDetail)
def get_allocation(allocation_id: uuid.UUID, db: DB, user: CanView):
    row = _fetch(db, allocation_id, user)
    a = row[0]
    approver = db.get(User, a.approved_by) if a.approved_by else None
    return _row(row, AllocationDetail, updated_at=a.updated_at,
                approved_by_name=approver.full_name if approver else None,
                ledger_entries=ledger_items(db, LedgerEntry.allocation_id, a.id))


@router.post("", response_model=AllocationOut, status_code=status.HTTP_201_CREATED)
def create_allocation(body: AllocationCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    ensure_ref(db, Fund, body.fund_id, tenant_id, "fund")
    ensure_ref(db, Program, body.program_id, tenant_id, "program")
    ensure_program_region(db, body.program_id, user)
    a = Allocation(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(a)  # approval_status defaults to DRAFT
    db.commit()
    return _row(_fetch(db, a.id, user))


@router.post("/{allocation_id}/transition", response_model=AllocationOut)
def transition_allocation(
    allocation_id: uuid.UUID,
    body: Annotated[AllocationAction, Body()],   # Body() makes FastAPI read the JSON body, never a query param
    db: DB,
    user: CanApprove,
):
    # lock the row until commit, so it can't be approved (and posted) twice
    db.execute(select(Allocation.id).where(Allocation.id == allocation_id).with_for_update())
    a = _fetch(db, allocation_id, user)[0]
    if a.approval_status != ApprovalStatus.DRAFT:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Only draft allocations can be {body.action}d")
    if body.action == "approve" and REQUIRE_SEPARATE_APPROVER and a.created_by == user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "An allocation must be approved by someone other than its creator")

    if body.action == "approve":
        changes = {"approval_status": ApprovalStatus.APPROVED, "approved_by": user.id,
                   "approved_at": datetime.now(timezone.utc)}
    else:
        changes = {"approval_status": ApprovalStatus.REJECTED}
    apply_update(a, changes, user)
    if body.action == "approve":
        post_entry(db, a, LedgerEntryType.ALLOCATION, db.get(Fund, a.fund_id).currency, user,
                   fund_id=a.fund_id, program_id=a.program_id, allocation_id=a.id)
    db.commit()
    return _row(_fetch(db, a.id, user))


@router.put("/{allocation_id}", response_model=AllocationOut)
def update_allocation(allocation_id: uuid.UUID, body: AllocationUpdate, db: DB, user: CanUpdate):
    a = _fetch(db, allocation_id, user)[0]
    _editable(db, a)
    ensure_ref(db, Fund, body.fund_id, a.tenant_id, "fund")
    ensure_ref(db, Program, body.program_id, a.tenant_id, "program")
    ensure_program_region(db, body.program_id, user)
    apply_update(a, body.model_dump(), user)
    db.commit()
    return _row(_fetch(db, a.id, user))


@router.delete("/{allocation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_allocation(allocation_id: uuid.UUID, db: DB, user: CanDelete):
    a = _fetch(db, allocation_id, user)[0]
    _editable(db, a)
    soft_delete(a, user)
    db.commit()


@router.get("/{allocation_id}/history", response_model=list[HistoryItem])
def allocation_history(allocation_id: uuid.UUID, db: DB, user: CanSeeAudit):
    _fetch(db, allocation_id, user)
    return history_for(db, "Allocation", allocation_id)