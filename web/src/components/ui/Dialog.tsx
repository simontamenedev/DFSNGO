"use client";
import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { Button } from "./Button";
import { FormError } from "./Field";

type Base = {
  onClose: () => void;
  title: string;
  description?: string;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
};
const WIDTH = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-3xl" };

/** Mount to open, unmount to close: {open && <Dialog onClose={…}>…</Dialog>}. Native <dialog>: focus trap + Esc included. */
function Shell({ side, size = "md", onClose, title, description, headerExtra, footer, children }:
  Base & { side: "center" | "right"; size?: keyof typeof WIDTH }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      aria-labelledby={titleId}
      className={clsx(
        "w-full bg-white p-0 text-black shadow-2xl backdrop:bg-black/40",
        side === "right" ? "m-0 ml-auto h-dvh max-h-dvh max-w-2xl rounded-none" : clsx("rounded-xl", WIDTH[size]),
      )}
    >
      <div className={clsx("flex flex-col", side === "right" ? "h-dvh" : "max-h-[90dvh]")}>
        <header className="flex items-start justify-between gap-4 border-b border-black/10 px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-lg font-semibold">{title}</h2>
            {description && <p className="mt-0.5 truncate text-sm text-black/60">{description}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {headerExtra}
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-black/60 hover:bg-black/5 hover:text-black">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-black/10 bg-black/[0.02] px-6 py-3">{footer}</footer>}
      </div>
    </dialog>
  );
}

export const Dialog = (p: Base & { size?: keyof typeof WIDTH }) => <Shell side="center" {...p} />;
/** Slide-over panel for detail views. */
export const Drawer = (p: Base) => <Shell side="right" {...p} />;

/** Dialog + <form>. Fields go inside; the submit button sits in the footer and targets the form by id. */
export function FormDialog({ onClose, onSubmit, title, description, submitLabel = "Save", submitting, error, size = "md", children }: {
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  title: string; description?: string; submitLabel?: string; submitting?: boolean; error?: string;
  size?: keyof typeof WIDTH; children: React.ReactNode;
}) {
  const formId = useId();
  return (
    <Dialog
      onClose={onClose} title={title} description={description} size={size}
      footer={<>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" form={formId} loading={submitting}>{submitLabel}</Button>
      </>}
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="grid gap-4 md:grid-cols-2">
        {children}
        {error && <div className="md:col-span-2"><FormError message={error} /></div>}
      </form>
    </Dialog>
  );
}
