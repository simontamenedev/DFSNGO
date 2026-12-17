"""app/api/routes/disbursements.py, now with an optional branch on every disbursement."""
import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select

from app.api.audit_ctx import bind_audit_context
from app.api.common import (
    apply_update, count_rows, ensure_program_region, ensure_ref, history_for, ledger_items,
    resolve_tenant, soft_delete, to_out,
)
from app.api.deps import DB
from app.api.perm import require_permission
from app.models import Beneficiary, Branch, Disbursement, LedgerEntry, Program, Tenant, User
from app.models.enums import ApprovalStatus, LedgerEntryType
from app.schemas.common import HistoryItem
from app.schemas.disbursement import (
    DisbursementAction, DisbursementCreate, DisbursementDetail, DisbursementOut, DisbursementUpdate,
)
from app.services.ledger import post_entry
from app.services.scoping import scope
from app.services.search import Page, SearchQuery, SearchSpec, make_page, run_search

router = APIRouter(prefix="/disbursements", tags=["disbursements"], dependencies=[Depends(bind_audit_context)])

CanView = Annotated[User, Depends(require_permission("disbursements", "view"))]
CanCreate = Annotated[User, Depends(require_permission("disbursements", "create"))]
CanUpdate = Annotated[User, Depends(require_permission("disbursements", "update"))]
CanDelete = Annotated[User, Depends(require_permission("disbursements", "delete"))]
CanSeeAudit = Annotated[User, Depends(require_permission("audit_logs", "view"))]

CanApprove = Annotated[User, Depends(require_permission("disbursements", "approve"))]

# Set to False while testing with a single account. In production keep True: the person who
# created a payment should not be the one who approves it.
REQUIRE_SEPARATE_APPROVER = True

# action -> (status it must be in, status it moves to)
_TRANSITIONS = {
    "approve": (ApprovalStatus.PENDING, ApprovalStatus.APPROVED),
    "reject": (ApprovalStatus.PENDING, ApprovalStatus.REJECTED),
    "disburse": (ApprovalStatus.APPROVED, ApprovalStatus.DISBURSED),
    "fail": (ApprovalStatus.APPROVED, ApprovalStatus.FAILED),
}
# Note: the `"name": Beneficiary.full_name` alias belongs in beneficiaries.py (that list is what
# useAll() sorts by "name"), so it is not repeated here.
SPEC = SearchSpec(
    pk=Disbursement.id,
    fields={
        "amount": Disbursement.amount, "currency": Disbursement.currency, "method": Disbursement.method,
        "approval_status": Disbursement.approval_status, "scheduled_for": Disbursement.scheduled_for,
        "disbursed_at": Disbursement.disbursed_at, "approved_by": Disbursement.approved_by,
        "approved_at": Disbursement.approved_at, "payment_reference": Disbursement.payment_reference,
        "failure_reason": Disbursement.failure_reason,
        "program_id": Disbursement.program_id, "program_name": Program.name, "program_code": Program.code,
        "beneficiary_id": Disbursement.beneficiary_id, "beneficiary_name": Beneficiary.full_name,
        "beneficiary_ref": Beneficiary.external_ref, "beneficiary_region": Beneficiary.region,
        "branch_id": Disbursement.branch_id, "branch_name": Branch.name, "branch_code": Branch.code,
        "tenant_name": Tenant.name,
        "created_at": Disbursement.created_at, "updated_at": Disbursement.updated_at,
    },
    text=[Disbursement.payment_reference, Program.name, Program.code,
          Beneficiary.full_name, Beneficiary.external_ref, Branch.name, Branch.code, Tenant.name],
)


def _base():
    return (
        select(Disbursement, Tenant.name.label("tenant_name"), Program.name.label("program_name"),
               Program.code.label("program_code"), Beneficiary.full_name.label("beneficiary_name"),
               Beneficiary.external_ref.label("beneficiary_ref"),
               Branch.name.label("branch_name"), Branch.code.label("branch_code"))
        .select_from(Disbursement)
        .join(Tenant, Tenant.id == Disbursement.tenant_id)
        .join(Program, Program.id == Disbursement.program_id)
        .join(Beneficiary, Beneficiary.id == Disbursement.beneficiary_id)
        .outerjoin(Branch, Branch.id == Disbursement.branch_id)   # branch is optional
        .where(Disbursement.deleted_at.is_(None))
    )


def _restrict_region(stmt, user: User):
    return stmt.where(Program.region_id == user.region_id) if user.region_id is not None else stmt


def _row(row, cls=DisbursementOut, **extra):
    d, t, pn, pc, bn, br, brn, brc = row
    return to_out(cls, d, tenant_name=t, program_name=pn, program_code=pc,
                  beneficiary_name=bn, beneficiary_ref=br, branch_name=brn, branch_code=brc, **extra)


def _fetch(db, disbursement_id: uuid.UUID, user: User):
    stmt = _restrict_region(_base().where(Disbursement.id == disbursement_id), user)
    if user.tenant_id is not None:
        stmt = stmt.where(Disbursement.tenant_id == user.tenant_id)
    row = db.execute(stmt).first()
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Disbursement not found")
    return row


def _ensure_branch(db, branch_id: uuid.UUID | None, tenant_id: uuid.UUID, user: User) -> None:
    """The branch must belong to the same organization, and region-limited users can only use their region's."""
    if branch_id is None:
        return
    ensure_ref(db, Branch, branch_id, tenant_id, "branch")
    if user.region_id is not None:
        branch = db.get(Branch, branch_id)
        if branch is None or branch.region_id != user.region_id:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "That branch is outside your region")


def _editable(db, d: Disbursement) -> None:
    if d.approval_status != ApprovalStatus.PENDING:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only pending disbursements can be changed or deleted")
    if count_rows(db, LedgerEntry, LedgerEntry.disbursement_id == d.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Disbursement is already in the ledger; post a reversal")


@router.get("", response_model=Page[DisbursementOut])
def list_disbursements(db: DB, user: CanView, sq: Annotated[SearchQuery, Depends()],
                       tenant_id: uuid.UUID | None = None):
    stmt = _restrict_region(scope(_base(), Disbursement, user, tenant_id), user)
    rows, total = run_search(db, stmt, SPEC, sq)
    return make_page([_row(r) for r in rows], total, sq)


@router.get("/{disbursement_id}", response_model=DisbursementDetail)
def get_disbursement(disbursement_id: uuid.UUID, db: DB, user: CanView):
    row = _fetch(db, disbursement_id, user)
    d = row[0]
    approver = db.get(User, d.approved_by) if d.approved_by else None
    beneficiary = db.get(Beneficiary, d.beneficiary_id)
    return _row(row, DisbursementDetail, updated_at=d.updated_at, approved_by=d.approved_by,
                approved_by_name=approver.full_name if approver else None,
                beneficiary_phone=beneficiary.phone if beneficiary else None,
                ledger_entries=ledger_items(db, LedgerEntry.disbursement_id, d.id))


@router.post("", response_model=DisbursementOut, status_code=status.HTTP_201_CREATED)
def create_disbursement(body: DisbursementCreate, db: DB, user: CanCreate):
    tenant_id = resolve_tenant(db, user, body.tenant_id)
    ensure_ref(db, Program, body.program_id, tenant_id, "program")
    ensure_ref(db, Beneficiary, body.beneficiary_id, tenant_id, "beneficiary")
    ensure_program_region(db, body.program_id, user)
    _ensure_branch(db, body.branch_id, tenant_id, user)
    d = Disbursement(**body.model_dump(exclude={"tenant_id"}), tenant_id=tenant_id, created_by=user.id)
    db.add(d)  # approval_status defaults to PENDING
    db.commit()
    return _row(_fetch(db, d.id, user))


@router.post("/{disbursement_id}/transition", response_model=DisbursementOut)
def transition_disbursement(disbursement_id: uuid.UUID, body: DisbursementAction, db: DB, user: CanApprove):
    # lock the row until commit, so it can't be paid (and posted) twice
    db.execute(select(Disbursement.id).where(Disbursement.id == disbursement_id).with_for_update())
    d = _fetch(db, disbursement_id, user)[0]
    required, target = _TRANSITIONS[body.action]
    if d.approval_status != required:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            f"This needs a {required.value} disbursement; this one is {d.approval_status.value}",
        )
    reason = (body.reason or "").strip()
    if body.action in ("reject", "fail") and not reason:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "A reason is required")
    if body.action == "approve" and REQUIRE_SEPARATE_APPROVER and d.created_by == user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "A disbursement must be approved by someone other than its creator")

    changes: dict = {"approval_status": target}
    now = datetime.now(timezone.utc)
    if body.action == "approve":
        changes.update(approved_by=user.id, approved_at=now)
    elif body.action == "disburse":
        changes["disbursed_at"] = now
        if body.payment_reference:
            changes["payment_reference"] = body.payment_reference
    else:  # reject / fail: the reason is kept in failure_reason
        changes["failure_reason"] = reason
    apply_update(d, changes, user)   # sets the fields and the audit/updated-by info like a normal edit
    if body.action == "disburse":
        post_entry(db, d, LedgerEntryType.DISBURSEMENT, d.currency, user,
                   program_id=d.program_id, disbursement_id=d.id)
    db.commit()
    return _row(_fetch(db, d.id, user))


@router.put("/{disbursement_id}", response_model=DisbursementOut)
def update_disbursement(disbursement_id: uuid.UUID, body: DisbursementUpdate, db: DB, user: CanUpdate):
    d = _fetch(db, disbursement_id, user)[0]
    _editable(db, d)
    ensure_ref(db, Program, body.program_id, d.tenant_id, "program")
    ensure_ref(db, Beneficiary, body.beneficiary_id, d.tenant_id, "beneficiary")
    ensure_program_region(db, body.program_id, user)
    _ensure_branch(db, body.branch_id, d.tenant_id, user)
    apply_update(d, body.model_dump(), user)
    db.commit()
    return _row(_fetch(db, d.id, user))


@router.delete("/{disbursement_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_disbursement(disbursement_id: uuid.UUID, db: DB, user: CanDelete):
    d = _fetch(db, disbursement_id, user)[0]
    _editable(db, d)
    soft_delete(d, user)
    db.commit()


@router.get("/{disbursement_id}/history", response_model=list[HistoryItem])
def disbursement_history(disbursement_id: uuid.UUID, db: DB, user: CanSeeAudit):
    _fetch(db, disbursement_id, user)
    return history_for(db, "Disbursement", disbursement_id)