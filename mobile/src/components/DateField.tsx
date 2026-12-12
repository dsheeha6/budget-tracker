import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';

import { addMonths, dateLabel, dayLabel, daysInMonth, monthLabel, monthStart, today } from '@/lib/dates';
import { fonts, usePalette } from '@/lib/theme';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

type Props = {
  name: string;
  value: string; // "YYYY-MM-DD", or '' when empty
  onChange: (date: string) => void;
  /** What an empty date says, e.g. "Never". */
  empty?: string;
  onClear?: () => void;
  /** Add arrows that jump a whole year, for dates far off. */
  years?: boolean;
};

/** A date that opens into a month calendar when tapped. */
export function DateField({ name, value, onChange, empty = 'Pick a date', onClear, years = false }: Props) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState((value || today()).slice(0, 7));
  const label = value ? dateLabel(value) : empty;

  const blanks = new Date(`${monthStart(month)}T00:00:00Z`).getUTCDay();
  const cells: (string | null)[] = [
    ...Array.from({ length: blanks }, () => null),
    ...Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  function toggle() {
    Keyboard.dismiss();
    setMonth((value || today()).slice(0, 7));
    setOpen(!open);
  }

  const arrow = (label: string, delta: number, mark: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => setMonth(addMonths(month, delta))}
      style={styles.arrow}>
      <Text style={[styles.arrowMark, { color: p.inkSoft }]}>{mark}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.box, { borderColor: p.ink, backgroundColor: p.card }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${label}`}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={styles.face}>
        <Text style={[styles.value, { color: p.ink }]}>{label}</Text>
        <Text style={[styles.change, { color: p.blue }]}>{open ? 'Close' : 'Change'}</Text>
      </Pressable>
      {open && (
        <View style={[styles.calendar, { borderColor: p.line }]}>
          <View style={styles.switcher}>
            {years && arrow('Previous year', -12, '«')}
            {arrow('Previous month', -1, '‹')}
            <Text style={[styles.month, { color: p.ink }]}>{monthLabel(month)}</Text>
            {arrow('Next month', 1, '›')}
            {years && arrow('Next year', 12, '»')}
          </View>
          <View style={styles.week}>
            {WEEKDAYS.map((d, i) => (
              <Text key={i} style={[styles.weekday, { color: p.inkSoft }]}>
                {d}
              </Text>
            ))}
          </View>
          {weeks.map((week, i) => (
            <View key={i} style={styles.week}>
              {week.map((date, j) => {
                if (!date) return <View key={j} style={styles.cell} />;
                const picked = date === value;
                return (
                  <Pressable
                    key={j}
                    accessibilityRole="button"
                    accessibilityLabel={dayLabel(date)}
                    accessibilityState={{ selected: picked }}
                    onPress={() => {
                      onChange(date);
                      setOpen(false);
                    }}
                    style={styles.cell}>
                    <View
                      style={[
                        styles.day,
                        { borderColor: date === today() ? p.ink : 'transparent' },
                        picked && { backgroundColor: p.blue, borderColor: p.ink },
                      ]}>
                      <Text maxFontSizeMultiplier={1.3} style={[styles.number, { color: picked ? p.onAccent : p.ink }]}>
                        {Number(date.slice(8))}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
          {onClear && value !== '' && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClear();
                setOpen(false);
              }}
              style={styles.clear}>
              <Text style={[styles.change, { color: p.blue }]}>{empty}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderRadius: 14 },
  face: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
  value: { fontFamily: fonts.body, fontSize: 16 },
  change: { fontFamily: fonts.bodyBold, fontSize: 14 },
  calendar: { borderTopWidth: 1, paddingHorizontal: 8, paddingBottom: 8 },
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowMark: { fontFamily: fonts.body, fontSize: 28, lineHeight: 34 },
  month: { fontFamily: fonts.bodyBold, fontSize: 16 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.bodyMedium, fontSize: 12, paddingVertical: 4 },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  clear: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: fonts.bodyMedium, fontSize: 15 },
});
