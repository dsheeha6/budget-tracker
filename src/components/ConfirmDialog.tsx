"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Penny from "@/components/Penny";

// Penny's "are you sure?" popup, used instead of the browser's confirm box.
// A sheet from the bottom on phones, a centered card on wider screens.
export default function ConfirmDialog({
  message,
  confirmLabel = "Delete",
  onConfirm,
  onCancel,
}: {
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Safer default: focus lands on Cancel. Escape closes.
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(27,25,22,.58)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] animate-fade-in sm:items-center"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="card w-full max-w-sm animate-pop-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <Penny size={56} mood="worried" />
          <div className="flex-1">
            <p id="confirm-title" className="font-hand text-lg font-bold">
              You sure?
            </p>
            <p id="confirm-message" className="mt-1 text-sm text-ink-soft">
              {message}
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button ref={cancelRef} type="button" className="btn-secondary" onClick={onCancel}>
            Keep it
          </button>
          <button type="button" className="btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
