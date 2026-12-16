import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Bob } from '@/components/Bob';
import { InkBox, InkButton, Paper } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { fonts, usePalette } from '@/lib/theme';

// The pieces every add/edit screen is made of.

/** Closes a form, or goes to Spending if it was opened straight from a link. */
export function useClose() {
  const router = useRouter();
  return useCallback(() => (router.canGoBack() ? router.back() : router.replace('/spending')), [router]);
}

/**
 * Loads what a form needs, and again whenever you come back to it (say, from
 * adding a folder). Wrap `fetch` in useCallback.
 */
export function useLoad<T>(fetch: () => Promise<T>) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const id = ++latest.current;
    setFailed(false);
    try {
      const next = await fetch();
      if (id === latest.current) setData(next);
    } catch {
      if (id === latest.current) setFailed(true);
    }
  }, [fetch]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, failed: failed && data === undefined, reload };
}

type ScreenProps = { title: string; children: ReactNode; /** Sits at the right of the title. */ action?: ReactNode };

/** Paper, a back arrow and a title. */
export function FormScreen({ title, children, action }: ScreenProps) {
  const p = usePalette();
  const close = useClose();
  return (
    <Paper>
      <SafeAreaView style={styles.fill}>
        <View style={styles.header}>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} style={styles.back}>
            <Text style={[styles.backMark, { color: p.inkSoft }]}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: p.ink }]}>
            {title}
          </Text>
          {action && <View style={styles.action}>{action}</View>}
        </View>
        {children}
      </SafeAreaView>
    </Paper>
  );
}

type BodyProps = {
  children: ReactNode;
  saveLabel: string;
  onSave: () => void;
  saving: boolean;
  disabled?: boolean;
  error: string | null;
};

/** Scrolling fields with the save button pinned under them, above the keyboard. */
export function FormBody({ children, saveLabel, onSave, saving, disabled = false, error }: BodyProps) {
  const p = usePalette();
  return (
    <KeyboardAvoidingView style={styles.fill} behavior="padding">
      <ScrollView style={styles.fill} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View style={[styles.footer, { borderColor: p.line, backgroundColor: p.paper }]}>
        {error && (
          <Text accessibilityLiveRegion="polite" style={[styles.error, { color: p.red }]}>
            {error}
          </Text>
        )}
        <InkButton label={saveLabel} busy={saving} disabled={disabled} onPress={onSave} />
      </View>
    </KeyboardAvoidingView>
  );
}

/** Shown in place of the form when there's nothing to fill in. */
export function FormMessage({ text, label, onPress }: { text: string; label: string; onPress: () => void }) {
  const p = usePalette();
  return (
    <View style={styles.page}>
      <InkBox style={styles.card}>
        <Text style={[styles.body, { color: p.ink }]}>{text}</Text>
        <InkButton label={label} kind="secondary" onPress={onPress} />
      </InkBox>
    </View>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return <FormMessage text="Penny couldn’t load this. Check your connection." label="Try again" onPress={onRetry} />;
}

/** Penny while a form loads. With `after`, only once it has taken that many ms, so a quick load doesn't flash her. */
export function FormLoading({ after = 0 }: { after?: number }) {
  const [show, setShow] = useState(after === 0);
  useEffect(() => {
    if (show) return;
    const timer = setTimeout(() => setShow(true), after);
    return () => clearTimeout(timer);
  }, [show, after]);

  if (!show) return null;
  return (
    <View style={styles.center}>
      <Bob>
        <Penny size={110} />
      </Bob>
    </View>
  );
}

// Keeps digits and one decimal point with up to two places. Some phones show a
// comma on the number pad instead of a point, so a lone comma counts as one.
export function cleanAmount(text: string): string {
  const plain = text.includes('.') ? text.replace(/,/g, '') : text.replace(',', '.');
  const [whole, ...rest] = plain.replace(/[^\d.]/g, '').split('.');
  return rest.length > 0 ? `${whole}.${rest.join('').slice(0, 2)}` : whole;
}

type AmountProps = {
  value: string;
  onChange: (amount: string) => void;
  label?: string;
  hint?: string;
  autoFocus?: boolean;
};

/** A dollar amount, big, on its own inked card. */
export function AmountCard({ value, onChange, label, hint, autoFocus }: AmountProps) {
  const p = usePalette();
  return (
    <InkBox radius={24} style={styles.amountCard}>
      {label && <Text style={[styles.amountLabel, { color: p.inkSoft }]}>{label}</Text>}
      <View style={styles.amountRow}>
        <Text style={[styles.dollar, { color: p.inkSoft }]}>$</Text>
        <TextInput
          style={[styles.amount, { color: p.ink }]}
          value={value}
          onChangeText={(text) => onChange(cleanAmount(text))}
          placeholder="0.00"
          placeholderTextColor={p.inkFaint}
          accessibilityLabel={label ?? 'Amount'}
          autoFocus={autoFocus}
          keyboardType="decimal-pad"
          maxFontSizeMultiplier={1.2}
          maxLength={10}
        />
      </View>
      {hint && <Text style={[styles.hint, { color: p.inkSoft, textAlign: 'center' }]}>{hint}</Text>}
    </InkBox>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const p = usePalette();
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: p.inkSoft }]}>{label}</Text>
      {children}
      {hint && <Text style={[styles.hint, { color: p.inkSoft }]}>{hint}</Text>}
    </View>
  );
}

export function Input({ style, ...props }: TextInputProps) {
  const p = usePalette();
  return (
    <TextInput
      placeholderTextColor={p.inkFaint}
      returnKeyType="done"
      {...props}
      style={[styles.input, { color: p.ink, backgroundColor: p.card, borderColor: p.ink }, style]}
    />
  );
}

type IconNameProps = {
  icon: string;
  onIcon: (icon: string) => void;
  name: string;
  onName: (name: string) => void;
  placeholder: string;
  autoFocus?: boolean;
};

/** An emoji and a name, side by side. */
export function IconNameFields({ icon, onIcon, name, onName, placeholder, autoFocus }: IconNameProps) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 72 }}>
        <Field label="Icon">
          {/* Selecting it all means the next emoji replaces this one. */}
          <Input
            value={icon}
            onChangeText={onIcon}
            selectTextOnFocus
            maxLength={16}
            accessibilityLabel="Icon, one emoji"
            style={{ textAlign: 'center', fontSize: 22, paddingHorizontal: 4 }}
          />
        </Field>
      </View>
      <View style={{ flex: 1 }}>
        <Field label="Name">
          <Input
            value={name}
            onChangeText={onName}
            placeholder={placeholder}
            maxLength={50}
            autoCapitalize="words"
            autoFocus={autoFocus}
            accessibilityLabel="Name"
          />
        </Field>
      </View>
    </View>
  );
}

/** An on/off switch in Penny's colors. */
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) {
  const p = usePalette();
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      accessibilityLabel={label}
      trackColor={{ true: p.blue, false: p.line }}
      thumbColor={p.isDark ? p.ink : p.card}
      ios_backgroundColor={p.line}
    />
  );
}

type SelectProps = {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  /** Shown while nothing is picked. */
  placeholder?: string;
};

/** A menu that opens in place. */
export function SelectField({ label, value, options, onChange, placeholder = '' }: SelectProps) {
  const p = usePalette();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? placeholder;
  return (
    <Field label={label}>
      <View style={[styles.select, { borderColor: p.ink, backgroundColor: p.card }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${current}`}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            Keyboard.dismiss();
            setOpen(!open);
          }}
          style={styles.option}>
          <Text numberOfLines={1} style={[styles.value, { color: p.ink }]}>
            {current}
          </Text>
          <Text style={[styles.change, { color: p.blue }]}>{open ? 'Close' : 'Change'}</Text>
        </Pressable>
        {open &&
          options.map((o) => (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: o.value === value }}
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
              style={({ pressed }) => [
                styles.option,
                { borderTopWidth: 1, borderColor: p.line },
                pressed && { opacity: 0.6 },
              ]}>
              <Text
                numberOfLines={1}
                style={[styles.value, { color: p.ink }, o.value === value && { fontFamily: fonts.bodyBold }]}>
                {o.label}
              </Text>
              {o.value === value && <Text style={[styles.change, { color: p.blue }]}>✓</Text>}
            </Pressable>
          ))}
      </View>
    </Field>
  );
}

const column = { width: '100%', maxWidth: 480, alignSelf: 'center' } as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { ...column, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingTop: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backMark: { fontFamily: fonts.body, fontSize: 34, lineHeight: 40 },
  title: { fontFamily: fonts.hand, fontSize: 26, flexShrink: 1 },
  action: { marginLeft: 'auto', paddingHorizontal: 12 },
  page: { ...column, padding: 16, gap: 18 },
  center: { flex: 1, alignItems: 'center', paddingTop: 100 },
  card: { padding: 16, gap: 14 },
  footer: { ...column, borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 8 },
  error: { fontFamily: fonts.bodyBold, fontSize: 14 },
  body: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21 },
  amountCard: { paddingVertical: 10, paddingHorizontal: 16 },
  amountLabel: { fontFamily: fonts.hand, fontSize: 16, textAlign: 'center', paddingTop: 4 },
  amountRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dollar: { fontFamily: fonts.bodyMedium, fontSize: 34 },
  amount: { fontFamily: fonts.bodyBold, fontSize: 46, minWidth: 150, textAlign: 'center', letterSpacing: -1 },
  field: { gap: 5 },
  fieldLabel: { fontFamily: fonts.bodyBold, fontSize: 14 },
  hint: { fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 18 },
  input: { borderWidth: 2, borderRadius: 14, paddingHorizontal: 14, minHeight: 48, fontFamily: fonts.body, fontSize: 16 },
  select: { borderWidth: 2, borderRadius: 14 },
  option: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 14 },
  value: { fontFamily: fonts.body, fontSize: 16, flexShrink: 1 },
  change: { fontFamily: fonts.bodyBold, fontSize: 14 },
});
