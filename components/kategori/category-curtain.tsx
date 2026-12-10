import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { DText } from '@/components/ui/brand';

/**
 * Tirai transisi antar kategori (Semua, Konser, Festival, ...), sama seperti website:
 * dua lapis layar bergeser menutup sesuai arah, nama kategori tujuan muncul, isi diganti saat tertutup,
 * lalu tirai memudar dan isi baru naik di baliknya.
 */

export type CurtainTarget = { label: string; bg: string; ink: string; accent: string };

export type CategoryCurtainHandle = {
  /** Putar tirai penuh. `swap` dipanggil saat layar tertutup sepenuhnya. */
  play: (target: CurtainTarget, dir: 1 | -1, swap: () => void) => Promise<void>;
  /** Pembuka saat halaman pertama dibuka: tirai penuh yang memudar. */
  intro: (target: CurtainTarget) => Promise<void>;
};

const SLIDE = 380;
const EASE_CURTAIN = Easing.bezier(0.77, 0, 0.175, 1);
const EASE_OUT = Easing.bezier(0.16, 0.84, 0.3, 1);
const EASE_FADE = Easing.bezier(0.4, 0, 0.2, 1);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const CategoryCurtain = forwardRef<CategoryCurtainHandle>(function CategoryCurtain(_props, ref) {
  const { width } = useWindowDimensions();
  const [visible, setVisible] = useState(false);
  const [target, setTarget] = useState<CurtainTarget | null>(null);
  const busy = useRef(false);

  const root = useSharedValue(0);
  const backX = useSharedValue(0);
  const frontX = useSharedValue(0);
  const labelOpacity = useSharedValue(0);
  const labelY = useSharedValue(0);

  const rootStyle = useAnimatedStyle(() => ({ opacity: root.value }));
  const backStyle = useAnimatedStyle(() => ({ transform: [{ translateX: backX.value }] }));
  const frontStyle = useAnimatedStyle(() => ({ transform: [{ translateX: frontX.value }] }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: labelOpacity.value, transform: [{ translateY: labelY.value }] }));

  function labelOut() {
    labelOpacity.value = withTiming(0, { duration: 240, easing: Easing.in(Easing.quad) });
    labelY.value = withTiming(-20, { duration: 240, easing: Easing.in(Easing.quad) });
  }

  function hide() {
    setVisible(false);
    root.value = 0;
    busy.current = false;
  }

  useImperativeHandle(ref, () => ({
    async play(next, dir, swap) {
      if (busy.current) return;
      busy.current = true;
      setTarget(next);
      setVisible(true);
      root.value = 1;
      const off = dir * width;
      backX.value = off;
      frontX.value = off;
      labelOpacity.value = 0;
      labelY.value = 24;
      await wait(16); // beri waktu warna & nama tujuan terpasang sebelum bergeser

      try {
        // 1) layar bergeser menutup, dua lapis agar terasa berlapis
        backX.value = withTiming(0, { duration: SLIDE, easing: EASE_CURTAIN });
        frontX.value = withDelay(60, withTiming(0, { duration: SLIDE, easing: EASE_CURTAIN }));
        await wait(SLIDE + 60);

        // 2) nama kategori tujuan muncul sebentar
        labelOpacity.value = withTiming(1, { duration: 240, easing: EASE_OUT });
        labelY.value = withTiming(0, { duration: 240, easing: EASE_OUT });
        await wait(240 + 80);

        // 3) ganti isi halaman saat tertutup sepenuhnya
        swap();
        await wait(32);

        // 4) tirai memudar perlahan, isi baru naik di baliknya
        labelOut();
        root.value = withDelay(40, withTiming(0, { duration: 450, easing: EASE_FADE }));
        await wait(40 + 450);
      } finally {
        hide();
      }
    },

    async intro(next) {
      if (busy.current) return;
      busy.current = true;
      setTarget(next);
      setVisible(true);
      root.value = 1;
      backX.value = 0;
      frontX.value = 0;
      labelOpacity.value = 1;
      labelY.value = 0;
      await wait(16);
      try {
        labelOpacity.value = withDelay(60, withTiming(0, { duration: 400, easing: EASE_OUT }));
        labelY.value = withDelay(60, withTiming(-24, { duration: 400, easing: EASE_OUT }));
        root.value = withDelay(80, withTiming(0, { duration: 500, easing: EASE_FADE }));
        await wait(80 + 500);
      } finally {
        hide();
      }
    },
  }));

  if (!visible || !target) return null;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, rootStyle]} pointerEvents="auto" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: target.accent }, backStyle]} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.front, { backgroundColor: target.bg }, frontStyle]}>
        <Animated.View style={[styles.labelWrap, labelStyle]}>
          <DText numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color: target.ink }]}>
            {target.label}
          </DText>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
});

export default CategoryCurtain;

const styles = StyleSheet.create({
  root: { zIndex: 50, elevation: 50 },
  front: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  labelWrap: { width: '100%', paddingHorizontal: 20, alignItems: 'center' },
  label: { fontSize: 88, lineHeight: 92, textAlign: 'center' },
});
