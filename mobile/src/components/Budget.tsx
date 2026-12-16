import { Text } from 'react-native';

import { InkBar } from '@/components/ink';
import type { Status } from '@/lib/budget';
import { money } from '@/lib/money';
import { fonts, usePalette, type Palette } from '@/lib/theme';

/** True when a finished month's category stayed within its budget. */
export function stayedInBudget(status: Status, past: boolean) {
  return past && (status === 'green' || status === 'yellow');
}

// Blue while you're in budget (close or not), red once you're over.
// A finished month you stayed under turns British racing green.
function barColor(p: Palette, status: Status, past: boolean) {
  if (stayedInBudget(status, past)) return p.green;
  return status === 'none' ? p.inkSoft : status === 'red' ? p.red : p.blue;
}

type BarProps = { spent: number; budget: number; status: Status; past: boolean; height?: number };

export function BudgetBar({ spent, budget, status, past, height }: BarProps) {
  const p = usePalette();
  const pct = budget > 0 ? Math.min(100, Math.max(0, (spent / budget) * 100)) : spent > 0 ? 100 : 0;
  return <InkBar pct={pct} color={barColor(p, status, past)} height={height} />;
}

function statusLine(status: Status, remaining: number, past: boolean, untouched: boolean): string {
  if (stayedInBudget(status, past)) {
    return `${untouched ? 'Untouched' : 'Stayed in budget'}${remaining > 0 ? ` · ${money(remaining)} to spare` : ''}`;
  }
  if (status === 'none') return 'No budget set';
  if (status === 'red') return `Over by ${money(-remaining)}`;
  if (remaining === 0) return 'Budget used up';
  if (status === 'yellow') return `Getting close · ${money(remaining)} left`;
  return `${money(remaining)} left`;
}

type StatusProps = { status: Status; remaining: number; past: boolean; untouched?: boolean };

export function StatusText({ status, remaining, past, untouched = false }: StatusProps) {
  const p = usePalette();
  const color = status === 'yellow' && !past ? p.inkSoft : barColor(p, status, past);
  return (
    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color, flexShrink: 1 }}>
      {statusLine(status, remaining, past, untouched)}
    </Text>
  );
}
