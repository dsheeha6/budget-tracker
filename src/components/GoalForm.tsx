"use client";

import { saveGoal, type FormState } from "@/app/(app)/goals/actions";
import SubmitButton from "@/components/SubmitButton";
import type { SavingsGoal } from "@/lib/types";
import { useState } from "react";
import { DEFAULT_GOAL_COLOR, GOAL_COLORS, GOAL_KINDS, goalColor, goalKind } from "@/lib/goals";
import { useFormAction } from "@/lib/useFormAction";

export default function GoalForm({ goal }: { goal?: SavingsGoal }) {
  const { state, pending, onSubmit } = useFormAction<FormState>(saveGoal, null);
  const [kind, setKind] = useState(goal?.kind ?? "saving");
  const k = goalKind(kind);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {goal && <input type="hidden" name="id" value={goal.id} />}
      <fieldset>
        <legend className="label">What&apos;s it for?</legend>
        <div className="grid grid-cols-2 gap-2">
          {GOAL_KINDS.map((option) => (
            <label key={option.key} className="cursor-pointer">
              <input
                type="radio"
                name="kind"
                value={option.key}
                checked={kind === option.key}
                onChange={() => setKind(option.key)}
                className="peer sr-only"
              />
              <span className="block rounded-xl border-2 border-ink/20 px-3 py-2 text-sm font-medium peer-checked:border-ink peer-checked:bg-[var(--yellow-tint)] peer-focus-visible:ring-2">
                {option.icon} {option.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex gap-3">
        <div className="w-20">
          <label className="label" htmlFor="icon">Icon</label>
          <input key={goal ? "icon" : kind} id="icon" name="icon" defaultValue={goal?.icon ?? k.icon} maxLength={16} className="input text-center text-2xl" />
        </div>
        <div className="flex-1">
          <label className="label" htmlFor="name">Name</label>
          <input
            id="name"
            name="name"
            required
            maxLength={50}
            defaultValue={goal?.name}
            placeholder={k.placeholder}
            className="input"
            autoFocus={!goal}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="min-w-0">
          <label className="label" htmlFor="target_amount">{kind === "debt" ? "Amount owed" : "Goal amount"}</label>
          <input
            id="target_amount"
            name="target_amount"
            inputMode="decimal"
            required
            placeholder="$5,000"
            defaultValue={goal ? Number(goal.target_amount).toFixed(2) : ""}
            className="input"
          />
        </div>
        <div className="min-w-0">
          <label className="label" htmlFor="target_date">By (optional)</label>
          <input id="target_date" name="target_date" type="date" defaultValue={goal?.target_date ?? ""} className="input" />
        </div>
      </div>

      {!goal && (
        <div>
          <label className="label" htmlFor="starting_amount">{kind === "debt" ? "Already paid off (optional)" : "Already saved (optional)"}</label>
          <input id="starting_amount" name="starting_amount" inputMode="decimal" placeholder="$0" className="input" />
        </div>
      )}

      <fieldset>
        <legend className="label">Color</legend>
        <div className="flex flex-wrap gap-2">
          {GOAL_COLORS.map((c) => (
            <label key={c.hex} className="cursor-pointer" title={c.name}>
              <input
                type="radio"
                name="color"
                value={c.hex}
                defaultChecked={goalColor(goal?.color ?? DEFAULT_GOAL_COLOR).hex === c.hex}
                className="peer sr-only"
              />
              <span
                className="block h-10 w-10 rounded-full border-[2.5px] border-ink ring-offset-2 ring-offset-background peer-checked:ring-[3px] peer-checked:ring-ink peer-focus-visible:ring-2"
                style={{ backgroundColor: c.fill, filter: "url(#ink-wobble)" }}
              />
              <span className="sr-only">{c.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="text-xs text-ink-soft">With a date, Penny works out how much to put in each month to get there, and you can set it to happen automatically.</p>
      {state?.error && <p className="text-sm text-brand-red">{state.error}</p>}
      <SubmitButton pending={pending} className="btn-savings w-full">{goal ? "Save" : "Create goal"}</SubmitButton>
    </form>
  );
}
