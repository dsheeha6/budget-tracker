import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import RecurringForm from "@/components/RecurringForm";
import SubmitButton from "@/components/SubmitButton";
import { requireUser } from "@/lib/supabase/server";
import type { Category, CategoryGroup, RecurringTransaction } from "@/lib/types";
import { deleteRecurring, setRecurringPaused } from "../actions";

export default async function EditRecurringPage({ params }: PageProps<"/recurring/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [rRes, catRes, groupRes] = await Promise.all([
    supabase.from("recurring_transactions").select("*").eq("id", id).maybeSingle(),
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
  ]);
  if (!rRes.data) notFound();
  const r = rRes.data as RecurringTransaction;
  const categories = ((catRes.data ?? []) as Category[]).filter((c) => !c.archived || c.id === r.category_id);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Repeating purchase" back="/recurring" />
      {r.paused && (
        <p className="card py-3 text-sm text-ink-soft">⏸ Paused. Nothing posts until you resume it.</p>
      )}
      <RecurringForm recurring={r} categories={categories} groups={(groupRes.data ?? []) as CategoryGroup[]} />
      <form action={setRecurringPaused}>
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="paused" value={r.paused ? "false" : "true"} />
        <SubmitButton className="btn-secondary w-full">{r.paused ? "Resume" : "Pause"}</SubmitButton>
      </form>
      <form action={deleteRecurring}>
        <input type="hidden" name="id" value={r.id} />
        <SubmitButton
          className="btn-danger w-full"
          pendingText="Stopping…"
          confirmMessage="Stop repeating? Purchases already added stay in your spending."
        >
          Stop repeating
        </SubmitButton>
      </form>
    </div>
  );
}
