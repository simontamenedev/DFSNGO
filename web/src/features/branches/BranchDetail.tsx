
"use client";

// features/branches/BranchDetail.tsx

import { useState } from "react";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { Button } from "@/components/ui/Button";
import { Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";
import {
  DetailGrid,
  fmtDateTime,
  Note,
  StatTile,
} from "@/components/ui/Detail";
import {
  DetailLoading,
  HistoryList,
  TabBar,
} from "@/components/ui/DetailParts";
import { branchesApi } from "@/hooks/resources";

type Tab = "overview" | "history";

const dateTime = (v?: string | null) =>
  v ? fmtDateTime(v) : null;

export default function BranchDetail({
  id,
  onClose,
  onEdit,
}: {
  id: string;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const { data: me } = useMe();

  // Same rule as RegionDetail
const canAudit =
  me?.role === "platform_admin" &&
  can(me, "audit_logs", "view");

  const [tab, setTab] = useState<Tab>("overview");

  const {
    data: b,
    isLoading,
    error,
  } = branchesApi.useOne(id);

  // Fetch history only when the user opens the History tab.
  const history = branchesApi.useHistory(
    id,
    canAudit && tab === "history"
  );

  return (
    <Modal
      placement="right"
      onClose={onClose}
      title={b ? b.name : "Branch"}
      description={
        b ? (b.is_active ? "Active" : "Inactive") : undefined
      }
    >
      <ModalBody>
        {isLoading && <DetailLoading />}

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error.message}
          </p>
        )}

        {b && (
          <div className="space-y-5">

            {canAudit && (
              <TabBar<Tab>
                active={tab}
                onChange={setTab}
                tabs={[
                  { id: "overview", label: "Overview" },
                  { id: "history", label: "History" },
                ]}
              />
            )}

            {tab === "overview" ? (
              <>
                <StatTile
                  label="Disbursements"
                  value={String(b.disbursement_count)}
                />

                <DetailGrid
                  items={[
                    {
                      label: "Organization",
                      value: b.tenant_name,
                      hidden: me?.role !== "platform_admin",
                    },
                    { label: "Code", value: b.code },
                    { label: "Name (Amharic)", value: b.name_am },
                    { label: "Region", value: b.region_name },
                    { label: "Address", value: b.address, wide: true },
                    { label: "Phone", value: b.phone },
                    {
                      label: "Area",
                      value:
                        b.area_km2 != null
                          ? `${Number(b.area_km2).toLocaleString()} km²`
                          : null,
                    },
                    {
                      label: "Coordinates",
                      value:
                        b.latitude != null && b.longitude != null
                          ? `${Number(b.latitude).toFixed(5)}, ${Number(b.longitude).toFixed(5)}`
                          : null,
                    },
                    {
                      label: "Created",
                      value: dateTime(b.created_at),
                    },
                    {
                      label: "Last updated",
                      value: dateTime(b.updated_at),
                    },
                  ]}
                />
              </>
            ) : (
              <HistoryList
                items={history.data}
                loading={history.isLoading}
                error={history.error?.message}
              />
            )}
          </div>
        )}
      </ModalBody>

      <ModalFooter>
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>

        {onEdit && b && (
          <Button onClick={onEdit}>
            Edit branch
          </Button>
        )}
      </ModalFooter>
    </Modal>
  );
}
