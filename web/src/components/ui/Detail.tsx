"use client";
import clsx from "clsx";

export const fmtDate = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";
export const fmtDateTime = (v?: string | null) =>
  v ? new Date(v).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
export const fmtMoney = (amount?: number | null, currency?: string | null) =>
  amount == null ? "—" : `${currency ?? ""} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`.trim();

export function DetailGrid({ items }: { items: { label: string; value: React.ReactNode; wide?: boolean; hidden?: boolean }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.filter((i) => !i.hidden).map((i) => (
        <div key={i.label} className={clsx(i.wide && "sm:col-span-2")}>
          <dt className="text-xs font-medium uppercase tracking-wide text-black/50">{i.label}</dt>
          <dd className="mt-1 whitespace-pre-line text-sm text-black/85">{i.value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StatTile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-black/10 bg-black/[0.02] px-4 py-3">
      <p className="text-xs text-black/55">{label}</p>
      <p className="mt-0.5 text-xl font-semibold text-[var(--brand)]">{value}</p>
    </div>
  );
}

export function Tabs<K extends string>({
  tabs, active, onChange,
}: { tabs: { id: K; label: string; count?: number }[]; active: K; onChange: (id: K) => void }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-black/10">
      {tabs.map((t) => (
        <button
          key={t.id} role="tab" aria-selected={active === t.id} onClick={() => onChange(t.id)}
          className={clsx(
            "-mb-px border-b-2 px-3 py-2 text-sm font-medium transition",
            active === t.id ? "border-[var(--accent)] text-[var(--brand)]" : "border-transparent text-black/55 hover:text-black",
          )}
        >
          {t.label}{t.count !== undefined && <span className="ml-1.5 text-xs text-black/45">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg bg-black/[0.03] px-4 py-6 text-center text-sm text-black/55">{children}</p>
);

/** Compact list used for nested records inside a detail drawer. */
export function MiniList({ rows, empty }: { rows: { id: string; title: string; meta?: string; right?: string }[]; empty: string }) {
  if (!rows.length) return <Note>{empty}</Note>;
  return (
    <ul className="divide-y divide-black/5 rounded-xl border border-black/10">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
          <div className="min-w-0"><p className="truncate font-medium">{r.title}</p>{r.meta && <p className="text-xs text-black/50">{r.meta}</p>}</div>
          {r.right && <span className="shrink-0 font-medium tabular-nums">{r.right}</span>}
        </li>
      ))}
    </ul>
  );
}