import { redirect } from "next/navigation";

// Bills now live on the Budgets page.
export default function RecurringPage() {
  redirect("/categories#bills");
}
