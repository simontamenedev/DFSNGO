"use client";
import { useState } from "react";
import { fundsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { DetailGrid, fmtDate, fmtDateTime, fmtMoney, MiniList, Note, StatTile, Tabs } from "@/components/ui/Detail";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

type Tab = "contributions" | "history";
const money = (a: unknown, c?: string | null) => fmtMoney(a == null || a === "" ? null : Number(a), c);
const dateTime = (v?: string | null) => (v ? fmtDateTime(v) : null);
const label = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null);

export default function FundDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const canSeeAudit = can(me, "audit_logs", "view");
  const [tab, setTab] = useState<Tab>("contributions");
  const { data: f, isLoading, error } = fundsApi.useOne(id, { nested_limit: 25 });
  const history = fundsApi.useHistory(id, tab === "history" && canSeeAudit);
  const contributions = f?.contributions ?? [];
  const count = f?.contribution_count ?? contributions.length;

  return (
    <Modal placement="right" onClose={onClose} title={f?.name ?? "Fund"} description={f?.code}>
      <ModalBody>
        {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/[0.06]" />)}</div>}
        {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
        {f && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="Contributions" value={count} />
              <StatTile label="Allocations" value={f.allocation_count} />
            </div>
            <DetailGrid items={[
              { label: "Organization", value: f.tenant_name, hidden: me?.role !== "platform_admin" },
              { label: "Code", value: f.code },
              { label: "Type", value: label(f.fund_type) },
              { label: "Currency", value: f.currency },
              { label: "Description", value: f.description, wide: true },
              { label: "Created", value: dateTime(f.created_at) },
              { label: "Last updated", value: dateTime(f.updated_at) },
            ]} />
            <div className="space-y-4">
              <Tabs<Tab> active={tab} onChange={setTab} tabs={[
                { id: "contributions", label: "Contributions", count },
                ...(canSeeAudit ? [{ id: "history" as const, label: "History" }] : []),
              ]} />
              {tab === "contributions" && (
                <MiniList empty="No contributions yet." rows={contributions.map((c) => ({
                  id: c.id, title: c.donor_name || "Donor", meta: fmtDate(c.received_on), right: money(c.amount, c.currency),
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
        {onEdit && f && <Button onClick={onEdit}>Edit fund</Button>}
      </ModalFooter>
    </Modal>
  );
}
