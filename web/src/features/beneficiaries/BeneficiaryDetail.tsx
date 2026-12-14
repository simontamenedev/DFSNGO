"use client";
import { useState } from "react";
import { beneficiariesApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import type { Beneficiary } from "@/lib/schemas";
import { Button } from "@/components/ui/Button";
import { DetailGrid, fmtDate, fmtDateTime, fmtMoney, MiniList, Note, StatTile, Tabs } from "@/components/ui/Detail";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

type Tab = "disbursements" | "history";

// useOne is typed with the list schema, but the detail endpoint returns more. Responses are not zod-validated.
type Detail = Beneficiary & {
  created_at?: string;
  updated_at?: string;
  disbursements?: { id: string; program_name: string | null; status?: string | null; amount: unknown; currency?: string | null; created_at?: string | null }[];
};

const money = (amount: unknown, currency?: string | null) =>
  fmtMoney(amount == null || amount === "" ? null : Number(amount), currency);

export default function BeneficiaryDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>("disbursements");
  const { data, isLoading, error } = beneficiariesApi.useOne(id, { nested_limit: 25 });
  const history = beneficiariesApi.useHistory(id, tab === "history");

  const b = data as Detail | undefined;
  const disbursements = b?.disbursements ?? [];
  const count = b?.disbursement_count ?? disbursements.length;

  return (
    <Modal placement="right" onClose={onClose} title={b?.full_name ?? "Beneficiary"} description={b ? `Ref ${b.external_ref}` : undefined}>
      <ModalBody>
        {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/[0.06]" />)}</div>}
        {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
        {b && (
          <div className="space-y-6">
            <StatTile label="Disbursements" value={count} />

            <DetailGrid items={[
              { label: "Organization", value: b.tenant_name, hidden: me?.role !== "platform_admin" },
              { label: "Region", value: b.region },
              { label: "Household size", value: b.household_size },
              { label: "Phone", value: b.phone },
              { label: "National ID", value: b.national_id },
              { label: "Created", value: fmtDateTime(b.created_at ?? null) },
              { label: "Last updated", value: fmtDateTime(b.updated_at ?? null) },
            ]} />

            <div className="space-y-4">
              <Tabs<Tab>
                active={tab} onChange={setTab}
                tabs={[
                  { id: "disbursements", label: "Disbursements", count },
                  { id: "history", label: "History" },
                ]}
              />

              {tab === "disbursements" && (
                <MiniList
                  empty="Nothing has been disbursed to this beneficiary yet."
                  rows={disbursements.map((d) => ({
                    id: d.id,
                    title: d.program_name ?? "Program",
                    meta: [d.status, fmtDate(d.created_at ?? null)].filter((x) => x && x !== "—").join(" · "),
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
        <Button variant="outline" onClose={onClose}>Close</Button>
        {onEdit && b && <Button onClick={onEdit}>Edit beneficiary</Button>}
      </ModalFooter>
    </Modal>
  );
}