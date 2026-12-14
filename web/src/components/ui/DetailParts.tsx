"use client";
import clsx from "clsx";
import { useState } from "react";

import { FormError } from "./Field";
import { formatDateTime, formatMoney, humanize } from "@/app/lib/format";
import { HistoryItem, MoneyTotal } from "@/app/lib/shapes";

export function DetailSection({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-black/10">
      <div className="flex items-center justify-between border-b border-black/10 px-4 py-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function DetailGrid({ items }: { items: { label: string; value: React.ReactNode; wide?: boolean }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.label} className={i.wide ? "sm:col-span-2" : undefined}>
          <dt className="text-xs font-medium uppercase tracking-wide text-black/45">{i.label}</dt>
          <dd className="mt-1 break-words text-sm">{i.value === null || i.value === undefined || i.value === "" ? "—" : i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const TONE: Record<string, string> = {
  approved: "bg-green-50 text-green-700", active: "bg-green-50 text-green-700", paid: "bg-green-50 text-green-700",
  completed: "bg-green-50 text-green-700", contribution: "bg-green-50 text-green-700",
  pending: "bg-amber-50 text-amber-700", draft: "bg-black/5 text-black/60", planning: "bg-black/5 text-black/60",
  rejected: "bg-red-50 text-red-700", failed: "bg-red-50 text-red-700", reversal: "bg-red-50 text-red-700", reversed: "bg-red-50 text-red-700",
};
export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={clsx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[value.toLowerCase()] ?? "bg-blue-50 text-blue-700")}>
      {humanize(value)}
    </span>
  );
}

export function TotalsGrid({ totals, empty = "No records yet." }: { totals: MoneyTotal[]; empty?: string }) {
  if (!totals.length) return <p className="text-sm text-black/50">{empty}</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {totals.map((t, i) => (
        <div key={`${t.currency}-${t.approval_status}-${i}`} className="rounded-lg bg-[var(--brand-soft,theme(colors.black/5%))] p-3">
          <p className="text-xs text-black/55">{t.approval_status ? humanize(t.approval_status) : "Total"}</p>
          <p className="mt-0.5 text-lg font-semibold">{formatMoney(t.total, t.currency)}</p>
          <p className="text-xs text-black/50">{t.count} record{t.count === 1 ? "" : "s"}</p>
        </div>
      ))}
    </div>
  );
}

export function NestedTable<T extends { id: string }>({ rows, total, columns, empty = "Nothing here yet." }: {
  rows: T[]; total?: number; empty?: string;
  columns: { header: string; cell: (r: T) => React.ReactNode; align?: "right" }[];
}) {
  if (!rows.length) return <p className="text-sm text-black/50">{empty}</p>;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-black/45">
            <tr>{columns.map((c) => <th key={c.header} className={clsx("pb-2 pr-4 font-medium", c.align === "right" && "text-right")}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-black/5">
                {columns.map((c) => <td key={c.header} className={clsx("py-2 pr-4", c.align === "right" && "text-right")}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total !== undefined && total > rows.length && (
        <p className="mt-2 text-xs text-black/50">Showing latest {rows.length} of {total}</p>
      )}
    </>
  );
}

export function TabBar<T extends string>({ active, onChange, tabs }: { active: T; onChange: (t: T) => void; tabs: { id: T; label: string }[] }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-black/10">
      {tabs.map((t) => (
        <button
          key={t.id} type="button" role="tab" aria-selected={active === t.id} onClick={() => onChange(t.id)}
          className={clsx("-mb-px border-b-2 px-4 py-2 text-sm", active === t.id ? "border-[var(--brand)] font-medium text-[var(--brand)]" : "border-transparent text-black/60 hover:text-black")}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function HistoryList({ items, loading, error }: { items?: HistoryItem[]; loading?: boolean; error?: string }) {
  if (loading) return <DetailLoading />;
  if (error) return <FormError message={error} />;
  if (!items?.length) return <p className="text-sm text-black/50">No recorded changes.</p>;
  return (
    <ol className="space-y-4">
      {items.map((h) => {
        const keys = [...new Set([...Object.keys(h.old_values ?? {}), ...Object.keys(h.new_values ?? {})])]
          .filter((k) => JSON.stringify(h.old_values?.[k]) !== JSON.stringify(h.new_values?.[k])).slice(0, 8);
        return (
          <li key={h.id} className="border-l-2 border-[var(--brand)] pl-4">
            <p className="text-sm"><span className="font-medium">{humanize(h.action.toLowerCase())}</span> by {h.user_name ?? "system"}</p>
            <p className="text-xs text-black/50">{formatDateTime(h.created_at)}</p>
            {h.action.toLowerCase() === "update" && keys.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-black/70">
                {keys.map((k) => (
                  <li key={k}><span className="font-medium">{k}</span>: {String(h.old_values?.[k] ?? "—")} → {String(h.new_values?.[k] ?? "—")}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function DetailLoading() {
  return <div className="space-y-3" aria-busy>{[0, 1, 2, 3].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-black/[0.06]" />)}</div>;
}

/** Sensitive value shown masked (••••1234) until the user asks to see it. */
export function Reveal({ value }: { value?: string | null }) {
  const [shown, setShown] = useState(false);
  if (!value) return <>—</>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono">{shown ? value : `••••${value.slice(-4)}`}</span>
      <button type="button" onClick={() => setShown((s) => !s)} className="text-xs text-[var(--brand)] hover:underline">{shown ? "Hide" : "Show"}</button>
    </span>
  );
}