import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fonts, usePalette } from '@/lib/theme';

/** The "penny" wordmark: groovy ink lettering over a mustard marker swoosh. */
export function Logo({ size = 34, align = 'flex-start' }: { size?: number; align?: 'flex-start' | 'center' }) {
  const p = usePalette();
  return (
    <View style={{ alignSelf: align }}>
      <View style={{ position: 'absolute', left: '-2%', right: '-4%', bottom: size * 0.2, height: size * 0.32 }}>
        <Svg width="100%" height="100%" viewBox="0 0 200 24" preserveAspectRatio="none">
          <Path
            d="M4 15c40-8 82-10 122-6 26 2 48 3 70-4"
            stroke={p.yellow}
            strokeWidth={11}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </View>
      <Text accessibilityRole="header" style={{ fontFamily: fonts.logo, fontSize: size, lineHeight: size * 1.4, color: p.ink }}>penny</Text>
    </View>
  );
}
