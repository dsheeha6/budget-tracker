import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

import { usePalette } from '@/lib/theme';

// Penny, the piggy-bank mascot: the same drawing as the web app's Penny.tsx.
// She keeps her own ink colors so she reads the same on light and dark paper.
//   happy    waving (the default)
//   worried  a purchase would bust a budget
//   teaching pointer stick up (onboarding and tips)
//   angry    you went over
// `cap` adds her graduation cap, worn while she's teaching you the app.
const INK = '#2A2521';
const BODY = '#DDAA3B';

export type PennyMood = 'happy' | 'worried' | 'teaching' | 'angry';

const LABELS: Record<PennyMood, string> = {
  happy: 'Penny the pig',
  worried: 'Penny looking worried',
  teaching: 'Penny holding a pointer',
  angry: 'Penny looking angry',
};

export function Penny({ mood = 'happy', size = 88, cap = false }: { mood?: PennyMood; size?: number; cap?: boolean }) {
  const { isDark, ink } = usePalette();
  const worried = mood === 'worried';
  const angry = mood === 'angry';
  const eyeY = worried || angry ? 128 : 124;
  // The box is a little bigger than her 300x300 drawing, so the pointer stick
  // and sticker edge aren't cut off.
  return (
    <Svg viewBox="-6 -6 332 312" width={size * (332 / 312)} height={size} fill="none" accessibilityLabel={LABELS[mood]}>
      {/* Dark paper: a cream sticker edge around the whole drawing. */}
      {isDark && (
        <G stroke={ink} strokeWidth={14} strokeLinecap="round" strokeLinejoin="round">
          <Shapes mood={mood} cap={cap} edge={ink} />
        </G>
      )}
      <G stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <Shapes mood={mood} cap={cap} />
      </G>
      <Ellipse cx="118" cy={eyeY} rx="9" ry={worried ? 12 : angry ? 11 : 13} fill={INK} />
      <Ellipse cx="182" cy={eyeY} rx="9" ry={worried ? 12 : angry ? 11 : 13} fill={INK} />
      {!angry && (
        <>
          <Path d={worried ? "M115 121l7-4v9z" : "M115 116l7-4v10z"} fill="#FFFFFF" />
          <Path d={worried ? "M179 121l7-4v9z" : "M179 116l7-4v10z"} fill="#FFFFFF" />
        </>
      )}
      {(mood === "happy" || mood === "teaching") && (
        <Path d="M88 150c6 4 6 10 0 12M212 150c-6 4-6 10 0 12" stroke="#C2553F" strokeWidth={4} strokeLinecap="round" />
      )}
      {angry && (
        <Path d="M80 148c10 2 16 10 12 18M220 148c-10 2-16 10-12 18" stroke="#C2553F" strokeWidth={6} strokeLinecap="round" />
      )}
    </Svg>
  );
}

function Shapes({ mood, cap, edge }: { mood: PennyMood; cap: boolean; edge?: string }) {
  const worried = mood === 'worried';
  const angry = mood === 'angry';
  return (
    <>
      <Path d="M112 228c-4 22-14 34-30 36" />
      <Path d="M188 230c6 20 16 30 32 32" />
      <Path d="M66 268c6-8 22-10 32-4 4 6-2 10-12 10H70c-6 0-7-3-4-6z" fill={INK} />
      <Path d="M206 266c6-8 22-10 32-4 4 6-2 10-12 10h-16c-6 0-7-3-4-6z" fill={INK} />
      <Path d="M150 70c58-2 102 34 104 84 2 52-44 84-104 84S44 206 46 152c2-48 46-80 104-82z" fill={BODY} />
      <Path d="M84 96 72 56c14 0 30 8 38 24" fill={BODY} />
      <Path d="M214 94l14-38c-16 0-30 8-38 22" fill={BODY} />
      <Path d="M128 84c8-3 34-3 44 0" />
      <Path d="M120 160c-2-14 8-26 30-26s32 12 30 26c-2 14-14 20-30 20s-28-6-30-20z" fill="#F1D3CB" />
      <Path d="M140 150v12M160 150v12" />
      <Path d="M252 186c18 4 26 16 18 26-6 6-14 0-8-6" />
      {worried && (
        <>
          <Path d="M132 200c10-8 26-8 36 0" />
          <Path d="M104 102l24 8M196 102l-24 8" />
          <Path d="M54 150c-24-8-30-30-18-46" />
          <Circle cx="40" cy="96" r="13" fill="#FFFFFF" />
          <Path d="M246 150c24-8 30-30 18-46" />
          <Circle cx="260" cy="96" r="13" fill="#FFFFFF" />
          <Path d="M234 84c4-10 10-14 16-10-2 8-8 12-16 10z" fill="#8BA7CF" />
        </>
      )}
      {angry && (
        <>
          <Path d="M132 204c10-10 26-10 36 0" />
          <Path d="M98 98l32 14M202 98l-32 14" strokeWidth={7} />
          <Path d="M54 160c-16 6-22 18-18 30" />
          <Circle cx="38" cy="194" r="13" fill="#FFFFFF" />
          <Path d="M246 160c16 6 22 18 18 30" />
          <Circle cx="262" cy="194" r="13" fill="#FFFFFF" />
          <Path
            d="M40 70c-10-8-6-20 4-20M28 92c-10-6-8-18 2-18M260 70c10-8 6-20-4-20M272 92c10-6 8-18-2-18"
            strokeWidth={4}
          />
        </>
      )}
      {mood === "happy" && (
        <>
          <Path d="M128 194c12 12 32 12 44 0" />
          <Path d="M54 160c-26 2-40-14-36-34" />
          <Circle cx="18" cy="118" r="13" fill="#FFFFFF" />
          <Path d="M246 156c22-4 32-22 28-42" />
          <Circle cx="276" cy="104" r="13" fill="#FFFFFF" />
        </>
      )}
      {mood === "teaching" && (
        <>
          <Path d="M128 194c12 12 32 12 44 0" />
          <Path d="M54 160c-16 4-22 16-14 26" />
          <Circle cx="44" cy="190" r="12" fill="#FFFFFF" />
          <Path d="M246 158c14-2 22-10 24-22" />
          <Path d="M262 150 312 40" {...(edge ? { strokeWidth: 18 } : { strokeWidth: 9 })} />
          <Path d="M262 150 312 40" stroke="#C99A5B" strokeWidth={4} />
          <Circle cx="312" cy="40" r="7" fill="#C2553F" />
          <Circle cx="268" cy="134" r="13" fill="#FFFFFF" />
        </>
      )}
      {cap && (
        <>
          <Path d="M114 50v20c22 8 50 8 72 0V50" fill={INK} />
          <Path d="M150 18l70 26-70 24-70-24z" fill={INK} />
          <Path d="M150 43c24 2 42 8 52 14v34" />
          <Path d="M196 90h12l2 22h-16z" fill={BODY} />
        </>
      )}
    </>
  );
}
