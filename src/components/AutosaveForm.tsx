"use client";

import { useRef, useState } from "react";
import { saveAutosave, type FormState } from "@/app/(app)/goals/actions";
import RepeatFields from "@/components/RepeatFields";
import SubmitButton from "@/components/SubmitButton";
import { perPeriod } from "@/lib/autosave";
import { money } from "@/lib/money";
import { REPEAT_PRESETS } from "@/lib/recurring";
import type { RepeatUnit } from "@/lib/types";
import { useFormAction } from "@/lib/useFormAction";

// Set up money going toward a goal on a schedule. Penny suggests an amount
// when the goal has a date.
export default function AutosaveForm({
  goalId,
  defaultDate,
  perMonth,
  verb,
}: {
  goalId: string;
  defaultDate: string;
  /** What it takes a month to hit the goal's date. Null without a date. */
  perMonth: number | null;
  verb: string;
}) {
  const { state, pending, onSubmit } = useFormAction<FormState>(saveAutosave, null);
  const formRef = useRef<HTMLFormElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const [suggestion, setSuggestion] = useState(perMonth);

  // Penny's amount for whichever schedule is picked.
  function updateSuggestion() {
    if (perMonth === null || !formRef.current) return;
    const data = new FormData(formRef.current);
    const key = String(data.get("repeat"));
    const preset = REPEAT_PRESETS.find((p) => p.key === key);
    const every = preset ? preset.every : Number(data.get("every")) || 1;
    const unit = (preset ? preset.unit : String(data.get("unit") ?? "month")) as RepeatUnit;
    setSuggestion(perPeriod(perMonth, every, unit));
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} onChange={updateSuggestion} className="space-y-3">
      <input type="hidden" name="goal_id" value={goalId} />
      <div>
        <h2 className="font-hand text-lg font-bold">🔁 Auto-{verb}</h2>
        <p className="text-xs text-ink-soft">Put a set amount toward this goal on a schedule. It&apos;s added on each date.</p>
      </div>

      {suggestion !== null ? (
        <div className="flex items-center gap-2 rounded-xl bg-[var(--yellow-tint)] px-3 py-2 text-sm">
          <span className="flex-1">
            Penny suggests <b>{money(suggestion)}</b> each time to hit your date.
          </span>
          <button
            type="button"
            className="shrink-0 font-hand font-bold text-accent"
            onClick={() => {
              if (amountRef.current) amountRef.current.value = suggestion.toFixed(2);
            }}
          >
            Use it
          </button>
        </div>
      ) : (
        <p className="text-xs text-ink-soft">Add a &quot;By&quot; date to the goal and Penny will suggest an amount.</p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className="label" htmlFor="autosave-amount">Amount</label>
          <input
            ref={amountRef}
            id="autosave-amount"
            name="amount"
            inputMode="decimal"
            required
            placeholder="$0.00"
            defaultValue={perMonth !== null ? perMonth.toFixed(2) : ""}
            className="input"
          />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="autosave-date">First date</label>
          <input id="autosave-date" name="next_date" type="date" required defaultValue={defaultDate} className="input" />
        </div>
      </div>
      <RepeatFields allowNone={false} initial="monthly" showEnd={false} />

      {state?.error && <p className="text-sm text-brand-red">{state.error}</p>}
      <SubmitButton pending={pending} className="btn-savings w-full">
        Start auto-{verb}
      </SubmitButton>
    </form>
  );
}
