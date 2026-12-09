import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_BAR_FOOTPRINT } from '@/components/ui/floating-tab-bar';

/** Padding bawah untuk isi layar di dalam tab, supaya konten paling bawah (mis. tombol Keluar) tidak tertutup tab bar melayang. */
export function useTabBarSpace(extra = 24) {
  const insets = useSafeAreaInsets();
  return insets.bottom + TAB_BAR_FOOTPRINT + extra;
}
