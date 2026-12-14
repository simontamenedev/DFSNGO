"use client";
import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "./Button";
import { FormError } from "./Field";

type ModalProps = {
  open?: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** "center" = dialog, "right" = side drawer (used for record details). */
  placement?: "center" | "right";
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
};

const WIDTH = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl" };

/** Built on native <dialog>: focus trap, Escape to close and inert background come from the browser.
 *  Mount it conditionally ({x && <Modal/>}) so forms inside reset every time it opens. */
export function Modal({ open = true, onClose, title, description, placement = "center", size = "md", children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const drawer = placement === "right";
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }} // click on the backdrop
      aria-labelledby="modal-title"
      className={clsx(
        "w-full overflow-hidden bg-white p-0 text-inherit shadow-2xl backdrop:bg-black/40",
        drawer ? "ml-auto mr-0 my-0 h-dvh max-h-none max-w-xl rounded-none" : clsx("m-auto rounded-2xl", WIDTH[size]),
      )}
    >
      {open && (
        <div className={clsx("flex flex-col", drawer ? "h-dvh" : "max-h-[88dvh]")}>
          <header className="flex items-start justify-between gap-4 border-b border-black/10 px-6 py-5">
            <div className="min-w-0">
              <h2 id="modal-title" className="truncate text-lg font-semibold text-[var(--brand)]">{title}</h2>
              {description && <p className="mt-1 text-sm text-black/60">{description}</p>}
            </div>
            <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-black/50 hover:bg-black/5 hover:text-black">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}

export const ModalBody = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
);
export const ModalFooter = ({ children }: { children: React.ReactNode }) => (
  <footer className="flex justify-end gap-2 border-t border-black/10 bg-black/[0.02] px-6 py-4">{children}</footer>
);

/** Create / edit form in a modal. Put <Field>s inside; use `md:col-span-2` on a wrapper for full-width rows. */
export function FormModal({
  onClose, title, description, onSubmit, submitLabel = "Save changes", loading, error, size, children,
}: {
  onClose: () => void; title: string; description?: string; onSubmit: React.FormEventHandler<HTMLFormElement>;
  submitLabel?: string; loading?: boolean; error?: string; size?: ModalProps["size"]; children: React.ReactNode;
}) {
  return (
    <Modal onClose={onClose} title={title} description={description} size={size}>
      <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <div className="grid gap-4 md:grid-cols-2">{children}</div>
          {error && <div className="mt-4"><FormError message={error} /></div>}
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>{submitLabel}</Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}

export function ConfirmModal({
  onClose, onConfirm, title, message, confirmLabel = "Delete", loading, error,
}: {
  onClose: () => void; onConfirm: () => void; title: string; message: string; confirmLabel?: string; loading?: boolean; error?: string;
}) {
  return (
    <Modal onClose={onClose} title={title} size="sm">
      <ModalBody>
        <p className="text-sm text-black/70">{message}</p>
        {error && <div className="mt-4"><FormError message={error} /></div>}
      </ModalBody>
      <ModalFooter>
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </ModalFooter>
    </Modal>
  );
}