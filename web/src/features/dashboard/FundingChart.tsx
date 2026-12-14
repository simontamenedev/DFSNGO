import { compact, monthLabel } from "@/lib/format";
import type { Summary } from "@/lib/schemas";

/** Dependency-free grouped bar chart: contributions vs payouts per month. */
export default function FundingChart({ data, currency }: { data: Summary["by_month"]; currency: string }) {
  if (data.length === 0) return <p className="py-10 text-center text-sm text-black/50">No activity in this period.</p>;

  const W = 560, H = 220, padL = 44, padB = 28, padT = 10;
  const max = Math.max(1, ...data.flatMap((d) => [d.contributions, d.disbursements]));
  const slot = (W - padL) / data.length;
  const barW = Math.min(26, slot / 3);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / max);
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Contributions and payouts by month, ${currency}`} className="w-full">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(max * t)} y2={y(max * t)} stroke="currentColor" opacity={0.1} />
            <text x={padL - 6} y={y(max * t) + 3} textAnchor="end" fontSize="10" fill="currentColor" opacity={0.55}>{compact(max * t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = padL + slot * i + slot / 2;
          return (
            <g key={d.month}>
              <rect x={cx - barW - 1} width={barW} y={y(d.contributions)} height={H - padB - y(d.contributions)} rx={3} fill="var(--brand)">
                <title>{`${d.month} contributions: ${d.contributions.toLocaleString()} ${currency}`}</title>
              </rect>
              <rect x={cx + 1} width={barW} y={y(d.disbursements)} height={H - padB - y(d.disbursements)} rx={3} fill="var(--brand2)">
                <title>{`${d.month} payouts: ${d.disbursements.toLocaleString()} ${currency}`}</title>
              </rect>
              <text x={cx} y={H - 10} textAnchor="middle" fontSize="10" fill="currentColor" opacity={0.6}>{monthLabel(d.month)}</text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex gap-4 text-xs text-black/60">
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[var(--brand)]" />Contributions</span>
        <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[var(--brand2)]" />Payouts</span>
      </div>
    </div>
  );
}
