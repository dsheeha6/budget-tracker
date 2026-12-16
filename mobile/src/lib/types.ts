// Row shapes for the Supabase tables (see supabase/migrations).
// Postgres `numeric` columns arrive as numbers via supabase-js.

export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";

export type Profile = {
  id: string;
  is_pro: boolean;
  monthly_budget: number | null;
  pay_amount: number | null; // take-home per paycheck
  pay_frequency: PayFrequency;
  retirement_per_paycheck: number;
  tax_per_paycheck: number;
  onboarded_at: string | null; // finished or skipped first-run setup
  tour_done_at: string | null; // finished or skipped Penny's Home tour
  tips_seen: string[]; // one-time tips dismissed, e.g. ["goals"]
  created_at: string;
};

/** A folder of categories, e.g. "Subscriptions". */
export type CategoryGroup = {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  sort_order: number;
  created_at: string;
};

export type Category = {
  id: string;
  user_id: string;
  group_id: string | null;
  parent_id: string | null; // set on a sub category, e.g. Coffee under Food
  name: string;
  icon: string;
  color: string;
  monthly_budget: number;
  archived: boolean;
  sort_order: number;
  /** "bills" = the hidden category bill payments are filed under. */
  kind: "budget" | "bills";
  /** The last need/want pick for it in "Can I afford this?". Null = never asked. */
  buy_kind: BuyKind | null;
  created_at: string;
};

/** How a purchase was described to Penny in "Can I afford this?" */
export type BuyKind = 'need' | 'want';

export type GoalKind = "saving" | "investing" | "debt" | "fund";

/** Money put toward a goal on a schedule. */
export type GoalAutosave = {
  id: string;
  user_id: string;
  goal_id: string;
  amount: number;
  every: number;
  unit: RepeatUnit;
  start_date: string;
  posted: number;
  next_date: string;
  paused: boolean;
  created_at: string;
};

/** Something to save up for, e.g. "Emergency fund". */
export type SavingsGoal = {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  color: string;
  target_amount: number;
  target_date: string | null; // YYYY-MM-DD
  kind: GoalKind;
  archived: boolean;
  sort_order: number;
  created_at: string;
};

/** Money put toward a goal (negative = taken back out). */
export type GoalContribution = {
  id: string;
  user_id: string;
  goal_id: string;
  amount: number;
  date: string;
  note: string | null;
  created_at: string;
};

export type Transaction = {
  id: string;
  user_id: string;
  category_id: string;
  amount: number;
  merchant: string | null;
  date: string;
  note: string | null;
  receipt_id: string | null;
  recurring_id: string | null; // posted automatically by a repeating purchase
  created_at: string;
};

export type RepeatUnit = "week" | "month" | "year";

/** A purchase that repeats, e.g. rent every month or Spotify every month. */
export type RecurringTransaction = {
  id: string;
  user_id: string;
  category_id: string; // the user's hidden Bills category
  amount: number;
  merchant: string | null; // the bill's name, e.g. "Spotify"
  icon: string;
  group_id: string | null; // folder, e.g. Subscriptions
  note: string | null;
  every: number;
  unit: RepeatUnit;
  start_date: string; // first date in the series
  posted: number; // dates posted so far
  next_date: string; // next date to post
  end_date: string | null;
  paused: boolean;
  created_at: string;
};
