"use client";

import { useState } from "react";
import { saveRecurring, type FormState } from "@/app/(app)/recurring/actions";
import CategoryPicker from "@/components/CategoryPicker";
import RepeatFields from "@/components/RepeatFields";
import SubmitButton from "@/components/SubmitButton";
import { presetFor } from "@/lib/recurring";
import type { Category, CategoryGroup, RecurringTransaction } from "@/lib/types";
import { useFormAction } from "@/lib/useFormAction";

// Edits a repeating purchase. Purchases already posted stay as they are.
export default function RecurringForm({
  recurring: r,
  categories,
  groups,
}: {
  recurring: RecurringTransaction;
  categories: Category[];
  groups: CategoryGroup[];
}) {
  const { state, pending, onSubmit } = useFormAction<FormState>(saveRecurring, null);
  const [categoryId, setCategoryId] = useState(r.category_id);

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="category_id" value={categoryId} />

      <div className="flex items-center justify-center gap-1 py-2">
        <span className="text-4xl font-semibold text-zinc-400">$</span>
        <input
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          required
          placeholder="0.00"
          defaultValue={Number(r.amount).toFixed(2)}
          aria-label="Amount"
          className="w-48 bg-transparent text-center text-5xl font-bold outline-none placeholder:text-zinc-300 dark:placeholder:text-zinc-700"
        />
      </div>

      <div>
        <span className="label">Category</span>
        <CategoryPicker categories={categories} groups={groups} value={categoryId} onChange={setCategoryId} />
      </div>

      <div className="card space-y-3">
        <div>
          <label className="label" htmlFor="merchant">Store</label>
          <input id="merchant" name="merchant" defaultValue={r.merchant ?? ""} placeholder="Optional" autoComplete="off" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="next_date">Next date</label>
          <input id="next_date" name="next_date" type="date" required defaultValue={r.next_date} className="input" />
        </div>
        <RepeatFields
          allowNone={false}
          initial={presetFor(r.every, r.unit)}
          every={r.every}
          unit={r.unit}
          endDate={r.end_date}
        />
        <div>
          <label className="label" htmlFor="note">Note</label>
          <input id="note" name="note" defaultValue={r.note ?? ""} placeholder="Optional" className="input" />
        </div>
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <SubmitButton pending={pending}>Save changes</SubmitButton>
    </form>
  );
}
