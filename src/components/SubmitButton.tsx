"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import ConfirmDialog from "@/components/ConfirmDialog";

// A submit button that disables itself while its form's Server Action runs.
// With confirmMessage, Penny asks first (our own popup, not the browser's).
export default function SubmitButton({
  children,
  pendingText = "Saving…",
  className = "btn-primary w-full",
  formAction,
  confirmMessage,
  confirmLabel = "Delete",
  pending: pendingProp,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  formAction?: (formData: FormData) => void | Promise<void>;
  confirmMessage?: string;
  /** The popup's go-ahead button. */
  confirmLabel?: string;
  /** Pass when the form submits through useActionState instead of `action`. */
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  const ref = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);

  return (
    <>
      <button
        ref={ref}
        type="submit"
        disabled={pending}
        formAction={formAction}
        className={className}
        onClick={(e) => {
          if (!confirmMessage) return;
          e.preventDefault();
          setAsking(true);
        }}
      >
        {pending ? pendingText : children}
      </button>
      {asking && confirmMessage && (
        <ConfirmDialog
          message={confirmMessage}
          confirmLabel={confirmLabel}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            // Submitting through the button keeps its formAction, if any.
            // requestSubmit doesn't fire click, so this won't ask again.
            const button = ref.current;
            button?.form?.requestSubmit(button);
          }}
        />
      )}
    </>
  );
}
