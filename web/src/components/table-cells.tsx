import clsx from "clsx";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

/** Two-line cell: strong title + muted subtitle (like the Disbursements table). */
export function CellStack({ title, sub, mono }: { title: React.ReactNode; sub?: React.ReactNode; mono?: boolean }) {
  return (
    <div className="leading-snug">
      <div className={clsx("font-medium text-black/85", mono && "font-mono text-[13px] tracking-wide")}>{title}</div>
      {sub ? <div className="mt-0.5 text-xs text-black/45">{sub}</div> : null}
    </div>
  );
}

const TONES = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-700 ring-amber-200",
  danger: "bg-red-50 text-red-700 ring-red-200",
  neutral: "bg-black/[0.04] text-black/60 ring-black/10",
} as const;

/** Small status chip with a leading dot. */
export function StatusPill({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium ring-1 ring-inset", TONES[tone])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {children}
    </span>
  );
}

/** "Review ›" style row action. */
export function RowLink({ href, children = "Details" }: { href: string; children?: React.ReactNode }) {
  return (
    <Link
      href={href}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 text-sm text-black/65 hover:text-black"
    >
      {children}
      <ChevronRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}