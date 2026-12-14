import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/constants/theme';
import { KATEGORI, type PageSlug } from '@/utils/kategori';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

const IKON: Record<PageSlug, IconName> = {
  semua: 'apps',
  konser: 'mic',
  festival: 'celebration',
  'musik-live': 'library-music',
  akustik: 'queue-music',
  'stand-up-comedy': 'theater-comedy',
  'fan-meeting': 'groups',
  teater: 'theaters',
  olahraga: 'sports-soccer',
  workshop: 'handyman',
  seminar: 'school',
  pameran: 'museum',
  kuliner: 'restaurant',
};

/**
 * Pintasan kategori: lingkaran berikon + label, bisa digeser horizontal.
 * Warna lingkaran memakai tema tiap kategori (sama dengan halaman kategorinya).
 */
export default function CategoryChips({ onSelect }: { onSelect: (slug: PageSlug) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      <Chip label="Semua" icon={IKON.semua} bg={Brand.ink} fg={Brand.gold} onPress={() => onSelect('semua')} />
      {KATEGORI.map((kategori) => (
        <Chip
          key={kategori.slug}
          label={kategori.label}
          icon={IKON[kategori.slug]}
          bg={kategori.theme.bg}
          fg={kategori.theme.accent}
          onPress={() => onSelect(kategori.slug)}
        />
      ))}
    </ScrollView>
  );
}

function Chip({ label, icon, bg, fg, onPress }: { label: string; icon: IconName; bg: string; fg: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Kategori ${label}`} onPress={onPress} style={styles.chip}>
      <View style={[styles.circle, { backgroundColor: bg }]}>
        <MaterialIcons name={icon} size={26} color={fg} />
      </View>
      <Text numberOfLines={2} style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 10, paddingVertical: 2 },
  chip: { width: 68, alignItems: 'center' },
  circle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  label: { marginTop: 7, fontSize: 11.5, lineHeight: 14, fontWeight: '600', color: Brand.ink, textAlign: 'center' },
});
