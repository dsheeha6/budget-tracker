import { useEffect, type ReactNode } from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Penny bobbing while she works (loading, reading a receipt). */
export function Bob({ active = true, children }: { active?: boolean; children: ReactNode }) {
  const still = useReducedMotion();
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value =
      active && !still
        ? withRepeat(withSequence(withTiming(1, { duration: 550 }), withTiming(0, { duration: 550 })), -1)
        : withTiming(0);
  }, [active, still, bob]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: bob.value * -8 }, { rotate: `${bob.value * 8 - 4}deg` }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
