// First-run setup: the starter categories people pick from, and Penny's
// suggested starting budget for each as a share of monthly take-home pay.

export type Starter = { name: string; icon: string; color: string; share: number; picked: boolean };

// The first six come pre-picked: the categories most people spend on.
export const STARTERS: Starter[] = [
  { name: "Groceries", icon: "🛒", color: "#10b981", share: 0.11, picked: true },
  { name: "Eating out", icon: "🍔", color: "#f97316", share: 0.06, picked: true },
  { name: "Gas", icon: "⛽", color: "#3b82f6", share: 0.04, picked: true },
  { name: "Fun", icon: "🎉", color: "#a855f7", share: 0.05, picked: true },
  { name: "Shopping", icon: "🛍️", color: "#ec4899", share: 0.04, picked: true },
  { name: "Gym", icon: "🏋️", color: "#ef4444", share: 0.012, picked: true },
  { name: "Coffee", icon: "☕", color: "#eab308", share: 0.015, picked: false },
  { name: "Car", icon: "🚗", color: "#6366f1", share: 0.04, picked: false },
  { name: "Health", icon: "💊", color: "#10b981", share: 0.02, picked: false },
  { name: "Gifts", icon: "🎁", color: "#ec4899", share: 0.02, picked: false },
  { name: "Travel", icon: "✈️", color: "#3b82f6", share: 0.04, picked: false },
  { name: "Pets", icon: "🐶", color: "#f97316", share: 0.02, picked: false },
];

/** Used when someone skips the paycheck step: a typical take-home month. */
export const FALLBACK_MONTHLY = 4000;

/** Penny's starting budget: a share of monthly take-home, rounded to $5. */
export function suggestBudget(share: number, monthlyTakeHome: number | null): number {
  const base = monthlyTakeHome && monthlyTakeHome > 0 ? monthlyTakeHome : FALLBACK_MONTHLY;
  return Math.max(10, Math.round((share * base) / 5) * 5);
}

/** Tips Penny shows once, the first time someone opens that tab. */
export type TipId = "budgets" | "goals" | "settings";
