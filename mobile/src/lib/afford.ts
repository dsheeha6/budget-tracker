import type { CategorySummary, MonthSummary } from './budget';
import { addMonths, daysInMonth, monthLabel } from './dates';
import { moneyShort } from './money';
import type { BuyKind } from './types';

// "Can I afford this?" Plain rules, no AI. Penny knows the budget, not the bank
// balance, so every answer is about what fits the budget.
//
// A need never gets a no: money set aside for it counts even when the rest of
// the month went over, and with no room she says what it does to the budget. A
// want has to fit the whole month.

export type Verdict = 'yes' | 'yes-if' | 'not-yet' | 'save';

/** Money Penny can move between categories, for this month only. */
export type BudgetMove = {
  to: string;
  toName: string;
  total: number;
  /** Where it comes from, and what each would have left. */
  parts: { id: string; name: string; amount: number; left: number }[];
};

export type AffordAnswer = {
  verdict: Verdict;
  title: string;
  /** Penny's handwritten line. */
  note: string;
  /** What's left after buying it. `left` below zero means over. */
  after: { label: string; left: number }[];
  /** Anything else worth knowing before deciding. */
  extra: string[];
  /** Offered for big things: a goal that gets there. `by` is the last day of a month. */
  goal: { perMonth: number; by: string } | null;
  /** Offered when other categories can cover the gap. */
  move: BudgetMove | null;
};

export type AffordInput = {
  price: number;
  kind: BuyKind;
  categoryId: string;
  month: string;
  /** Days left this month, counting today. */
  daysLeft: number;
  now: MonthSummary;
  next: MonthSummary;
  /** What active goals need this month, added up. */
  plannedSavings: number;
};

const round = (n: number) => Math.round(n * 100) / 100;

/** What the whole month has left once the bills still to come are paid. */
export function monthRoom(s: MonthSummary): number {
  return round(s.totalRemaining - s.bills.due.reduce((sum, d) => sum + Number(d.r.amount), 0));
}

/** `id` is the category that holds the budget. */
type Room = { id: string; name: string; ids: string[]; budget: number; left: number };

/**
 * What one category has left. A category with no budget of its own uses its
 * family's (Coffee inside Food). Null when there's no budget to check.
 */
function categoryRoom(s: MonthSummary, id: string): Room | null {
  const own = s.categories.find((c) => c.id === id);
  if (!own) return null;
  if (own.budget > 0) return { id, name: own.name, ids: [id], budget: own.budget, left: own.remaining };
  const mainId = own.parent_id ?? own.id;
  const family = s.categories.filter((c) => c.id === mainId || c.parent_id === mainId);
  const budget = round(family.reduce((sum, c) => sum + c.budget, 0));
  if (budget <= 0) return null;
  return {
    id: mainId,
    name: family.find((c) => c.id === mainId)?.name ?? own.name,
    ids: family.map((c) => c.id),
    budget,
    left: round(family.reduce((sum, c) => sum + c.remaining, 0)),
  };
}

/**
 * One or two categories that could cover `short`, or null. Penny never takes
 * more than half of what a category has left: emptying Groceries isn't a yes.
 * Categories last marked as a need are left alone: that money is spoken for.
 */
function donors(categories: CategorySummary[], skip: string[], short: number) {
  const spare = categories
    .filter((c) => c.budget > 0 && c.remaining > 0 && c.buy_kind !== 'need' && !skip.includes(c.id))
    // A refund can leave more than the budget itself, and only the budget can move.
    .map((c) => ({ id: c.id, name: c.name, left: c.remaining, can: Math.min(c.budget, Math.floor(c.remaining * 50) / 100) }))
    .sort((a, b) => b.can - a.can);
  const [first, second] = spare;
  const take = (c: (typeof spare)[number], amount: number) => ({
    id: c.id,
    name: c.name,
    amount,
    left: round(c.left - amount),
  });
  if (!first) return null;
  if (first.can >= short) return [take(first, short)];
  if (!second || round(first.can + second.can) < short) return null;
  return [take(first, first.can), take(second, round(short - first.can))];
}

/** Months to spread a goal over, after this one: what the category could cover, within a year. */
function goalPlanFor(price: number, month: string, perMonthRoom: number): { perMonth: number; by: string } {
  const months = perMonthRoom > 0 ? Math.min(12, Math.max(1, Math.ceil(price / perMonthRoom))) : 6;
  const last = addMonths(month, months);
  // The goal page counts this month too, so use the same math here.
  return { perMonth: round(price / (months + 1)), by: `${last}-${daysInMonth(last)}` };
}

const monthName = (month: string) => monthLabel(month).split(' ')[0];
/** Adds the year once the month's name alone could mean this one. */
const goalMonth = (by: string, now: string) => (by >= addMonths(now, 12) ? monthLabel(by) : monthName(by));

export function canAfford(input: AffordInput): AffordAnswer {
  const { price, kind, categoryId, month, daysLeft, now, next, plannedSavings } = input;
  const room = categoryRoom(now, categoryId);
  const name = room?.name ?? now.categories.find((c) => c.id === categoryId)?.name ?? 'This category';
  const whole = monthRoom(now);
  const fitsCategory = !room || price <= room.left;
  const fitsMonth = price <= whole;

  const nextName = monthName(addMonths(month, 1));
  const nextRoom = categoryRoom(next, categoryId);
  const nextWhole = monthRoom(next);
  const fitsNext = (!nextRoom || price <= nextRoom.left) && price <= nextWhole;
  const wait = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;

  // Only a price well past what the category gets is worth a savings goal.
  const usual = nextRoom?.budget ?? room?.budget ?? 0;
  const big = usual > 0 ? price >= usual * 2 : price > nextWhole;
  const goal = goalPlanFor(price, month, usual);
  const goalBy = goalMonth(goal.by.slice(0, 7), month);

  const extra: string[] = [];
  const answer = (verdict: Verdict, title: string, note: string, offer: Partial<Pick<AffordAnswer, 'goal' | 'move'>> = {}): AffordAnswer => ({
    verdict,
    title,
    note,
    after: [
      ...(room ? [{ label: name, left: round(room.left - price) }] : []),
      { label: 'Whole month, after bills', left: round(whole - price) },
    ],
    extra,
    goal: null,
    move: null,
    ...offer,
  });

  if (!room) extra.push(`${name} has no budget, so this only checks the whole month.`);

  const categoryLine = (left: number) =>
    left > 0
      ? `${name} has ${moneyShort(left)} left this month.`
      : left === 0
        ? `${name} is used up this month.`
        : `${name} is already ${moneyShort(-left)} over this month.`;
  const monthLine =
    whole > 0
      ? `${monthName(month)} only has ${moneyShort(whole)} left after bills.`
      : whole === 0
        ? `${monthName(month)} has nothing left after bills.`
        : `${monthName(month)} is already ${moneyShort(-whole)} over budget.`;

  // Only worth saying when this purchase is what tips it.
  const savingsNote = () => {
    if (!now.income || plannedSavings <= 0) return;
    const due = now.bills.due.reduce((sum, d) => sum + Number(d.r.amount), 0);
    const before = round(now.income.takeHome - now.totalSpent - due);
    const left = round(before - price);
    if (before >= plannedSavings && left < plannedSavings) {
      extra.push(
        `Your goals need ${moneyShort(plannedSavings)} this month, and this leaves ${moneyShort(Math.max(0, left))} of your pay.`,
      );
    }
  };

  // Food running over doesn't spend the haircut money.
  if (room && fitsCategory && !fitsMonth && kind === 'need') {
    extra.push(`Heads up: ${monthLine}`);
    savingsNote();
    return answer('yes', 'Yes, it fits', `that’s what your ${name} money is for.`);
  }

  if (fitsCategory && fitsMonth) {
    savingsNote();
    const left = round((room ? room.left : whole) - price);
    const where = room ? `in ${name}` : 'this month';
    return answer(
      'yes',
      'Yes, it fits',
      left > 0
        ? `go for it. you’d still have ${moneyShort(left)} left ${where}.`
        : `go for it. that’s the last of it ${where}, though.`,
    );
  }

  const has = room ? room.left : whole;
  const short = round(price - Math.max(0, has));

  // Moving money doesn't help a month that's already over, but it does keep a
  // need inside its own budget.
  if (room && (fitsMonth || kind === 'need')) {
    const from = donors(now.categories, room.ids, short);
    if (from) {
      extra.push(...from.map((d) => `${d.name} would have ${moneyShort(d.left)} left for the month.`));
      if (!fitsMonth) extra.push(`Heads up: ${monthLine}`);
      if (fitsNext) extra.push(`Or wait ${wait}: it fits ${nextName}’s budget.`);
      savingsNote();
      return answer(
        'yes-if',
        has > 0 ? `Yes, but it’s ${moneyShort(short)} short` : 'Yes, if you move some',
        `only if ${from.map((d) => `${moneyShort(d.amount)} comes out of ${d.name}`).join(' and ')}.`,
        { move: { to: room.id, toName: name, total: short, parts: from } },
      );
    }
  }

  if (room && !fitsCategory) extra.push(categoryLine(room.left));
  if (!fitsMonth) extra.push(monthLine);

  // No room, but they need it: what it does to the budget, and their call.
  if (kind === 'need') {
    if (fitsNext) extra.push(`If it can wait ${wait}, it fits ${nextName}’s budget.`);
    else if (big) extra.push(`If it can wait, ${moneyShort(goal.perMonth)} a month gets you there by ${goalBy}.`);
    return answer(
      'yes-if',
      has > 0 ? `It’s ${moneyShort(short)} short` : 'There’s no room left for it',
      `if you need it, get it. it puts ${room ? name : monthName(month)} ${moneyShort(round(price - has))} over.`,
      { goal: !fitsNext && big ? goal : null },
    );
  }

  if (fitsNext) return answer('not-yet', 'Not yet', `wait ${wait}. it fits ${nextName}’s budget.`);
  if (nextRoom && !big && price <= nextWhole) {
    const more = moneyShort(round(price - nextRoom.left));
    return answer('not-yet', 'Not yet', `wait ${wait}, and put ${more} more in ${name} for ${nextName}.`);
  }
  return answer(
    'save',
    'Save up for it',
    `${moneyShort(price)} is a goal. at ${moneyShort(goal.perMonth)} a month, you’d have it by ${goalBy}.`,
    { goal },
  );
}
