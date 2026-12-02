import PageHeader from "@/components/PageHeader";
import RecurringForm from "@/components/RecurringForm";
import { today } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";
import type { CategoryGroup } from "@/lib/types";

export default async function NewBillPage() {
  const { supabase } = await requireUser();
  const { data: groups } = await supabase.from("category_groups").select("*").order("sort_order").order("name");
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Add bill" back="/categories" />
      <RecurringForm defaultDate={today()} groups={(groups ?? []) as CategoryGroup[]} />
    </div>
  );
}
