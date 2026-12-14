"use client";
import { useState } from "react";
import { useResetPassword } from "@/hooks/account";
import type { ManagedUser } from "@/lib/schemas";
import { Button } from "@/components/ui/Button";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal, Modal, ModalBody, ModalFooter } from "@/components/ui/Modal";

export default function ResetPasswordModal({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
  const reset = useResetPassword();
  const [pw, setPw] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [temp, setTemp] = useState<string | null>(null);

  if (temp) {
    return (
      <Modal onClose={onClose} title="Password reset" description={`Share this with ${user.full_name} securely. It is shown once.`}>
        <ModalBody><code className="block rounded-xl bg-black/[0.06] p-4 text-lg tracking-wide">{temp}</code></ModalBody>
        <ModalFooter><Button onClick={onClose}>Done</Button></ModalFooter>
      </Modal>
    );
  }

  return (
    <FormModal
      onClose={onClose} title="Reset password" description={`Set a new password for ${user.full_name}, or leave it blank to generate one.`}
      submitLabel="Reset password" loading={reset.isPending} error={err ?? reset.error?.message}
      onSubmit={(e) => {
        e.preventDefault();
        if (pw && pw.length < 8) return setErr("Use at least 8 characters");
        setErr(null);
        reset.mutate({ id: user.id, new_password: pw || null }, { onSuccess: (r) => (r.temporary_password ? setTemp(r.temporary_password) : onClose()) });
      }}
    >
      <div className="md:col-span-2">
        <Field label="New password" hint="Optional.">
          <input type="password" autoComplete="new-password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
      </div>
    </FormModal>
  );
}