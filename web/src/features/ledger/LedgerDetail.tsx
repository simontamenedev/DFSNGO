"use client";
import { useMe } from "@/hooks/useAuth";
import { Drawer } from "@/components/ui/Dialog";
import { FormError } from "@/components/ui/Field";
import { formatDateTime, formatMoney } from "@/app/lib/format";
import { ledgerDetailSchema } from "@/app/lib/schemas.records";
import { DetailLoading, DetailSection, NestedTable, StatusBadge } from "@/components/ui/DetailParts";
import { DetailGrid } from "@/components/ui/Detail";
import { useDetailQuery } from "../regions/hooks/useDetailQuery";

/** Read-only: ledger rows are append-only. Mistakes are fixed with a reversal entry. */
export default function LedgerDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: me } = useMe();
  const q = useDetailQuery("ledger", "/ledger", ledgerDetailSchema, id);
  const e = q.data;
  const related = e ? [e.reverses, ...e.reversed_by].filter((x): x is NonNullable<typeof x> => !!x) : [];

  return (
    <Drawer
      onClose={onClose}
      title={e ? formatMoney(e.amount, e.currency) : "Ledger entry"}
      description={e ? formatDateTime(e.created_at) : undefined}
      headerExtra={e && <StatusBadge value={e.entry_type} />}
    >
      {q.isLoading && <DetailLoading />}
      {q.error && <FormError message={q.error.message} />}
      {e && (
        <div className="space-y-5">
          <DetailSection title="Entry">
            <DetailGrid items={[
              { label: "Type", value: <StatusBadge value={e.entry_type} /> },
              { label: "Amount", value: formatMoney(e.amount, e.currency) },
              { label: "Fund", value: e.fund_name },
              { label: "Program", value: e.program_name ? `${e.program_name} (${e.program_code})` : null },
              ...(me?.role === "platform_admin" ? [{ label: "Organization", value: e.tenant_name }] : []),
              { label: "Posted", value: formatDateTime(e.created_at) },
              { label: "Entry ID", wide: true, value: <span className="font-mono text-xs">{e.id}</span> },
            ]} />
          </DetailSection>
          <DetailSection title="Source record">
            <DetailGrid items={[
              { label: "Contribution", value: e.contribution_id && <span className="font-mono text-xs">{e.contribution_id}</span> },
              { label: "Allocation", value: e.allocation_id && <span className="font-mono text-xs">{e.allocation_id}</span> },
              { label: "Disbursement", value: e.disbursement_id && <span className="font-mono text-xs">{e.disbursement_id}</span> },
            ]} />
          </DetailSection>
          <DetailSection title={e.reverses ? "Reverses" : "Reversals"}>
            <NestedTable
              rows={related}
              empty={e.reverses ? "" : "This entry has not been reversed."}
              columns={[
                { header: "Type", cell: (x) => <StatusBadge value={x.entry_type} /> },
                { header: "Amount", align: "right", cell: (x) => formatMoney(x.amount, x.currency) },
                { header: "Posted", cell: (x) => formatDateTime(x.created_at) },
              ]}
            />
          </DetailSection>
        </div>
      )}
    </Drawer>
  );
}
