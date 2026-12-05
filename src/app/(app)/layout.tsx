import { redirect } from "next/navigation";
import BottomNav from "@/components/BottomNav";
import { requireUser } from "@/lib/supabase/server";

// Layout for every signed-in screen: content column + tab bar on phones,
// wider content + sidebar on desktop. A brand-new account goes through
// Penny's setup at /welcome first.
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { supabase } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("onboarded_at").single();
  if (profile && !profile.onboarded_at) redirect("/welcome");

  return (
    <>
      <main className="w-full px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28 lg:pt-8 lg:pr-8 lg:pb-8 lg:pl-64">
        <div className="mx-auto w-full max-w-md lg:max-w-6xl">{children}</div>
      </main>
      <BottomNav />
    </>
  );
}
