import { Platform, PixelRatio } from 'react-native';

/**
 * Dynamic Font Size Helper
 * Scales font sizes according to OS Accessibility / Display text settings
 * with a protective upper bound to maintain UI harmony and prevent clipping.
 */
export function getDynamicFontSize(baseSize: number, maxMultiplier = 1.3): number {
  const fontScale = PixelRatio.getFontScale();
  return Math.round(baseSize * Math.min(fontScale, maxMultiplier));
}

const WEB_FALLBACK = "'Plus Jakarta Sans', Inter, -apple-system, system-ui, sans-serif";

export const typography = {
  fontLogo: Platform.select({
    ios: 'GrandHotel_400Regular',
    android: 'GrandHotel_400Regular',
    default: `GrandHotel_400Regular, 'Grand Hotel', ${WEB_FALLBACK}`,
  }),
  fontBrand: Platform.select({
    ios: 'Asimovian-Regular',
    android: 'Asimovian-Regular',
    default: `Asimovian-Regular, ${WEB_FALLBACK}`,
  }),
  fontBlack: Platform.select({
    ios: 'PlusJakartaSans_800ExtraBold',
    android: 'PlusJakartaSans_800ExtraBold',
    default: `PlusJakartaSans_800ExtraBold, ${WEB_FALLBACK}`,
  }),
  fontTitle: Platform.select({
    ios: 'PlusJakartaSans_700Bold',
    android: 'PlusJakartaSans_700Bold',
    default: `PlusJakartaSans_700Bold, ${WEB_FALLBACK}`,
  }),
  fontBold: Platform.select({
    ios: 'PlusJakartaSans_700Bold',
    android: 'PlusJakartaSans_700Bold',
    default: `PlusJakartaSans_700Bold, ${WEB_FALLBACK}`,
  }),
  fontSemiBold: Platform.select({
    ios: 'PlusJakartaSans_600SemiBold',
    android: 'PlusJakartaSans_600SemiBold',
    default: `PlusJakartaSans_600SemiBold, ${WEB_FALLBACK}`,
  }),
  fontMedium: Platform.select({
    ios: 'PlusJakartaSans_500Medium',
    android: 'PlusJakartaSans_500Medium',
    default: `PlusJakartaSans_500Medium, ${WEB_FALLBACK}`,
  }),
  fontBody: Platform.select({
    ios: 'PlusJakartaSans_400Regular',
    android: 'PlusJakartaSans_400Regular',
    default: `PlusJakartaSans_400Regular, ${WEB_FALLBACK}`,
  }),
  fontLight: Platform.select({
    ios: 'PlusJakartaSans_300Light',
    android: 'PlusJakartaSans_300Light',
    default: `PlusJakartaSans_300Light, ${WEB_FALLBACK}`,
  }),
};
