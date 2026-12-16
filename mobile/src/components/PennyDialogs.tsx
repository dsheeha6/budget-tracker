import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BudgetBar } from '@/components/Budget';
import { InkBox, InkButton } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { money, moneyShort } from '@/lib/money';
import { fonts, usePalette } from '@/lib/theme';

// A sheet at the bottom of the screen. Tapping outside or Android's back closes it.
function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.screen, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.backdrop} />
        <View accessibilityViewIsModal style={styles.sheet}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

type ConfirmProps = { message: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void };

/** Penny's "are you sure?" */
export function ConfirmDialog({ message, confirmLabel, onConfirm, onCancel }: ConfirmProps) {
  const p = usePalette();
  return (
    <Sheet onClose={onCancel}>
      <InkBox style={styles.card}>
        <View style={styles.row}>
          <Penny size={56} mood="worried" />
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={[styles.confirmTitle, { color: p.ink }]}>
              You sure?
            </Text>
            <Text style={[styles.body, { color: p.inkSoft }]}>{message}</Text>
          </View>
        </View>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <InkButton label="Keep it" kind="secondary" onPress={onCancel} />
          </View>
          <View style={{ flex: 1 }}>
            <InkButton label={confirmLabel} kind="danger" onPress={onConfirm} />
          </View>
        </View>
      </InkBox>
    </Sheet>
  );
}

export type Overspend = { category: string; spent: number; budget: number; amount: number };

type OverspendProps = {
  info: Overspend;
  onCancel: () => void;
  /** Opens "Can I afford this?" with this purchase filled in. */
  onAfford?: () => void;
  onConfirm: () => void;
};

/**
 * Penny checks in before a purchase lands in a category that's already over,
 * or would tip it over. She never blocks: "Add it anyway" goes ahead.
 */
export function OverspendAlert({ info, onCancel, onAfford, onConfirm }: OverspendProps) {
  const p = usePalette();
  const alreadyOver = info.spent > info.budget;
  return (
    <Sheet onClose={onCancel}>
      <View style={styles.peek}>
        <Penny size={116} mood="worried" />
      </View>
      <InkBox radius={26} style={[styles.card, { paddingTop: 58 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
          {alreadyOver ? `Whoa, ${info.category} is already over` : `This tips ${info.category} over`}
        </Text>
        <Text style={[styles.note, { color: p.red }]}>
          {alreadyOver
            ? '“hey… I thought we were gonna stay within budget here?”'
            : '“hmm, are we sure about this one? we were so close!”'}
        </Text>
        <InkBox fill={p.redTint} radius={14} strokeWidth={2} shadow={0} style={styles.numbers}>
          <View style={[styles.row, { justifyContent: 'space-between' }]}>
            <Text numberOfLines={1} style={[styles.body, { color: p.inkSoft, flexShrink: 1 }]}>
              {info.category} this month
            </Text>
            <Text style={[styles.body, { fontFamily: fonts.bodyBold, color: p.ink }]}>
              {money(info.spent)} / {moneyShort(info.budget)}
            </Text>
          </View>
          <BudgetBar spent={info.spent} budget={info.budget} status={alreadyOver ? 'red' : 'yellow'} past={false} />
          <Text style={[styles.body, { fontFamily: fonts.bodyBold, color: p.red }]}>
            This {money(info.amount)} would put you {money(info.spent + info.amount - info.budget)} over.
          </Text>
        </InkBox>
        <InkButton label="Never mind" onPress={onCancel} />
        {onAfford && <InkButton label="Can I afford this?" kind="secondary" onPress={onAfford} />}
        <Pressable accessibilityRole="button" onPress={onConfirm} style={styles.anyway}>
          <Text style={[styles.anywayLabel, { color: p.inkSoft }]}>Add it anyway</Text>
        </Pressable>
      </InkBox>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 16 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(27,25,22,0.58)' } as object,
  sheet: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  card: { padding: 18, gap: 14 },
  row: { flexDirection: 'row', gap: 12 },
  peek: { alignItems: 'center', marginBottom: -56, zIndex: 1 },
  confirmTitle: { fontFamily: fonts.hand, fontSize: 18 },
  title: { fontFamily: fonts.hand, fontSize: 24, lineHeight: 30 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 29 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
  numbers: { padding: 13, gap: 8 },
  anyway: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  anywayLabel: { fontFamily: fonts.bodyBold, fontSize: 16 },
});
