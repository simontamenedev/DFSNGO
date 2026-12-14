import clsx from "clsx";

const TONES = {
  active: "bg-emerald-50 text-emerald-700",
  planning: "bg-amber-50 text-amber-700",
  completed: "bg-neutral-100 text-neutral-600",
  neutral: "bg-black/5 text-black/70",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize", TONES[tone])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}
