import { Redirect, Tabs } from 'expo-router';
import { useEffect } from 'react';

import { TabBar } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';
import { loadFirstRun, useFirstRun } from '@/lib/firstRun';

export default function TabsLayout() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const firstRun = useFirstRun();

  useEffect(() => {
    if (userId) void loadFirstRun(userId);
  }, [userId]);

  if (!session) return <Redirect href="/welcome" />;
  // A brand-new account goes through Penny's setup first.
  if (firstRun?.userId === userId && firstRun?.onboarded === false) return <Redirect href="/setup" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="spending" />
      <Tabs.Screen name="budgets" />
      <Tabs.Screen name="goals" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
