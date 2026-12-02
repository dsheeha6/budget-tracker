"use client";

import { saveRecurring, type FormState } from "@/app/(app)/recurring/actions";
import RepeatFields from "@/components/RepeatFields";
import SubmitButton from "@/components/SubmitButton";
import { presetFor } from "@/lib/recurring";
import Link from "next/link";
import type { CategoryGroup, RecurringTransaction } from "@/lib/types";
import { useFormAction } from "@/lib/useFormAction";

// Adds or edits a bill (rent, Spotify...). Payments already added stay as they are.
export default function RecurringForm({
  recurring: r,
  defaultDate,
  groups,
}: {
  recurring?: RecurringTransaction;
  defaultDate: string;
  groups: CategoryGroup[];
}) {
  const { state, pending, onSubmit } = useFormAction<FormState>(saveRecurring, null);

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {r && <input type="hidden" name="id" value={r.id} />}

      <div className="flex items-center justify-center gap-1 py-2">
        <span className="text-4xl font-semibold text-zinc-400">$</span>
        <input
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={!r}
          required
          placeholder="0.00"
          defaultValue={r ? Number(r.amount).toFixed(2) : ""}
          aria-label="Amount"
          className="w-48 bg-transparent text-center text-5xl font-bold outline-none placeholder:text-zinc-300 dark:placeholder:text-zinc-700"
        />
      </div>

      <div className="card space-y-3">
        <div className="flex gap-2">
          <div className="w-20">
            <label className="label" htmlFor="icon">Icon</label>
            <input id="icon" name="icon" defaultValue={r?.icon ?? "🔁"} maxLength={16} className="input text-center text-xl" />
          </div>
          <div className="flex-1">
            <label className="label" htmlFor="merchant">Name</label>
            <input
              id="merchant"
              name="merchant"
              required
              defaultValue={r?.merchant ?? ""}
              placeholder="Rent, Spotify…"
              autoComplete="off"
              className="input"
            />
          </div>
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <label className="label" htmlFor="group_id">Folder</label>
            <Link href="/categories/groups/new" className="text-xs font-semibold text-accent">
              + New folder
            </Link>
          </div>
          <select id="group_id" name="group_id" defaultValue={r?.group_id ?? ""} className="input">
            <option value="">No folder</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.icon} {g.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="next_date">{r ? "Next date" : "Next payment date"}</label>
          <input id="next_date" name="next_date" type="date" required defaultValue={r?.next_date ?? defaultDate} className="input" />
          {!r && (
            <p className="mt-1 text-xs text-ink-soft">
              The next one that hasn&apos;t happened yet. A past date adds every payment since then.
            </p>
          )}
        </div>
        <RepeatFields
          allowNone={false}
          initial={r ? presetFor(r.every, r.unit) : "monthly"}
          every={r?.every}
          unit={r?.unit}
          endDate={r?.end_date}
        />
        <div>
          <label className="label" htmlFor="note">Note</label>
          <input id="note" name="note" defaultValue={r?.note ?? ""} placeholder="Optional" className="input" />
        </div>
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <SubmitButton pending={pending}>{r ? "Save changes" : "Add bill"}</SubmitButton>
    </form>
  );
}
