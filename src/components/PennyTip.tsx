"use client";

import { useState } from "react";
import Penny from "@/components/Penny";
import { dismissTip } from "@/app/(app)/tour-actions";
import type { TipId } from "@/lib/onboarding";

// A one-time tip from teacher Penny the first time someone opens a tab.
// The page only renders it while the tip's id isn't in profiles.tips_seen.
export default function PennyTip({ id, title, children }: { id: TipId; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <section className="card flex items-start gap-3" style={{ "--ink-fill": "var(--yellow-tint)" } as React.CSSProperties}>
      <Penny size={64} mood="teaching" cap />
      <div className="flex-1">
        <p className="font-hand text-lg font-bold">{title}</p>
        <p className="mt-0.5 font-note text-[22px] leading-tight">{children}</p>
        <button
          type="button"
          className="mt-1 min-h-11 text-sm font-semibold text-accent"
          onClick={() => {
            setOpen(false);
            void dismissTip(id);
          }}
        >
          Got it
        </button>
      </div>
    </section>
  );
}
