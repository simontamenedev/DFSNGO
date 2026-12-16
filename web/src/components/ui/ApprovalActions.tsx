"use client";
// components/ui/ApprovalActions.tsx
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useMe } from "@/hooks/useAuth";
import { can, type PermissionModule } from "@/lib/permissions";

type Step = { action: string; label: string; danger?: boolean; ask?: "reason" | "reference" };

// status -> the next steps a user with the "approve" permission can take
const FLOWS: Record<"disbursement" | "allocation", Record<string, Step[]>> = {
  disbursement: {
    pending: [
      { action: "approve", label: "Approve" },
      { action: "reject", label: "Reject", danger: true, ask: "reason" },
    ],
    approved: [
      { action: "disburse", label: "Mark disbursed", ask: "reference" },
      { action: "fail", label: "Mark failed", danger: true, ask: "reason" },
    ],
  },
  allocation: {
    draft: [
      { action: "approve", label: "Approve" },
      { action: "reject", label: "Reject", danger: true },
    ],
  },
};

type Transition = {
  mutate: (v: { id: string; body: Record<string, unknown> }, o?: { onSuccess?: () => void }) => void;
  isPending: boolean;
  error: Error | null;
};

export default function ApprovalActions({ flow, module, id, status, transition }: {
  flow: keyof typeof FLOWS; module: PermissionModule; id: string; status: string; transition: Transition;
}) {
  const { data: me } = useMe();
  const [step, setStep] = useState<Step | null>(null);
  const [text, setText] = useState("");

  const steps = FLOWS[flow][status] ?? [];
  if (!can(me, module, "approve") || steps.length === 0) return null;

  const run = (s: Step, value?: string) => {
    const body: Record<string, unknown> = { action: s.action };
    if (s.ask === "reason") body.reason = value;
    if (s.ask === "reference" && value) body.payment_reference = value;
    transition.mutate({ id, body }, { onSuccess: () => { setStep(null); setText(""); } });
  };

  const choose = (s: Step) => {
    if (s.ask) { setStep(s); setText(""); } else run(s);
  };

  return (
    <section aria-label="Next step" className="space-y-3 rounded-xl border border-black/10 bg-black/[0.02] p-4">
      <p className="text-sm font-medium">Next step</p>

      {!step && (
        <div className="flex flex-wrap gap-2">
          {steps.map((s) => (
            <Button key={s.action} variant={s.danger ? "danger" : "primary"} loading={transition.isPending && !s.ask} onClick={() => choose(s)}>
              {s.label}
            </Button>
          ))}
        </div>
      )}

      {step && (
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block text-black/70">
              {step.ask === "reason" ? "Reason (required)" : "Payment reference (optional)"}
            </span>
            <input
              autoFocus value={text} onChange={(e) => setText(e.target.value)}
              maxLength={step.ask === "reason" ? 500 : 120}
              className="w-full rounded-xl border border-black/15 px-3 py-2.5"
            />
          </label>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep(null)}>Back</Button>
            <Button
              variant={step.danger ? "danger" : "primary"} loading={transition.isPending}
              disabled={step.ask === "reason" && !text.trim()}
              onClick={() => run(step, text.trim())}
            >
              {step.label}
            </Button>
          </div>
        </div>
      )}

      {transition.error && <p role="alert" className="text-sm text-red-700">{transition.error.message}</p>}
    </section>
  );
}