import { useId, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { fonts, usePalette } from '@/lib/theme';

/**
 * A rounded box traced the way a hand would: points every few pixels along the
 * edge, each nudged by a slow wave. Same size in, same wobble out.
 */
function wobblyBox(w: number, h: number, radius: number, inset: number, wobble = 1) {
  const x0 = inset;
  const y0 = inset;
  const x1 = w - inset;
  const y1 = h - inset;
  const r = Math.max(0, Math.min(radius, (x1 - x0) / 2, (y1 - y0) / 2));
  const points: [number, number][] = [];
  const line = (ax: number, ay: number, bx: number, by: number) => {
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 5));
    for (let i = 0; i < steps; i++) points.push([ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps]);
  };
  const corner = (cx: number, cy: number, from: number) => {
    const steps = Math.max(2, Math.round((r * Math.PI) / 2 / 4));
    for (let i = 0; i < steps; i++) {
      const a = from + (Math.PI / 2) * (i / steps);
      points.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  line(x0 + r, y0, x1 - r, y0);
  corner(x1 - r, y0 + r, -Math.PI / 2);
  line(x1, y0 + r, x1, y1 - r);
  corner(x1 - r, y1 - r, 0);
  line(x1 - r, y1, x0 + r, y1);
  corner(x0 + r, y1 - r, Math.PI / 2);
  line(x0, y1 - r, x0, y0 + r);
  corner(x0 + r, y0 + r, Math.PI);

  return (
    points
      .map(([x, y], i) => {
        const dx = wobble * (Math.sin(y * 0.09 + x * 0.013) * 0.7 + Math.sin(y * 0.17 + 2) * 0.2);
        const dy = wobble * (Math.sin(x * 0.055 + y * 0.017 + 1) * 0.7 + Math.sin(x * 0.15) * 0.2);
        return `${i ? 'L' : 'M'}${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}`;
      })
      .join('') + 'Z'
  );
}

type InkBoxProps = {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  fill?: string;
  radius?: number;
  strokeWidth?: number;
  /** Hard offset shadow, no blur. */
  shadow?: number;
};

/** Hand-inked card: fill, wobbly outline and hard shadow, drawn behind the content. */
export function InkBox({ children, style, fill, radius = 20, strokeWidth = 2.5, shadow = 4 }: InkBoxProps) {
  const p = usePalette();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const d = size.w > 0 ? wobblyBox(size.w, size.h, radius, strokeWidth / 2 + 1) : '';
  return (
    <View
      style={style}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize((old) => (old.w === w && old.h === h ? old : { w, h }));
      }}>
      {d !== '' && (
        <View style={[styles.behind, { width: size.w + shadow + 2, height: size.h + shadow + 2 }]}>
          <Svg width={size.w + shadow + 2} height={size.h + shadow + 2}>
            {shadow > 0 && (
              <Path d={d} transform={`translate(${shadow} ${shadow})`} fill={p.shadow} stroke={p.shadow} strokeWidth={strokeWidth} />
            )}
            <Path d={d} fill={fill ?? p.card} stroke={p.ink} strokeWidth={strokeWidth} strokeLinejoin="round" />
          </Svg>
        </View>
      )}
      {children}
    </View>
  );
}

type InkButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'bills' | 'savings';
  disabled?: boolean;
  busy?: boolean;
};

/** Inked button that presses down into its shadow. */
export function InkButton({ label, onPress, kind = 'primary', disabled = false, busy = false }: InkButtonProps) {
  const p = usePalette();
  const color = { primary: p.onAccent, secondary: p.ink, danger: p.red, bills: p.onAccent, savings: '#2A2521' }[kind];
  const fill = { primary: p.blue, secondary: p.card, danger: p.redTint, bills: p.green, savings: p.yellow }[kind];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off, busy }}
      disabled={off}
      onPress={onPress}>
      {({ pressed }) => (
        <View style={{ opacity: disabled && !busy ? 0.5 : 1, transform: [{ translateX: pressed ? 3 : 0 }, { translateY: pressed ? 3 : 0 }] }}>
          <InkBox fill={fill} radius={14} shadow={pressed ? 0 : 3} style={styles.button}>
            {busy ? <ActivityIndicator color={color} /> : <Text style={[styles.buttonLabel, { color }]}>{label}</Text>}
          </InkBox>
        </View>
      )}
    </Pressable>
  );
}

/** Inked track with a solid fill that slides to `pct` (0 to 100). */
export function InkBar({ pct, color, height = 20 }: { pct: number; color: string; height?: number }) {
  const p = usePalette();
  const still = useReducedMotion();
  const fill = useAnimatedStyle(() => ({ width: still ? `${pct}%` : withTiming(`${pct}%`, { duration: 700 }) }));
  return (
    <InkBox radius={height / 2} shadow={0} style={{ height, padding: 5 }}>
      <Animated.View style={[{ height: '100%', borderRadius: height, backgroundColor: color }, fill]} />
    </InkBox>
  );
}

/** Faint graph paper behind a whole screen, like a notebook page. */
export function Paper({ children }: { children: ReactNode }) {
  // Unique per screen: on web, a shared id would point at a hidden screen's pattern.
  const id = `grid${useId().replace(/\W/g, '')}`;
  const p = usePalette();
  return (
    <View style={[styles.paper, { backgroundColor: p.paper }]}>
      <View style={styles.grid}>
        <Svg width="100%" height="100%">
          <Defs>
            <Pattern id={id} width={22} height={22} patternUnits="userSpaceOnUse">
              <Path d="M22 0H0V22" stroke={p.grid} strokeWidth={1.5} fill="none" />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  behind: { position: 'absolute', top: 0, left: 0, pointerEvents: 'none' },
  button: { minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  buttonLabel: { fontFamily: fonts.hand, fontSize: 18 },
  paper: { flex: 1 },
  grid: { ...StyleSheet.absoluteFill, pointerEvents: 'none' } as ViewStyle,
});
