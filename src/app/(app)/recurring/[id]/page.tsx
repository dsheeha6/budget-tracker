import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import RecurringForm from "@/components/RecurringForm";
import SubmitButton from "@/components/SubmitButton";
import { today } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";
import type { CategoryGroup, RecurringTransaction } from "@/lib/types";
import { deleteRecurring, setRecurringPaused } from "../actions";

export default async function EditBillPage({ params }: PageProps<"/recurring/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [{ data }, { data: groups }] = await Promise.all([
    supabase.from("recurring_transactions").select("*").eq("id", id).maybeSingle(),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
  ]);
  if (!data) notFound();
  const r = data as RecurringTransaction;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Edit bill" back="/categories" />
      {r.paused && <p className="card py-3 text-sm text-ink-soft">⏸ Paused. Nothing is added until you resume it.</p>}
      <RecurringForm recurring={r} defaultDate={today()} groups={(groups ?? []) as CategoryGroup[]} />
      <form action={setRecurringPaused}>
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="paused" value={r.paused ? "false" : "true"} />
        <SubmitButton className="btn-secondary w-full">{r.paused ? "Resume" : "Pause"}</SubmitButton>
      </form>
      <form action={deleteRecurring}>
        <input type="hidden" name="id" value={r.id} />
        <SubmitButton
          className="btn-danger w-full"
          pendingText="Deleting…"
          confirmMessage="Delete this bill? Payments already added stay in your spending."
        >
          Delete bill
        </SubmitButton>
      </form>
    </div>
  );
}
