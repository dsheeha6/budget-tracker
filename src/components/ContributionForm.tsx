"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addContribution, type FormState } from "@/app/(app)/goals/actions";
import CoinBurst from "@/components/CoinBurst";
import SubmitButton from "@/components/SubmitButton";
import { parseMoney } from "@/lib/money";
import { useFormAction } from "@/lib/useFormAction";

// Quick "put money in" form on a goal's screen. Clears itself after each save.
export default function ContributionForm({ goalId, defaultDate }: { goalId: string; defaultDate: string }) {
  const { state, pending, onSubmit } = useFormAction<FormState>(addContribution, null);
  const [kind, setKind] = useState<"in" | "out">("in");
  const formRef = useRef<HTMLFormElement>(null);
  const [burst, setBurst] = useState<{ kind: "in" | "out"; amount: number } | null>(null);
  const endBurst = useCallback(() => setBurst(null), []);

  // Saved: play the coins (read the amount before the form clears), then reset.
  useEffect(() => {
    if (!state || state.error || !formRef.current) return;
    const amount = parseMoney(new FormData(formRef.current).get("amount"));
    const kind = new FormData(formRef.current).get("kind") === "out" ? "out" : "in";
    formRef.current.reset();
    if (!Number.isNaN(amount)) setBurst({ kind, amount });
  }, [state]);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="goal_id" value={goalId} />
      <input type="hidden" name="kind" value={kind} />

      <div className="grid grid-cols-2 gap-2 font-hand text-sm font-bold">
        {(["in", "out"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            aria-pressed={kind === k}
            className={`btn py-2 ${kind === k ? (k === "in" ? "text-ink" : "text-brand-red") : "text-ink-soft"}`}
            style={
              {
                "--ink-fill": kind === k ? (k === "in" ? "var(--yellow)" : "var(--red-tint)") : "var(--card)",
                "--ink-shadow": kind === k ? "0px" : "3px",
                transform: kind === k ? "translate(3px, 3px)" : undefined,
              } as React.CSSProperties
            }
          >
            {k === "in" ? "Add money" : "Take out"}
          </button>
        ))}
      </div>

      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="amount">Amount</label>
          <input id="amount" name="amount" inputMode="decimal" required placeholder="$100" autoComplete="off" className="input" />
        </div>
        <div className="min-w-0 flex-1">
          <label className="label" htmlFor="date">Date</label>
          <input id="date" name="date" type="date" defaultValue={defaultDate} className="input" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="note">Note (optional)</label>
        <input id="note" name="note" maxLength={100} placeholder="Paycheck transfer" className="input" />
      </div>
      {state?.error && <p className="text-sm text-brand-red">{state.error}</p>}
      <SubmitButton pending={pending} className={kind === "in" ? "btn-savings w-full" : "btn-danger w-full"}>{kind === "in" ? "Add to goal" : "Take out of goal"}</SubmitButton>
      {burst && <CoinBurst kind={burst.kind} amount={burst.amount} onDone={endBurst} />}
    </form>
  );
}
