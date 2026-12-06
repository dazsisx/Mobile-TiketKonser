/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

const tintColorLight = '#1C5144';
const tintColorDark = '#fff';

export const Colors = {
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

/**
 * Token desain DR Star. Nilainya disalin dari website FE
 * (app/globals.css + *.module.css): kertas krem, tinta charcoal, emas, teal.
 */
export const Brand = {
  paper: '#FFFBF5',
  ink: '#1F2937',
  gold: '#F59E0B',
  goldHover: '#FFB52E',
  goldDark: '#B45309',
  teal: '#0F766E',
  mint: '#6EE7B7',
  surface: '#FFFFFF',
  gray: '#6B7280',
  grayLight: '#9CA3AF',
  border: '#E5E7EB',
  /** garis tipis di atas kertas (rgba ink .18) */
  line: 'rgba(31,41,55,0.18)',
  poster: '#F1EBE0',
  danger: '#B91C1C',
  dangerBg: '#FEF2F2',
  dangerLine: '#FECACA',
  /** tema halaman masuk/daftar */
  authBg: '#0F3D38',
  authInk: '#FFF4DC',
  authPaper: '#FFF8EA',
  authPaperInk: '#1D2A27',
  authPaperMuted: '#5F6B67',
  authPaperLine: 'rgba(29,42,39,0.26)',
  /** tema wishlist & pembelian (FlyerHero) */
  wishlistBg: '#0C4B46',
  orderBg: '#1F2937',
} as const;

/** Nama font hasil useFonts di app/_layout.tsx. */
export const Display = {
  black: 'BigShoulders_900Black',
  extra: 'BigShoulders_800ExtraBold',
  bold: 'BigShoulders_700Bold',
} as const;

export const Body = {
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semi: 'InstrumentSans_600SemiBold',
  bold: 'InstrumentSans_700Bold',
} as const;
