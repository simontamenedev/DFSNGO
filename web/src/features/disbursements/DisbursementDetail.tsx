"use client";
// features/disbursements/DisbursementDetail.tsx
import { useState } from "react";
import { disbursementsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import ApprovalActions from "@/components/ui/ApprovalActions";
import { Button } from "@/components/ui/Button";
import { DetailGrid, fmtDate, fmtDateTime, fmtMoney, MiniList, Note, StatTile, Tabs } from "@/components/ui/Detail";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

type Tab = "ledger" | "history";
const money = (a: unknown, c?: string | null) => fmtMoney(a == null || a === "" ? null : Number(a), c);
const dateTime = (v?: string | null) => (v ? fmtDateTime(v) : null);
const label = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null);

export default function DisbursementDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const canSeeAudit = can(me, "audit_logs", "view");
  const [tab, setTab] = useState<Tab>("ledger");
  const { data: d, isLoading, error } = disbursementsApi.useOne(id);
  const history = disbursementsApi.useHistory(id, tab === "history" && canSeeAudit);
  const transition = disbursementsApi.useTransition();
  const entries = d?.ledger_entries ?? [];
  const isPending = d?.approval_status === "pending";

  return (
    <Modal
      placement="right" onClose={onClose}
      title={d ? `Disbursement to ${d.beneficiary_name}` : "Disbursement"}
      description={d ? label(d.approval_status) ?? undefined : undefined}
    >
      <ModalBody>
        {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/[0.06]" />)}</div>}
        {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
        {d && (
          <div className="space-y-6">
            <StatTile label="Amount" value={money(d.amount, d.currency)} />
            <DetailGrid items={[
              { label: "Organization", value: d.tenant_name, hidden: me?.role !== "platform_admin" },
              { label: "Beneficiary", value: d.beneficiary_name },
              { label: "Beneficiary ref", value: d.beneficiary_ref },
              { label: "Beneficiary phone", value: d.beneficiary_phone },
              { label: "Program", value: `${d.program_name} (${d.program_code})` },
              { label: "Branch", value: d.branch_name ? `${d.branch_name} (${d.branch_code})` : null },
              { label: "Method", value: label(d.method) },
              { label: "Status", value: label(d.approval_status) },
              { label: "Scheduled for", value: d.scheduled_for ? fmtDate(d.scheduled_for) : null },
              { label: "Disbursed at", value: dateTime(d.disbursed_at) },
              { label: "Payment reference", value: d.payment_reference },
              { label: "Approved by", value: d.approved_by_name },
              { label: "Approved at", value: dateTime(d.approved_at) },
              { label: "Reason", value: d.failure_reason, wide: true, hidden: !d.failure_reason },
              { label: "Created", value: dateTime(d.created_at) },
              { label: "Last updated", value: dateTime(d.updated_at) },
            ]} />
            <ApprovalActions
              flow="disbursement" module="disbursements" id={d.id}
              status={d.approval_status} transition={transition}
            />
            <div className="space-y-4">
              <Tabs<Tab> active={tab} onChange={setTab} tabs={[
                { id: "ledger", label: "Ledger entries", count: entries.length },
                ...(canSeeAudit ? [{ id: "history" as const, label: "History" }] : []),
              ]} />
              {tab === "ledger" && (
                <MiniList empty="Not in the ledger yet." rows={entries.map((e) => ({
                  id: e.id, title: label(e.entry_type) ?? "Entry",
                  meta: [e.program_name, e.fund_name].filter(Boolean).join(" · ") || fmtDate(e.created_at),
                  right: money(e.amount, e.currency),
                }))} />
              )}
              {tab === "history" && (
                history.isLoading ? <Note>Loading history…</Note>
                : history.error ? <Note>You don’t have access to the audit history.</Note>
                : <MiniList empty="No changes recorded." rows={(history.data ?? []).map((h, i) => ({
                    id: String(h.id ?? i), title: String(h.action ?? "Change"),
                    meta: String(h.user_name ?? h.user_email ?? ""), right: fmtDateTime(h.created_at ? String(h.created_at) : null),
                  }))} />
              )}
            </div>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" onClick={onClose}>Close</Button>
        {onEdit && d && isPending && <Button onClick={onEdit}>Edit disbursement</Button>}
      </ModalFooter>
    </Modal>
  );
}