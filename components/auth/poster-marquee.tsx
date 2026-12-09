import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { fetchEvents, getImageUrl } from '@/utils/api';
import { tampilPublik } from '@/utils/kategori';

const TILE_W = 118;
const TILE_H = 166;
const GAP = 12;
const STEP = TILE_W + GAP;
const MAX_POSTERS = 14;
const TILT = '-9deg';

/** Satu baris poster yang bergulir terus. Dua salinan urutan yang sama, digeser sejauh satu salinan lalu diulang. */
function MarqueeRow({ posters, width, direction, duration, active }: { posters: string[]; width: number; direction: 1 | -1; duration: number; active: boolean }) {
  // Urutan diulang sampai satu salinan paling tidak selebar area, supaya tidak ada celah kosong saat bergulir.
  const sequence = useMemo(() => {
    const count = Math.max(posters.length, Math.ceil(width / STEP) + 1);
    return Array.from({ length: count }, (_, i) => posters[i % posters.length]);
  }, [posters, width]);
  const loop = sequence.length * STEP;
  const x = useSharedValue(direction === 1 ? -loop : 0);

  useEffect(() => {
    if (!active) {
      cancelAnimation(x);
      return;
    }
    // kiri (direction -1): 0 -> -loop; kanan (direction 1): -loop -> 0
    x.value = direction === 1 ? -loop : 0;
    x.value = withRepeat(withTiming(direction === 1 ? 0 : -loop, { duration, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(x);
  }, [active, direction, duration, loop, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Animated.View style={[styles.row, style]}>
      {[...sequence, ...sequence].map((uri, index) => (
        <Image
          key={index}
          source={{ uri }}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={`${uri}-${index}`}
          accessible={false}
          style={styles.tile}
        />
      ))}
    </Animated.View>
  );
}

/**
 * Latar layar Welcome: poster event asli (GET /event, tanpa login) bergulir miring, baris bergantian arah.
 * Tidak ada data palsu: tanpa poster dari server (atau saat gagal dimuat) komponen tidak menampilkan apa pun
 * dan layar tetap memakai latar hijau polos.
 */
export default function PosterMarquee() {
  const { width, height } = useWindowDimensions();
  const [posters, setPosters] = useState<string[]>([]);
  const [focused, setFocused] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchEvents()
      .then((events) => {
        if (!alive) return;
        const urls = events
          .filter(tampilPublik)
          .map((event) => getImageUrl(event.poster ?? event.image_url ?? event.banner))
          .filter((url): url is string => Boolean(url));
        setPosters(Array.from(new Set(urls)).slice(0, MAX_POSTERS));
      })
      .catch(() => {
        // Latar hanya hiasan; kegagalan jaringan ditangani layar lain (login menampilkan pesannya sendiri).
      });
    return () => {
      alive = false;
    };
  }, []);

  // Animasi berhenti saat layar tidak sedang tampil (mis. membuka Masuk) supaya hemat baterai.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  if (posters.length === 0) return null;

  const stageW = width * 1.7; // lebih lebar dari layar karena dimiringkan
  const rows = Math.ceil(height / (TILE_H + GAP)) + 2;

  return (
    <Animated.View entering={FadeIn.duration(900)} pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View
        style={[
          styles.stage,
          { width: stageW, height: rows * (TILE_H + GAP), left: -(stageW - width) / 2, top: -TILE_H * 0.6 },
        ]}>
        {Array.from({ length: rows }, (_, i) => (
          <MarqueeRow
            // Setiap baris mulai dari poster berbeda supaya susunannya tidak berulang lurus ke bawah.
            key={i}
            posters={[...posters.slice((i * 3) % posters.length), ...posters.slice(0, (i * 3) % posters.length)]}
            width={stageW}
            direction={i % 2 === 0 ? -1 : 1}
            duration={(46 + (i % 3) * 9) * 1000}
            active={focused}
          />
        ))}
      </View>
      {/* Redam poster agar judul dan tombol tetap terbaca: gelap merata, lebih pekat di bawah tempat tombol berada. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15,61,56,0.72)' }]} />
      <LinearGradient
        colors={['rgba(15,61,56,0)', 'rgba(15,61,56,0.92)']}
        locations={[0, 1]}
        style={[styles.bottomFade, { height: height * 0.55 }]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', transform: [{ rotate: TILT }], gap: GAP },
  row: { flexDirection: 'row', gap: GAP, height: TILE_H },
  tile: { width: TILE_W, height: TILE_H, borderRadius: 12, backgroundColor: Brand.authBg },
  bottomFade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
