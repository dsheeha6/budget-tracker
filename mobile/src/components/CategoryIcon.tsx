import { StyleSheet, Text, View } from 'react-native';

import { fonts, usePalette } from '@/lib/theme';

type Props = { icon: string; color?: string; subs: { icon: string }[] };

/**
 * A category's icon, with a small badge when it has subs: the sub's emoji when
 * there's one, or how many there are.
 */
export function CategoryIcon({ icon, color, subs }: Props) {
  const p = usePalette();
  return (
    <View style={[styles.icon, { backgroundColor: color ? `${color}26` : p.line }]}>
      <Text maxFontSizeMultiplier={1} style={styles.iconMark}>
        {icon}
      </Text>
      {subs.length > 0 && (
        <View style={[styles.badge, { backgroundColor: p.card, borderColor: p.ink }]}>
          <Text maxFontSizeMultiplier={1} style={[styles.badgeMark, { color: p.ink }]}>
            {subs.length === 1 ? subs[0].icon : subs.length}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconMark: { fontSize: 18, lineHeight: 24 },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  badgeMark: { fontFamily: fonts.bodyBold, fontSize: 10, lineHeight: 13 },
});
