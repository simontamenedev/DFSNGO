"use client";
import type { Perms } from "@/hooks/account";

const ACTIONS = ["view", "create", "update", "delete"] as const;
const GLOBAL = new Set(["tenants", "regions"]); // tenant admins may only ever view these
const label = (m: string) => m.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

type Props = {
  catalog: Perms;                 // module -> supported actions
  value: Perms;
  onChange?: (v: Perms) => void;
  grantable?: Perms;              // what the current admin holds (ignored for platform admins)
  isPlatform?: boolean;
  readOnly?: boolean;
};

export default function PermissionMatrix({ catalog, value, onChange, grantable, isPlatform, readOnly }: Props) {
  const allowed = (m: string, a: string) =>
    !readOnly && (isPlatform || ((grantable?.[m] ?? []).includes(a) && !(GLOBAL.has(m) && a !== "view")));

  const toggle = (m: string, a: string) => {
    const cur = value[m] ?? [];
    const next = cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a];
    const copy = { ...value };
    if (next.length) copy[m] = next; else delete copy[m];
    onChange?.(copy);
  };

  return (
    <div className="overflow-x-auto rounded-2xl border border-black/10 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-black/10 text-left text-xs uppercase tracking-wide text-black/50">
            <th className="px-4 py-3 font-medium">Module</th>
            {ACTIONS.map((a) => <th key={a} className="px-4 py-3 text-center font-medium">{a}</th>)}
          </tr>
        </thead>
        <tbody>
          {Object.keys(catalog).map((m) => (
            <tr key={m} className="border-b border-black/5 last:border-0">
              <td className="px-4 py-2.5 font-medium">{label(m)}</td>
              {ACTIONS.map((a) => (
                <td key={a} className="px-4 py-2.5 text-center">
                  {catalog[m].includes(a) ? (
                    <input
                      type="checkbox" className="h-4 w-4 accent-[var(--brand)]"
                      aria-label={`${label(m)} ${a}`}
                      checked={(value[m] ?? []).includes(a)}
                      disabled={!allowed(m, a)}
                      onChange={() => toggle(m, a)}
                    />
                  ) : <span className="text-black/20" aria-hidden>—</span>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}