import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Brand } from '@/constants/theme';
import { useKategori } from '@/contexts/KategoriContext';
import type { KategoriDef, PageSlug } from '@/utils/kategori';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Gaya = { icon: IconName; tint: string; color: string };

/** Ikon + warna 12 kategori awal (dicari lewat slug): latar pastel, ikon pekat dari keluarga warna tema halamannya. */
const GAYA_BAWAAN: Record<string, Gaya> = {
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

/**
 * Nama ikon yang diisi admin (kolom `ikon`, nama lucide seperti di website) -> ikon MaterialCommunityIcons.
 * Nama yang tidak ada di sini memakai ikon label.
 */
const IKON: Record<string, IconName> = {
  music: 'music',
  'music-2': 'music-note',
  'party-popper': 'firework',
  mic: 'microphone',
  'mic-vocal': 'microphone-variant',
  'mic-2': 'microphone-variant',
  guitar: 'guitar-acoustic',
  laugh: 'emoticon-lol-outline',
  sparkles: 'star-four-points',
  drama: 'drama-masks',
  trophy: 'trophy',
  lightbulb: 'lightbulb-on-outline',
  presentation: 'presentation',
  frame: 'image-frame',
  utensils: 'silverware-fork-knife',
  tag: 'tag-outline',
  ticket: 'ticket-outline',
  film: 'movie-open-outline',
  clapperboard: 'movie-open-outline',
  camera: 'camera-outline',
  brush: 'brush',
  headphones: 'headphones',
  radio: 'radio',
  heart: 'heart',
  star: 'star',
  flame: 'fire',
  zap: 'flash',
  crown: 'crown',
  coffee: 'coffee',
  wine: 'glass-wine',
  dumbbell: 'dumbbell',
  bike: 'bike',
  globe: 'earth',
  users: 'account-group',
  'graduation-cap': 'school',
  'book-open': 'book-open-variant',
};

/** Campur warna hex dengan putih (0 = warna asli, 1 = putih) untuk latar pastel. */
function pastel(hex: string, putih: number) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#EEEEEE';
  const n = parseInt(m[1], 16);
  const mix = (c: number) => Math.round(c + (255 - c) * putih).toString(16).padStart(2, '0');
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}

/** Gaya chip: desain tulisan tangan untuk kategori awal, otomatis (dari warna tema + ikon admin) untuk kategori baru. */
function gayaKategori(k: { slug: string; ikon?: string; ticketAccent?: string }): Gaya {
  const bawaan = GAYA_BAWAAN[k.slug];
  if (bawaan) return bawaan;
  const warna = k.ticketAccent ?? '#0F766E';
  return { icon: IKON[(k.ikon ?? '').toLowerCase()] ?? 'tag-outline', tint: pastel(warna, 0.82), color: warna };
}

const LABEL: Record<string, string> = { 'stand-up-comedy': 'Stand-up' };

/**
 * Pintasan kategori: kotak membulat berwarna pastel + ikon, bisa digeser horizontal.
 * `activeSlug` (opsional) memberi cincin emas pada kategori yang sedang dipilih.
 */
export default function CategoryChips({ onSelect, activeSlug }: { onSelect: (slug: PageSlug) => void; activeSlug?: PageSlug }) {
  const { kategori } = useKategori();
  const items: { slug: PageSlug; label: string; def: Pick<KategoriDef, 'slug' | 'ikon' | 'ticketAccent'> | { slug: string } }[] = [
    { slug: 'semua', label: 'Semua', def: { slug: 'semua' } },
    ...kategori.map((k) => ({ slug: k.slug, label: LABEL[k.slug] ?? k.label, def: k })),
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {items.map((item) => (
        <Chip key={item.slug} def={item.def} label={item.label} active={activeSlug === item.slug} onPress={() => onSelect(item.slug)} />
      ))}
    </ScrollView>
  );
}

function Chip({ def, label, active, onPress }: { def: Parameters<typeof gayaKategori>[0]; label: string; active: boolean; onPress: () => void }) {
  const gaya = gayaKategori(def);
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
