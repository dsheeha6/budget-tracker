import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import Penny from "@/components/Penny";
import ReceiptScanner from "@/components/ReceiptScanner";
import { today } from "@/lib/dates";
import { requireUser } from "@/lib/supabase/server";
import type { Category, CategoryGroup } from "@/lib/types";

export default async function ScanPage() {
  const { supabase } = await requireUser();
  const [{ data: profile }, { data }, { data: groups }] = await Promise.all([
    supabase.from("profiles").select("is_pro").single(),
    supabase.from("categories").select("*").eq("archived", false).eq("kind", "budget").order("sort_order").order("name"),
    supabase.from("category_groups").select("*").order("sort_order").order("name"),
  ]);
  const categories = (data ?? []) as Category[];

  if (!profile?.is_pro) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <PageHeader title="Scan receipt" back="/" />
        <div className="card space-y-2 text-center">
          <Penny size={96} className="mx-auto" />
          <h2 className="text-xl">A Pro feature</h2>
          <p className="text-sm text-ink-soft">
            Receipt scanning reads the store, items, and total from a photo. It&apos;s part of Pro.
          </p>
        </div>
      </div>
    );
  }
  if (categories.length === 0) redirect("/categories/new");

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Scan receipt" back="/" />
      <ReceiptScanner categories={categories} groups={(groups ?? []) as CategoryGroup[]} today={today()} />
    </div>
  );
}
