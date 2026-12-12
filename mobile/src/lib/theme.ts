import { useColorScheme } from 'react-native';

// Same palette as the web app (../../../src/app/globals.css).
const light = {
  paper: '#F3ECDD',
  card: '#FBF7EE',
  grid: '#E4D9C3',
  ink: '#2A2521',
  inkSoft: '#6B6259',
  inkFaint: '#A99F91',
  line: '#E2D8C4',
  blue: '#4D6F9C', // in budget, primary buttons
  red: '#C2553F', // over budget, errors
  yellow: '#DDAA3B', // savings goals
  green: '#004225', // stayed in budget (past months)
  blueTint: '#D4DEEA',
  redTint: '#F1D3CB',
  yellowTint: '#F5E4BC',
  greenTint: '#CFE0D4',
  onAccent: '#FBF7EE',
  shadow: '#2A2521',
};

export type Palette = typeof light;

const dark: Palette = {
  paper: '#1B1916',
  card: '#26221E',
  grid: '#2B2723',
  ink: '#EFE7D8',
  inkSoft: '#A99F91',
  inkFaint: '#7D7469',
  line: '#3A342E',
  blue: '#8BA7CF',
  red: '#E07A63',
  yellow: '#E6BE5A',
  green: '#5E9E78',
  blueTint: '#27344A',
  redTint: '#4A2A23',
  yellowTint: '#3D3322',
  greenTint: '#1E3328',
  onAccent: '#1B1916',
  shadow: '#000000',
};

export function usePalette(): Palette & { isDark: boolean } {
  const isDark = useColorScheme() === 'dark';
  return { ...(isDark ? dark : light), isDark };
}

export const fonts = {
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodyBold: 'DMSans_700Bold',
  hand: 'ShantellSans_700Bold', // headings and buttons: marker pen
  note: 'Caveat_700Bold', // Penny's notes
  logo: 'Shrikhand_400Regular', // wordmark only
};
