"use client";
// features/allocations/AllocationDetail.tsx
import { useState } from "react";
import { allocationsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import ApprovalActions from "@/components/ui/ApprovalActions";
import { Button } from "@/components/ui/Button";
import { DetailGrid, fmtDate, fmtDateTime, fmtMoney, MiniList, Note, StatTile, Tabs } from "@/components/ui/Detail";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

type Tab = "ledger" | "history";
const money = (a: unknown, c?: string | null) => fmtMoney(a == null || a === "" ? null : Number(a), c);
const num = (a: unknown) => Number(a).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateTime = (v?: string | null) => (v ? fmtDateTime(v) : null);
const label = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null);

export default function AllocationDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const canSeeAudit = can(me, "audit_logs", "view");
  const [tab, setTab] = useState<Tab>("ledger");
  const { data: a, isLoading, error } = allocationsApi.useOne(id);
  const history = allocationsApi.useHistory(id, tab === "history" && canSeeAudit);
  const transition = allocationsApi.useTransition();
  const entries = a?.ledger_entries ?? [];
  const isDraft = a?.approval_status === "draft";

  return (
    <Modal
      placement="right" onClose={onClose}
      title={a ? `${a.fund_name} → ${a.program_name}` : "Allocation"}
      description={a ? label(a.approval_status) ?? undefined : undefined}
    >
      <ModalBody>
        {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/[0.06]" />)}</div>}
        {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
        {a && (
          <div className="space-y-6">
            <StatTile label="Amount" value={num(a.amount)} />
            <DetailGrid items={[
              { label: "Organization", value: a.tenant_name, hidden: me?.role !== "platform_admin" },
              { label: "Fund", value: a.fund_name },
              { label: "Program", value: `${a.program_name} (${a.program_code})` },
              { label: "Status", value: label(a.approval_status) },
              { label: "Approved by", value: a.approved_by_name },
              { label: "Approved at", value: dateTime(a.approved_at) },
              { label: "Created", value: dateTime(a.created_at) },
              { label: "Last updated", value: dateTime(a.updated_at) },
            ]} />
            <ApprovalActions
              flow="allocation" module="allocations" id={a.id}
              status={a.approval_status} transition={transition}
            />
            <div className="space-y-4">
              <Tabs<Tab> active={tab} onChange={setTab} tabs={[
                { id: "ledger", label: "Ledger entries", count: entries.length },
                ...(canSeeAudit ? [{ id: "history" as const, label: "History" }] : []),
              ]} />
              {tab === "ledger" && (
                <MiniList empty="Not in the ledger yet." rows={entries.map((e) => ({
                  id: e.id, title: label(e.entry_type) ?? "Entry",
                  meta: [e.fund_name, e.program_name].filter(Boolean).join(" → ") || fmtDate(e.created_at),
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
        {onEdit && a && isDraft && <Button onClick={onEdit}>Edit allocation</Button>}
      </ModalFooter>
    </Modal>
  );
}