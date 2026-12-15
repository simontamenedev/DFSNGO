"use client";
// features/branches/BranchDetail.tsx
import { branchesApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { DetailGrid, fmtDateTime, MiniList, Note, StatTile } from "@/components/ui/Detail";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

const dateTime = (v?: string | null) => (v ? fmtDateTime(v) : null);

export default function BranchDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  const canSeeAudit = can(me, "audit_logs", "view");
  const { data: b, isLoading, error } = branchesApi.useOne(id);
  const history = branchesApi.useHistory(id, canSeeAudit);

  return (
    <Modal placement="right" onClose={onClose} title={b ? b.name : "Branch"} description={b ? (b.is_active ? "Active" : "Inactive") : undefined}>
      <ModalBody>
        {isLoading && <div className="space-y-3">{[1, 2, 3].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-black/[0.06]" />)}</div>}
        {error && <p role="alert" className="text-sm text-red-700">{error.message}</p>}
        {b && (
          <div className="space-y-6">
            <StatTile label="Disbursements" value={String(b.disbursement_count)} />
            <DetailGrid items={[
              { label: "Organization", value: b.tenant_name, hidden: me?.role !== "platform_admin" },
              { label: "Code", value: b.code },
              { label: "Name (Amharic)", value: b.name_am },
              { label: "Region", value: b.region_name },
              { label: "Address", value: b.address, wide: true },
              { label: "Phone", value: b.phone },
              { label: "Area", value: b.area_km2 != null ? `${Number(b.area_km2).toLocaleString()} km²` : null },
              { label: "Coordinates", value: b.latitude != null && b.longitude != null ? `${Number(b.latitude).toFixed(5)}, ${Number(b.longitude).toFixed(5)}` : null },
              { label: "Created", value: dateTime(b.created_at) },
              { label: "Last updated", value: dateTime(b.updated_at) },
            ]} />
            {canSeeAudit && (
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">History</h3>
                {history.isLoading ? <Note>Loading history…</Note>
                  : history.error ? <Note>You don’t have access to the audit history.</Note>
                  : <MiniList empty="No changes recorded." rows={(history.data ?? []).map((h, i) => ({
                      id: String(h.id ?? i), title: String(h.action ?? "Change"),
                      meta: String(h.user_name ?? h.user_email ?? ""), right: fmtDateTime(h.created_at ? String(h.created_at) : null),
                    }))} />}
              </div>
            )}
          </div>
        )}
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" onClick={onClose}>Close</Button>
        {onEdit && b && <Button onClick={onEdit}>Edit branch</Button>}
      </ModalFooter>
    </Modal>
  );
}