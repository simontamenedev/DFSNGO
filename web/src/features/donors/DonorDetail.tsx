"use client";
import { useState } from "react";
import { donorsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { DetailGrid, fmtDate, fmtDateTime, fmtMoney, MiniList, Note, StatTile, Tabs } from "@/components/ui/Detail";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

type Tab = "contributions" | "history";
const money = (a: unknown, c?: string | null) => fmtMoney(a == null || a === "" ? null : Number(a), c);

export default function DonorDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>("contributions");
  const { data: d, isLoading, error } = donorsApi.useOne(id, { nested_limit: 25 });
  const history = donorsApi.useHistory(id, tab === "history");
  const contributions = d?.contributions ?? [];
  const count = d?.contribution_count ?? contributions.length;

  return (
    <Modal placement="right" onClose={onClose} title={d?.name ?? "Donor"} description={d?.donor_type ?? undefined}>
      <ModalBody>
        {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/[0.06]" />)}</div>}
        {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
        {d && (
          <div className="space-y-6">
            <StatTile label="Contributions" value={count} />
            <DetailGrid items={[
              { label: "Organization", value: d.tenant_name, hidden: me?.role !== "platform_admin" },
              { label: "Email", value: d.email },
              { label: "Phone", value: d.phone },
              { label: "Notes", value: d.notes, wide: true },
              { label: "Created", value: fmtDateTime(d.created_at) },
              { label: "Last updated", value: fmtDateTime(d.updated_at) },
            ]} />
            <div className="space-y-4">
              <Tabs<Tab> active={tab} onChange={setTab} tabs={[
                { id: "contributions", label: "Contributions", count },
                { id: "history", label: "History" },
              ]} />
              {tab === "contributions" && (
                <MiniList empty="No contributions yet." rows={contributions.map((c) => ({
                  id: c.id, title: c.fund_name ?? "Fund", meta: fmtDate(c.received_on), right: money(c.amount, c.currency),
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
        {onEdit && d && <Button onClick={onEdit}>Edit donor</Button>}
      </ModalFooter>
    </Modal>
  );
}