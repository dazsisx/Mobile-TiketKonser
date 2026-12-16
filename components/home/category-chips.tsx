import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { KATEGORI, type PageSlug } from '@/utils/kategori';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Ikon + warna tiap kategori: latar pastel, ikon pekat dari keluarga warna yang sama dengan tema halaman kategorinya. */
const GAYA: Record<PageSlug, { icon: IconName; tint: string; color: string }> = {
  semua: { icon: 'shape-plus', tint: '#FDECC8', color: '#B45309' },
  konser: { icon: 'microphone-variant', tint: '#D5EFE9', color: '#0F766E' },
  festival: { icon: 'firework', tint: '#FFE0D6', color: '#C42E16' },
  'musik-live': { icon: 'guitar-electric', tint: '#D9F5E8', color: '#0B6B4A' },
  akustik: { icon: 'guitar-acoustic', tint: '#F3E3CC', color: '#B4501E' },
  'stand-up-comedy': { icon: 'emoticon-lol-outline', tint: '#FFF0BF', color: '#8A5A00' },
  'fan-meeting': { icon: 'heart-multiple', tint: '#FDDDEA', color: '#C2185B' },
  teater: { icon: 'drama-masks', tint: '#E8DAF5', color: '#5B21B6' },
  olahraga: { icon: 'trophy', tint: '#D6E6F8', color: '#0B4F9C' },
  workshop: { icon: 'palette', tint: '#E1F0D5', color: '#2F7A3A' },
  seminar: { icon: 'presentation', tint: '#DDDFEE', color: '#2B2D42' },
  pameran: { icon: 'image-frame', tint: '#FBDADD', color: '#E63946' },
  kuliner: { icon: 'silverware-fork-knife', tint: '#FFE3C7', color: '#B45309' },
};

const LABEL: Partial<Record<PageSlug, string>> = { 'stand-up-comedy': 'Stand-up' };

/**
 * Pintasan kategori: kotak membulat berwarna pastel + ikon, bisa digeser horizontal.
 * `activeSlug` (opsional) memberi cincin emas pada kategori yang sedang dipilih.
 */
export default function CategoryChips({ onSelect, activeSlug }: { onSelect: (slug: PageSlug) => void; activeSlug?: PageSlug }) {
  const items: { slug: PageSlug; label: string }[] = [
    { slug: 'semua', label: 'Semua' },
    ...KATEGORI.map((kategori) => ({ slug: kategori.slug as PageSlug, label: LABEL[kategori.slug] ?? kategori.label })),
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((item) => (
        <Chip key={item.slug} slug={item.slug} label={item.label} active={activeSlug === item.slug} onPress={() => onSelect(item.slug)} />
      ))}
    </ScrollView>
  );
}

function Chip({ slug, label, active, onPress }: { slug: PageSlug; label: string; active: boolean; onPress: () => void }) {
  const gaya = GAYA[slug];
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`Kategori ${label}`}
      onPress={onPress}
      // eslint-disable-next-line react-hooks/immutability
      onPressIn={() => { scale.value = withSpring(0.9, { damping: 12, stiffness: 220 }); }}
      // eslint-disable-next-line react-hooks/immutability
      onPressOut={() => { scale.value = withSpring(1, { damping: 10, stiffness: 180 }); }}
      style={styles.chip}>
      <Animated.View style={[styles.tile, { backgroundColor: gaya.tint }, active && styles.tileActive, animated]}>
        <View style={[styles.blob, { backgroundColor: gaya.color }]} />
        <MaterialCommunityIcons name={gaya.icon} size={30} color={gaya.color} />
      </Animated.View>
      <Text numberOfLines={1} style={[styles.label, active && { color: Brand.goldDark }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 8, paddingVertical: 4 },
  chip: { width: 70, alignItems: 'center' },
  tile: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  tileActive: { borderColor: Brand.gold },
  blob: { position: 'absolute', right: -12, top: -12, width: 34, height: 34, borderRadius: 17, opacity: 0.12 },
  label: { marginTop: 6, fontSize: 11.5, lineHeight: 14, fontWeight: '700', color: Brand.ink, textAlign: 'center' },
});
