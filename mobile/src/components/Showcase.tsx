import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Bob } from '@/components/Bob';
import { InkBar, InkBox } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { fonts, usePalette } from '@/lib/theme';

const SECONDS_PER_SLIDE = 4.5;

type Slide = { title: string; note: string; Art: (props: { active: boolean }) => ReactNode };

const SLIDES: Slide[] = [
  { title: 'See where it all goes', note: 'every category, at a glance', Art: BudgetArt },
  { title: 'Save up for the fun stuff', note: 'feed Penny, hit your goal', Art: GoalArt },
  { title: 'Snap it, done', note: 'Penny reads the receipt for you', Art: ReceiptArt },
  { title: 'A nudge before you overdo it', note: 'she’s sassy, but she cares', Art: NudgeArt },
];

/** Swipeable feature tour that turns its own pages until you touch it. */
export function Showcase() {
  const p = usePalette();
  const still = useReducedMotion();
  const scroller = useRef<ScrollViewInstance>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [index, setIndex] = useState(0);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!width || touched || still) return;
    const timer = setTimeout(() => {
      const next = (index + 1) % SLIDES.length;
      scroller.current?.scrollTo({ x: next * width, animated: true });
      setIndex(next);
    }, SECONDS_PER_SLIDE * 1000);
    return () => clearTimeout(timer);
  }, [index, width, touched, still]);

  return (
    <View style={styles.showcase}>
      <ScrollView
        ref={scroller}
        style={styles.pages}
        onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onTouchStart={() => setTouched(true)}
        onScrollBeginDrag={() => setTouched(true)}
        onScroll={(e) => {
          // Auto-play sets the page itself; only a finger needs tracking.
          if (touched && width) setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
        }}>
        {/* Wait for the real width, or the cards get inked at zero wide first. */}
        {width > 0 && SLIDES.map(({ title, note, Art }, i) => (
          <View key={title} style={[styles.slide, { width, height }]}>
            <View style={styles.art} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
              <Art active={i === index} />
            </View>
            <Text style={[styles.title, { color: p.ink }]}>{title}</Text>
            <Text style={[styles.note, { color: p.blue }]}>{note}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots} accessible accessibilityLabel={`Page ${index + 1} of ${SLIDES.length}`}>
        {SLIDES.map(({ title }, i) => (
          <View
            key={title}
            style={[styles.dot, { borderColor: p.ink, backgroundColor: i === index ? p.yellow : 'transparent' }]}
          />
        ))}
      </View>
    </View>
  );
}

const BUDGETS = [
  { name: '🛒 Groceries', left: '$142 left', pct: 64 },
  { name: '🍜 Eating out', left: '$38 left', pct: 81 },
  { name: '🎟️ Fun', left: '$12 over', pct: 100, over: true },
];

function BudgetArt({ active }: { active: boolean }) {
  const p = usePalette();
  return (
    <InkBox style={[styles.card, { gap: 14 }]}>
      {BUDGETS.map((b) => (
        <View key={b.name} style={{ gap: 5 }}>
          <View style={styles.row}>
            <Text style={[styles.label, { color: p.ink }]}>{b.name}</Text>
            <Text style={[styles.small, { color: b.over ? p.red : p.inkSoft }]}>{b.left}</Text>
          </View>
          <InkBar pct={active ? b.pct : 0} color={b.over ? p.red : p.blue} />
        </View>
      ))}
    </InkBox>
  );
}

function GoalArt({ active }: { active: boolean }) {
  const p = usePalette();
  return (
    <View style={styles.centered}>
      <View style={{ zIndex: 1, marginBottom: -14 }}>
        <Penny size={120} />
        <Coin active={active} delay={300} x={46} />
        <Coin active={active} delay={800} x={58} />
        <Coin active={active} delay={1300} x={36} />
      </View>
      <View style={{ alignSelf: 'stretch', transform: [{ rotate: '-0.8deg' }] }}>
        <InkBox fill={p.yellowTint} style={[styles.card, { gap: 8 }]}>
          <View style={styles.row}>
            <Text style={[styles.label, { color: p.ink }]}>🏝️ Beach trip</Text>
            <Text style={[styles.small, { color: p.inkSoft }]}>$780 of $1,200</Text>
          </View>
          <InkBar pct={active ? 65 : 30} color={p.yellow} height={24} />
        </InkBox>
      </View>
    </View>
  );
}

/** Drops into the top of Penny's head each time its slide comes up. */
function Coin({ active, delay, x }: { active: boolean; delay: number; x: number }) {
  const still = useReducedMotion();
  const fall = useSharedValue(0);
  useEffect(() => {
    fall.value = active && !still ? withDelay(delay, withTiming(1, { duration: 750, easing: Easing.in(Easing.quad) })) : 0;
  }, [active, still, delay, fall]);
  const style = useAnimatedStyle(() => ({
    opacity: fall.value === 0 || fall.value > 0.95 ? 0 : 1,
    transform: [{ translateY: -50 + fall.value * 72 }, { rotate: `${fall.value * 160 - 30}deg` }],
  }));
  return (
    <Animated.View style={[styles.coin, { left: x }, style]}>
      <Text style={styles.coinMark}>$</Text>
    </Animated.View>
  );
}

const ITEMS = [
  ['Oat milk', '$4.79'],
  ['Pasta', '$2.49'],
  ['Dish soap', '$3.99'],
];

function ReceiptArt({ active }: { active: boolean }) {
  const p = usePalette();
  return (
    <View style={[styles.row, { gap: 6 }]}>
      <View style={{ flex: 1, transform: [{ rotate: '-2deg' }] }}>
        <InkBox radius={6} style={[styles.card, { gap: 9 }]}>
          <Text style={[styles.label, { color: p.ink, textAlign: 'center' }]}>Corner Market</Text>
          {ITEMS.map(([name, price]) => (
            <View key={name} style={styles.row}>
              <Text style={[styles.small, { color: p.inkSoft }]}>{name}</Text>
              <Text style={[styles.small, { color: p.ink }]}>{price}</Text>
            </View>
          ))}
          <View style={[styles.row, styles.total, { borderColor: p.inkFaint }]}>
            <Text style={[styles.label, { color: p.ink }]}>Total</Text>
            <Text style={[styles.label, { color: p.ink }]}>$11.27</Text>
          </View>
          <InkBox fill={p.blueTint} radius={10} shadow={0} strokeWidth={2} style={styles.chip}>
            <Text style={[styles.small, { color: p.ink }]}>🛒 Groceries ✓</Text>
          </InkBox>
        </InkBox>
      </View>
      <Bob active={active}>
        <Penny size={112} mood="teaching" cap />
      </Bob>
    </View>
  );
}

function NudgeArt({ active }: { active: boolean }) {
  const p = usePalette();
  const still = useReducedMotion();
  const pop = useAnimatedStyle(() => ({
    opacity: still ? 1 : withDelay(active ? 250 : 0, withTiming(active ? 1 : 0, { duration: 250 })),
    transform: [{ scale: still ? 1 : withDelay(active ? 250 : 0, withTiming(active ? 1 : 0.9, { duration: 250 })) }],
  }));
  return (
    <View style={styles.centered}>
      <Animated.View style={[{ alignSelf: 'stretch' }, pop]}>
        <InkBox style={[styles.card, { gap: 10 }]}>
          <Text style={[styles.speech, { color: p.ink }]}>“hey… I thought we were gonna stay within budget here?”</Text>
          <View style={[styles.row, { justifyContent: 'center', gap: 10 }]}>
            <InkBox fill={p.blue} radius={10} shadow={2} strokeWidth={2} style={styles.chip}>
              <Text style={[styles.small, { color: p.onAccent }]}>Never mind</Text>
            </InkBox>
            <InkBox radius={10} shadow={2} strokeWidth={2} style={styles.chip}>
              <Text style={[styles.small, { color: p.ink }]}>Add it anyway</Text>
            </InkBox>
          </View>
        </InkBox>
      </Animated.View>
      <Penny size={130} mood="worried" />
    </View>
  );
}

const styles = StyleSheet.create({
  showcase: { flex: 1, minHeight: 0 },
  pages: { flex: 1 },
  slide: { paddingHorizontal: 32, alignItems: 'center', justifyContent: 'center' },
  art: { height: 258, width: '100%', maxWidth: 340, justifyContent: 'center' },
  title: { fontFamily: fonts.hand, fontSize: 24, lineHeight: 31, marginTop: 14, textAlign: 'center' },
  // Full width: in a snug box, Android clips the handwriting font's last letter.
  note: { fontFamily: fonts.note, fontSize: 24, lineHeight: 29, textAlign: 'center', alignSelf: 'stretch' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingVertical: 14 },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  card: { paddingHorizontal: 18, paddingVertical: 16 },
  centered: { alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: fonts.hand, fontSize: 16 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 14 },
  speech: { fontFamily: fonts.note, fontSize: 25, lineHeight: 27, textAlign: 'center' },
  total: { borderTopWidth: 1.5, borderStyle: 'dashed', paddingTop: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, alignSelf: 'center' },
  coin: {
    position: 'absolute',
    top: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2.5,
    borderColor: '#2A2521',
    backgroundColor: '#F2C94C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinMark: { fontFamily: fonts.hand, fontSize: 13, lineHeight: 17, color: '#2A2521' },
});
