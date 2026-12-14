"use client";
import { useState } from "react";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Dialog";
import { DetailGrid, DetailLoading, DetailSection, HistoryList, NestedTable, StatusBadge, TabBar } from "@/components/ui/DetailParts";
import { FormError } from "@/components/ui/Field";
import { formatDate, formatDateTime, formatMoney } from "@/app/lib/format";
import { contributionDetailSchema } from "@/app/lib/schemas.records";
import { useDetailQuery, useHistoryQuery } from "../regions/hooks/useDetailQuery";

type Tab = "overview" | "history";

export default function ContributionDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const canAudit = can(me, "audit_logs", "view");
  const [tab, setTab] = useState<Tab>("overview");
  const q = useDetailQuery("contributions", "/contributions", contributionDetailSchema, id);
  const history = useHistoryQuery("contributions", "/contributions", id, canAudit && tab === "history");
  const c = q.data;

  return (
    <Drawer
      onClose={onClose}
      title={c ? formatMoney(c.amount, c.currency) : "Contribution"}
      description={c ? `From ${c.donor_name} · ${formatDate(c.received_on)}` : undefined}
      headerExtra={onEdit && c && <Button variant="outline" onClick={onEdit}>Edit</Button>}
    >
      {q.isLoading && <DetailLoading />}
      {q.error && <FormError message={q.error.message} />}
      {c && (
        <div className="space-y-5">
          {canAudit && <TabBar<Tab> active={tab} onChange={setTab} tabs={[{ id: "overview", label: "Overview" }, { id: "history", label: "History" }]} />}
          {tab === "overview" ? (
            <>
              <DetailSection title="Details">
                <DetailGrid items={[
                  { label: "Donor", value: c.donor_name },
                  { label: "Fund", value: c.fund_name },
                  { label: "Amount", value: formatMoney(c.amount, c.currency) },
                  { label: "Received on", value: formatDate(c.received_on) },
                  { label: "Reference", value: c.reference },
                  ...(me?.role === "platform_admin" ? [{ label: "Organization", value: c.tenant_name }] : []),
                  { label: "Recorded", value: formatDateTime(c.created_at) },
                  { label: "Last updated", value: formatDateTime(c.updated_at) },
                ]} />
              </DetailSection>
              <DetailSection title="Ledger entries">
                <NestedTable
                  rows={c.ledger_entries}
                  empty="Not in the ledger yet — it can still be edited or deleted."
                  columns={[
                    { header: "Type", cell: (e) => <StatusBadge value={e.entry_type} /> },
                    { header: "Amount", align: "right", cell: (e) => formatMoney(e.amount, e.currency) },
                    { header: "Posted", cell: (e) => formatDateTime(e.created_at) },
                  ]}
                />
              </DetailSection>
            </>
          ) : (
            <HistoryList items={history.data} loading={history.isLoading} error={history.error?.message} />
          )}
        </div>
      )}
    </Drawer>
  );
}
