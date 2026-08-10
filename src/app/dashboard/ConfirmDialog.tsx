"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, X } from "lucide-react";

export type ConfirmOptions = {
  title: string;
  message: string;
  /** Label for the affirmative button. */
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red styling for destructive actions (the default). */
  tone?: "danger" | "brand";
};

/**
 * Promise-based replacement for `window.confirm`, styled like the rest of the
 * dashboard. Drop-in at the call site:
 *
 *   const { confirm, confirmDialog } = useConfirm();
 *   if (!(await confirm({ title: "Delete image?", message: "…" }))) return;
 *   …
 *   return <>{…}{confirmDialog}</>
 */
export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback(
    (next: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        // A second prompt while one is open would strand the first promise
        // forever, so settle it as a cancel before taking over.
        resolveRef.current?.(false);
        resolveRef.current = resolve;
        setOptions(next);
      }),
    []
  );

  const settle = useCallback((value: boolean) => {
    resolveRef.current?.(value);
    resolveRef.current = null;
    setOptions(null);
  }, []);

  // A component unmounting mid-prompt must not leave its caller awaiting.
  useEffect(() => () => resolveRef.current?.(false), []);

  const confirmDialog = options ? (
    <ConfirmDialog
      {...options}
      onCancel={() => settle(false)}
      onConfirm={() => settle(true)}
    />
  ) : null;

  return { confirm, confirmDialog };
}

export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  tone = "danger",
  onConfirm,
  onCancel,
}: ConfirmOptions & { onConfirm: () => void; onCancel: () => void }) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKeyDown);

    // Focus the action so the dialog is operable from the keyboard alone.
    confirmRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onCancel]);

  const danger = tone === "danger";

  return (
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-message"
    >
      <div
        className="fixed inset-0 bg-ink/50 backdrop-blur-sm animate-overlay-in"
        onClick={onCancel}
      />

      <div className="relative w-full max-w-sm dash-card p-6 shadow-2xl animate-panel-in">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close"
          className="absolute top-4 right-4 grid place-items-center w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-black/5 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <span
          className={`grid place-items-center w-12 h-12 rounded-2xl mb-4 ${
            danger ? "bg-red-50 text-red-500" : "bg-brand-50 text-brand-600"
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </span>

        <h3
          id="confirm-dialog-title"
          className="font-display font-bold text-ink text-lg mb-1.5"
        >
          {title}
        </h3>
        <p id="confirm-dialog-message" className="text-sm text-slate-500 leading-relaxed">
          {message}
        </p>

        <div className="flex gap-3 pt-5">
          <button type="button" onClick={onCancel} className="btn btn-outline flex-1">
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className={
              danger
                ? "btn flex-1 bg-red-600 text-white hover:bg-red-700 shadow-md"
                : "btn btn-brand flex-1"
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
