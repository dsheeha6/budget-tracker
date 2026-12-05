"use client";

import Link from "next/link";
import { useState } from "react";
import { moneyShort } from "@/lib/money";
import StackedIcon, { subCountLabel } from "@/components/StackedIcon";
import type { Category } from "@/lib/types";

const budgetText = (amount: number) => (amount > 0 ? moneyShort(amount) : "No budget");

// One main category on the Budgets list. With sub categories it starts closed,
// showing the combined budget (Food + Coffee = $210); the arrow opens it to
// show each one's own budget.
export default function CategoryRows({ category: c, subs }: { category: Category; subs: Category[] }) {
  const [open, setOpen] = useState(false);
  const own = Number(c.monthly_budget);
  const total = own + subs.reduce((sum, s) => sum + Number(s.monthly_budget), 0);

  return (
    <>
      <li className="flex items-center">
        <Link href={`/categories/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 active:opacity-70">
          <StackedIcon icon={c.icon} color={c.color} behind={subs} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-hand font-bold">{c.name}</span>
            {subs.length > 0 && (
              <span className="block truncate text-xs text-ink-soft">{subCountLabel(subs.length)}</span>
            )}
          </span>
          <span className="shrink-0 text-zinc-500">{budgetText(subs.length > 0 && !open ? total : own)}</span>
          {subs.length === 0 && <span className="flex w-11 shrink-0 justify-center text-zinc-400">›</span>}
        </Link>
        {subs.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? `Hide ${c.name}'s sub categories` : `Show ${c.name}'s sub categories`}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-zinc-400 active:opacity-60"
          >
            {/* Same › as every other row; turns to point down when open. */}
            <span aria-hidden className={`inline-block transition-transform ${open ? "rotate-90" : ""}`}>
              ›
            </span>
          </button>
        )}
      </li>
      {open &&
        subs.map((s) => (
          <li key={s.id}>
            <Link href={`/categories/${s.id}`} className="flex items-center gap-3 bg-ink/5 py-3 pl-4 active:opacity-70">
              <Icon category={s} />
              <span className="min-w-0 flex-1 truncate font-hand font-semibold">{s.name}</span>
              <span className="shrink-0 text-zinc-500">{budgetText(Number(s.monthly_budget))}</span>
              <span className="flex w-11 shrink-0 justify-center text-zinc-400">›</span>
            </Link>
          </li>
        ))}
    </>
  );
}

function Icon({ category: c }: { category: Category }) {
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg"
      style={{ backgroundColor: `${c.color}26` }}
    >
      {c.icon}
    </span>
  );
}
