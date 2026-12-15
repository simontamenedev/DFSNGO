// components/ui/StatusBadge.tsx
const CLS: Record<string, string> = {
  draft: "bg-black/10 text-black/70",
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-blue-100 text-blue-800",
  rejected: "bg-red-100 text-red-800",
  disbursed: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-800",
};

export default function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${CLS[status] ?? "bg-black/10 text-black/70"}`}>
      {status.replace(/_/g, " ")}
    </span>
  );
}
