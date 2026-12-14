import type { GenderBreakdown } from "@/lib/schemas";

const PARTS = [
  { key: "female", label: "Female", color: "var(--brand)" },
  { key: "male", label: "Male", color: "var(--brand2)" },
  { key: "other", label: "Other / unspecified", color: "#9ca3af" },
] as const;

export default function GenderDonut({ data, available = true }: { data: GenderBreakdown; available?: boolean }) {
  if (!available) return <p className="py-10 text-center text-sm text-black/50">Gender isn’t recorded on beneficiaries yet.</p>;
  if (data.total === 0) return <p className="py-10 text-center text-sm text-black/50">No beneficiaries match these filters.</p>;

  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0 -rotate-90" role="img" aria-label="Beneficiaries by gender">
        <circle cx="70" cy="70" r={R} fill="none" stroke="currentColor" opacity={0.08} strokeWidth="16" />
        {PARTS.map((p) => {
          const len = (data[p.key] / data.total) * C;
          const el = len > 0 && (
            <circle key={p.key} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="16"
              strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />
          );
          offset += len;
          return el;
        })}
        <text x="70" y="70" transform="rotate(90 70 70)" textAnchor="middle" dominantBaseline="central" fontSize="20" fontWeight="600" fill="currentColor">
          {data.total.toLocaleString()}
        </text>
      </svg>
      <ul className="space-y-2 text-sm">
        {PARTS.map((p) => (
          <li key={p.key} className="flex items-center gap-2">
            <i className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
            <span className="w-36 text-black/70">{p.label}</span>
            <span className="font-medium">{data[p.key].toLocaleString()}</span>
            <span className="text-black/50">{Math.round((data[p.key] / data.total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
