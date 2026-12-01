"use client";

import { useRef, useState } from "react";
import { saveTransaction, type FormState } from "@/app/(app)/transactions/actions";
import CategoryPicker from "@/components/CategoryPicker";
import OverspendAlert, { type Overspend } from "@/components/OverspendAlert";
import { parseMoney } from "@/lib/money";
import RepeatFields from "@/components/RepeatFields";
import SubmitButton from "@/components/SubmitButton";
import type { Category, CategoryGroup, Transaction } from "@/lib/types";
import { useFormAction } from "@/lib/useFormAction";

// Built for speed: amount is focused on open, one tap picks the category,
// and everything else is optional.
export default function TransactionForm({
  categories,
  groups,
  transaction,
  defaultDate,
  back,
  overspend,
  repeat,
}: {
  categories: Category[];
  groups: CategoryGroup[];
  transaction?: Transaction;
  defaultDate: string;
  back: string;
  /** This month's spent/budget per category. Given = Penny checks before going over. */
  overspend?: { month: string; totals: Record<string, { spent: number; budget: number }> };
  /** Starting choice for the Repeats menu (new purchases only), e.g. "monthly". */
  repeat?: string;
}) {
  const { state, pending, onSubmit } = useFormAction<FormState>(saveTransaction, null);
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? "");
  const isRefund = transaction ? transaction.amount < 0 : false;
  const [alert, setAlert] = useState<Overspend | null>(null);
  const confirmed = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (!confirmed.current && overspend && !transaction) {
      const data = new FormData(e.currentTarget);
      const amount = parseMoney(data.get("amount"));
      const totals = overspend.totals[categoryId];
      const inThisMonth = String(data.get("date") ?? "").startsWith(overspend.month);
      if (
        totals &&
        totals.budget > 0 &&
        inThisMonth &&
        data.get("refund") !== "on" &&
        amount > 0 &&
        totals.spent + amount > totals.budget
      ) {
        e.preventDefault();
        const name = categories.find((c) => c.id === categoryId)?.name ?? "This category";
        setAlert({ category: name, spent: totals.spent, budget: totals.budget, amount });
        return;
      }
    }
    confirmed.current = false;
    onSubmit(e);
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-5">
      {alert && (
        <OverspendAlert
          info={alert}
          onCancel={() => setAlert(null)}
          onConfirm={() => {
            setAlert(null);
            confirmed.current = true;
            formRef.current?.requestSubmit();
          }}
        />
      )}
      {transaction && <input type="hidden" name="id" value={transaction.id} />}
      <input type="hidden" name="back" value={back} />
      <input type="hidden" name="category_id" value={categoryId} />

      <div className="flex items-center justify-center gap-1 py-2">
        <span className="text-4xl font-semibold text-zinc-400">$</span>
        <input
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={!transaction}
          required
          placeholder="0.00"
          defaultValue={transaction ? Math.abs(transaction.amount).toFixed(2) : ""}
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
          <input
            id="merchant"
            name="merchant"
            defaultValue={transaction?.merchant ?? ""}
            placeholder="Optional"
            autoComplete="off"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="date">{transaction ? "Date" : "Date (first date, if it repeats)"}</label>
          <input
            id="date"
            name="date"
            type="date"
            required
            defaultValue={transaction?.date ?? defaultDate}
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="note">Note</label>
          <input id="note" name="note" defaultValue={transaction?.note ?? ""} placeholder="Optional" className="input" />
        </div>
        {!transaction && <RepeatFields initial={repeat} />}
        <label className="flex items-center gap-3 py-1">
          <input type="checkbox" name="refund" defaultChecked={isRefund} className="h-5 w-5 accent-[var(--accent)]" />
          <span>This is a refund / return</span>
        </label>
      </div>

      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}

      <SubmitButton pending={pending}>{transaction ? "Save changes" : "Add purchase"}</SubmitButton>
    </form>
  );
}
