import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { InkBox } from '@/components/ink';
import { Penny } from '@/components/Penny';
import { money } from '@/lib/money';
import { fonts, usePalette } from '@/lib/theme';

const COINS = [
  { x: -34, delay: 0 },
  { x: 6, delay: 140 },
  { x: 40, delay: 280 },
];
const INK = '#2A2521';

type Props = { amount: number; onDone: () => void };

/**
 * The little show after money moves on a goal: coins drop into Penny when you
 * add, and pop back out when the amount is negative. Tap to skip. With reduce
 * motion on, it's just Penny and the line.
 */
export function CoinBurst({ amount, onDone }: Props) {
  const p = usePalette();
  const still = useReducedMotion();
  const into = amount > 0;
  const squish = useSharedValue(0);
  const tilt = useSharedValue(0);

  useEffect(() => {
    const timer = setTimeout(onDone, 1800);
    return () => clearTimeout(timer);
  }, [onDone]);

  useEffect(() => {
    if (still) return;
    if (into) {
      squish.value = withDelay(700, withSequence(withTiming(1, { duration: 250 }), withTiming(0, { duration: 250 })));
    } else {
      const to = (deg: number) => withTiming(deg, { duration: 125 });
      tilt.value = withDelay(100, withSequence(to(-6), to(6), to(-6), to(6), to(0)));
    }
  }, [into, still, squish, tilt]);

  const penny = useAnimatedStyle(() => ({
    transform: [
      { translateY: squish.value * 6 },
      { scaleX: 1 + squish.value * 0.06 },
      { scaleY: 1 - squish.value * 0.08 },
      { rotate: `${tilt.value}deg` },
    ],
  }));

  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onDone}>
      <Pressable accessibilityLabel="Close" onPress={onDone} style={styles.screen}>
        <View style={styles.stage}>
          <Animated.View style={penny}>
            <Penny size={160} mood={into ? 'happy' : 'worried'} />
          </Animated.View>
          {!still && (
            <View style={styles.coins}>
              {COINS.map((c) => (
                <Coin key={c.x} {...c} into={into} />
              ))}
            </View>
          )}
        </View>
        <InkBox style={styles.line}>
          <Text accessibilityLiveRegion="polite" style={[styles.note, { color: p.ink }]}>
            {into ? `+${money(amount)}. Into the bank!` : `−${money(-amount)}. I’ll miss it.`}
          </Text>
        </InkBox>
      </Pressable>
    </Modal>
  );
}

function Coin({ x, delay, into }: { x: number; delay: number; into: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => {
    const easing = into ? Easing.bezier(0.5, 0, 0.75, 0.4) : Easing.bezier(0.2, 0.7, 0.4, 1);
    t.value = withDelay(delay, withTiming(1, { duration: 900, easing }));
  }, [delay, into, t]);

  const fly = useAnimatedStyle(() => {
    const at = (stops: number[], values: number[]) => interpolate(t.value, stops, values);
    return into
      ? {
          opacity: at([0, 0.15, 0.8, 1], [0, 1, 1, 0]),
          transform: [
            { translateX: at([0, 0.8, 1], [x, 0, 0]) },
            { translateY: at([0, 0.8, 1], [-170, 0, 18]) },
            { rotate: `${at([0, 0.8, 1], [-30, 160, 180])}deg` },
            { scale: at([0, 0.8, 1], [1, 0.9, 0.4]) },
          ],
        }
      : {
          opacity: at([0, 0.2, 0.75, 1], [0, 1, 1, 0]),
          transform: [
            { translateX: at([0, 1], [0, x * 2.8]) },
            { translateY: at([0, 1], [18, -160]) },
            { rotate: `${at([0, 1], [0, 220])}deg` },
            { scale: at([0, 1], [0.4, 1]) },
          ],
        };
  });

  return (
    <Animated.View style={[styles.coin, fly]}>
      <Text maxFontSizeMultiplier={1} style={styles.mark}>
        $
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(27,25,22,0.45)', padding: 16 },
  stage: { alignItems: 'center' },
  // Every coin starts centered over the slot; its flight moves it sideways.
  coins: { position: 'absolute', top: 22, left: 0, right: 0, alignItems: 'center', pointerEvents: 'none' },
  coin: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: INK,
    backgroundColor: '#F2C94C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { fontFamily: fonts.hand, fontSize: 13, lineHeight: 18, color: INK },
  line: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 22 },
  note: { fontFamily: fonts.note, fontSize: 26, lineHeight: 30, textAlign: 'center' },
});
