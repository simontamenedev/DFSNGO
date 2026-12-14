"use client";
import { useState } from "react";
import { programsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { DetailGrid, fmtDate, fmtDateTime, fmtMoney, MiniList, Note, StatTile, Tabs } from "@/components/ui/Detail";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

type Tab = "allocations" | "disbursements" | "history";

// The API sends Decimal amounts as strings, and responses are not zod-validated, so convert here.
const money = (amount: unknown, currency?: string | null) =>
  fmtMoney(amount == null || amount === "" ? null : Number(amount), currency);

/** Right-hand drawer with everything about one program. Mount while open: {id && <ProgramDetail id=... />} */
export default function ProgramDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>("allocations");
  const { data: p, isLoading, error } = programsApi.useOne(id, { nested_limit: 25 });
  const history = programsApi.useHistory(id, tab === "history");

  const allocations = p?.allocations ?? [];
  const disbursements = p?.disbursements ?? [];
  const allocationCount = p?.allocation_count ?? allocations.length;
  const disbursementCount = p?.disbursement_count ?? disbursements.length;

  return (
    <Modal placement="right" onClose={onClose} title={p?.name ?? "Program"} description={p ? `Code ${p.code}` : undefined}>
      <ModalBody>
        {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/[0.06]" />)}</div>}
        {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
        {p && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="Allocations" value={allocationCount} />
              <StatTile label="Disbursements" value={disbursementCount} />
            </div>

            <DetailGrid items={[
              { label: "Organization", value: p.tenant_name, hidden: me?.role !== "platform_admin" },
              { label: "Region", value: p.region_name },
              { label: "Start date", value: fmtDate(p.start_date) },
              { label: "End date", value: p.end_date ? fmtDate(p.end_date) : p.start_date ? "Ongoing" : "—" },
              { label: "Description", value: p.description, wide: true },
              { label: "Created", value: fmtDateTime(p.created_at) },
              { label: "Last updated", value: fmtDateTime(p.updated_at) },
            ]} />

            <div className="space-y-4">
              <Tabs<Tab>
                active={tab} onChange={setTab}
                tabs={[
                  { id: "allocations", label: "Allocations", count: allocationCount },
                  { id: "disbursements", label: "Disbursements", count: disbursementCount },
                  { id: "history", label: "History" },
                ]}
              />

              {tab === "allocations" && (
                <MiniList
                  empty="No funds allocated to this program yet."
                  rows={allocations.map((a) => ({
                    id: a.id,
                    title: a.fund_name ?? "Fund",
                    meta: [a.status, fmtDate(a.created_at)].filter((x) => x && x !== "—").join(" · "),
                    right: money(a.amount, a.currency),
                  }))}
                />
              )}

              {tab === "disbursements" && (
                <MiniList
                  empty="Nothing has been disbursed yet."
                  rows={disbursements.map((d) => ({
                    id: d.id,
                    title: d.beneficiary_name ?? "Beneficiary",
                    meta: [d.status, fmtDate(d.created_at)].filter((x) => x && x !== "—").join(" · "),
                    right: money(d.amount, d.currency),
                  }))}
                />
              )}

              {tab === "history" && (
                history.isLoading ? <Note>Loading history…</Note>
                : history.error ? <Note>You don’t have access to the audit history.</Note>
                : (
                  <MiniList
                    empty="No changes recorded."
                    rows={(history.data ?? []).map((h, i) => ({
                      id: String(h.id ?? i),
                      title: String(h.action ?? "Change"),
                      meta: String(h.user_name ?? h.user_email ?? ""),
                      right: fmtDateTime(h.created_at ? String(h.created_at) : null),
                    }))}
                  />
                )
              )}
            </div>
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" onClick={onClose}>Close</Button>
        {onEdit && p && <Button onClick={onEdit}>Edit program</Button>}
      </ModalFooter>
    </Modal>
  );
}