"use client";
import { useState } from "react";
import { z } from "zod";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { regionSchema } from "@/lib/schemas";
import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Dialog";

import { FormError } from "@/components/ui/Field";
import { useDetailQuery, useHistoryQuery } from "./hooks/useDetailQuery";
import { formatDateTime } from "@/app/lib/format";
import { DetailLoading, DetailSection, HistoryList, TabBar } from "@/components/ui/DetailParts";
import { DetailGrid } from "@/components/ui/Detail";

const regionDetailSchema = regionSchema.extend({ program_count: z.number(), user_count: z.number() });
type Tab = "overview" | "history";
const dash = (v: unknown) => (v === null || v === undefined ? null : String(v));

export default function RegionDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit?: () => void }) {
  const { data: me } = useMe();
  // The API only lets platform staff read a region's edit trail.
  const canAudit = me?.role === "platform_admin" && can(me, "audit_logs", "view");
  const [tab, setTab] = useState<Tab>("overview");
  const q = useDetailQuery("regions", "/regions", regionDetailSchema, id);
  const history = useHistoryQuery("regions", "/regions", id, canAudit && tab === "history");
  const r = q.data as (Record<string, unknown> & { name: string; code: string; program_count: number; user_count: number }) | undefined;

  return (
    <Drawer
      onClose={onClose} title={r?.name ?? "Region"} description={r ? `Code ${r.code}` : undefined}
      headerExtra={onEdit && r && <Button variant="outline" onClick={onEdit}>Edit</Button>}
    >
      {q.isLoading && <DetailLoading />}
      {q.error && <FormError message={q.error.message} />}
      {r && (
        <div className="space-y-5">
          {canAudit && <TabBar<Tab> active={tab} onChange={setTab} tabs={[{ id: "overview", label: "Overview" }, { id: "history", label: "History" }]} />}
          {tab === "overview" ? (
            <>
              <DetailSection title="Region">
                <DetailGrid items={[
                  { label: "Name", value: r.name },
                  { label: "Name (Amharic)", value: dash(r.name_am) },
                  { label: "Code", value: r.code },
                  { label: "Capital", value: dash(r.capital) },
                  { label: "Centre", value: r.latitude != null ? `${r.latitude}, ${r.longitude}` : null },
                  { label: "Default zoom", value: dash(r.default_zoom) },
                  { label: "Bounding box", wide: true, value: r.south_lat != null ? `S ${r.south_lat} · N ${r.north_lat} · W ${r.west_lon} · E ${r.east_lon}` : null },
                ]} />
              </DetailSection>
              <DetailSection title={me?.tenant ? `Usage in ${me.tenant.name}` : "Usage across all organizations"}>
                <DetailGrid items={[
                  { label: "Programs", value: r.program_count },
                  { label: "Users", value: r.user_count },
                  { label: "Last updated", value: formatDateTime(dash(r.updated_at)) },
                ]} />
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
