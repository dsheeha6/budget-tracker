import { useEffect, useState, type RefObject } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { InkBar, InkBox, InkButton } from '@/components/ink';
import { Penny, type PennyMood } from '@/components/Penny';
import { finishTour } from '@/lib/firstRun';
import type { ScrollRef, ViewRef } from '@/lib/refs';
import { fonts, usePalette } from '@/lib/theme';

type Target = 'month' | 'categories' | 'add';
export type TourRefs = { scroll: RefObject<ScrollRef> } & Record<Target, RefObject<ViewRef>>;

// Dims Home, lights up one real part of it at a time and explains it.
const STOPS: { target: Target; title: string; body: string; mood: PennyMood; demo?: boolean }[] = [
  {
    target: 'month',
    title: 'Your month at a glance',
    body: 'What you’ve spent and what’s left. I update it every time you log something. I see everything.',
    mood: 'teaching',
  },
  {
    target: 'categories',
    title: 'Your categories',
    body: 'Each bar fills up as you spend. Blue means you’re doing great. Red means we need to talk.',
    mood: 'teaching',
  },
  {
    target: 'categories',
    title: 'And if you go over…',
    body: '…I show up looking like this. Every. Single. Time. You can mute me in Settings, but I’ll know.',
    mood: 'angry',
    demo: true,
  },
  {
    target: 'add',
    title: 'Log a purchase',
    body: 'Tap + Purchase whenever you buy something. That’s the whole job. Class dismissed!',
    mood: 'teaching',
  },
];

type Box = { x: number; y: number; w: number; h: number };
const PAD = 8;

const measure = (ref: RefObject<ViewRef>) =>
  new Promise<Box | null>((resolve) => {
    if (!ref.current) return resolve(null);
    ref.current.measureInWindow((x, y, w, h) => resolve(w > 0 ? { x, y, w, h } : null));
  });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function HomeTour({ refs }: { refs: TourRefs }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [i, setI] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [open, setOpen] = useState(false);
  const { target } = STOPS[i];
  const { scroll } = refs;
  const part = refs[target];

  // Bring this stop into view, then light it up. The tour blocks touches, so
  // Home is still at the top when the second stop works out how far to scroll.
  useEffect(() => {
    let gone = false;
    (async () => {
      if (target === 'month') {
        await wait(600); // let Home finish sliding in
        scroll.current?.scrollTo({ y: 0, animated: false });
        await wait(60);
      } else if (target === 'categories') {
        const from = await measure(part);
        if (gone) return;
        if (from) scroll.current?.scrollTo({ y: Math.max(0, from.y - height * 0.12), animated: false });
        await wait(80); // a jump, not a glide, so it has stopped by now
      }
      const at = await measure(part);
      if (gone) return;
      // A long list only needs its first screenful lit.
      setBox(at && { ...at, h: Math.min(at.h, height * 0.36) });
      setOpen(true);
    })();
    return () => {
      gone = true;
    };
  }, [target, part, scroll, height]);

  const stop = STOPS[i];
  const last = i === STOPS.length - 1;
  // Penny sits at whichever end of the screen the lit part isn't.
  const atBottom = !box || box.y + box.h / 2 < height / 2;
  const hole = box && { x: box.x - PAD, y: box.y - PAD, w: box.w + PAD * 2, h: box.h + PAD * 2 };

  return (
    <Modal
      visible={open}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={finishTour}>
      <View style={StyleSheet.absoluteFill}>
        <Svg width={width} height={height}>
          <Path
            d={`M0 0H${width}V${height}H0Z${hole ? roundedRect(hole) : ''}`}
            fill="rgba(27,25,22,0.58)"
            fillRule="evenodd"
          />
          {hole && (
            <Rect x={hole.x} y={hole.y} width={hole.w} height={hole.h} rx={22} stroke={p.yellow} strokeWidth={3} fill="none" />
          )}
        </Svg>
      </View>
      <View
        accessibilityViewIsModal
        style={[styles.popup, atBottom ? { bottom: insets.bottom + 16 } : { top: insets.top + 16 }]}>
        <InkBox style={styles.card}>
          <View style={styles.row}>
            <Penny size={60} mood={stop.mood} cap />
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
                {stop.title}
              </Text>
              <Text style={[styles.says, { color: p.ink }]}>{stop.body}</Text>
            </View>
          </View>
          {stop.demo && (
            <View style={[styles.demo, { borderColor: p.inkFaint }]}>
              <View style={styles.demoRow}>
                <Text style={[styles.demoName, { color: p.ink }]}>🍔 Eating out</Text>
                <Text style={[styles.soft, { color: p.inkSoft }]}>
                  <Text style={{ fontFamily: fonts.bodyBold, color: p.ink }}>$276.10</Text> / $250
                </Text>
              </View>
              <InkBar pct={100} color={p.red} />
              <Text style={[styles.strong, { color: p.red }]}>Over by $26.10</Text>
            </View>
          )}
          <View style={[styles.row, { alignItems: 'center' }]}>
            <Text style={[styles.strong, { flex: 1, color: p.inkSoft }]}>
              {i + 1} of {STOPS.length}
            </Text>
            {!last && (
              <Pressable accessibilityRole="button" onPress={finishTour} style={styles.skip}>
                <Text style={[styles.strong, { color: p.inkSoft }]}>Skip tour</Text>
              </Pressable>
            )}
            <InkButton label={last ? 'Got it!' : 'Next'} onPress={() => (last ? finishTour() : setI(i + 1))} />
          </View>
        </InkBox>
      </View>
    </Modal>
  );
}

function roundedRect({ x, y, w, h }: Box) {
  const r = Math.min(22, w / 2, h / 2);
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return `M${x + r} ${y}h${w - 2 * r}${arc(r, r)}v${h - 2 * r}${arc(-r, r)}h${2 * r - w}${arc(-r, -r)}v${2 * r - h}${arc(r, -r)}Z`;
}

const styles = StyleSheet.create({
  popup: { position: 'absolute', left: 16, right: 16, maxWidth: 448, marginHorizontal: 'auto' },
  card: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  title: { fontFamily: fonts.hand, fontSize: 18 },
  says: { fontFamily: fonts.note, fontSize: 22, lineHeight: 25, marginTop: 2 },
  demo: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 16, padding: 12, gap: 7 },
  demoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  demoName: { fontFamily: fonts.hand, fontSize: 15 },
  soft: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  strong: { fontFamily: fonts.bodyBold, fontSize: 14 },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
});
