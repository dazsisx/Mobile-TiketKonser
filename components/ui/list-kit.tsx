import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Brand, Display } from '@/constants/theme';

/**
 * Potongan UI ringkas untuk layar daftar di HP (Wishlist, Pesanan):
 * header kecil, chip filter satu baris, dan thumbnail poster.
 */

/** Judul layar kecil + satu baris ringkasan. Tidak memakai hero besar. */
export function ScreenHeader({ title, subtitle, light = true }: { title: string; subtitle?: string; light?: boolean }) {
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" style={[styles.title, { color: light ? '#FFF8EA' : Brand.ink }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: light ? 'rgba(255,248,234,0.72)' : Brand.gray }]}>{subtitle}</Text> : null}
    </View>
  );
}

export type ChipItem<K extends string> = { key: K; label: string; count?: number };

/** Chip filter satu baris, bisa digeser ke samping. `bg` harus sama dengan latar layar (dipakai saat menempel di atas). */
export function FilterChips<K extends string>({
  items,
  value,
  onChange,
  bg,
}: {
  items: ChipItem<K>[];
  value: K;
  onChange: (key: K) => void;
  bg: string;
}) {
  return (
    <View style={{ backgroundColor: bg }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {items.map((item) => {
          const active = item.key === value;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(item.key)}
              style={[styles.chip, active && styles.chipActive]}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{item.label}</Text>
              {item.count !== undefined ? (
                <View style={[styles.chipCount, active && { backgroundColor: 'rgba(31,41,55,0.14)' }]}>
                  <Text style={[styles.chipCountText, active && { color: Brand.ink }]}>{item.count}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** Thumbnail poster kecil dengan label tanggal ringkas di pojok. */
export function PosterThumb({ uri, width, height, day, month }: { uri: string | null; width: number; height: number; day?: string; month?: string }) {
  return (
    <View style={[styles.thumb, { width, height }]}>
      {uri ? (
        <Image source={{ uri }} contentFit="cover" transition={150} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={styles.thumbEmpty}>
          <MaterialIcons name="confirmation-number" size={22} color="rgba(29,42,39,0.35)" />
        </View>
      )}
      {day ? (
        <View style={styles.thumbDate}>
          <Text style={styles.thumbDay}>{day}</Text>
          <Text style={styles.thumbMon}>{month}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
  title: { fontFamily: Display.black, textTransform: 'uppercase', fontSize: 34, lineHeight: 36, letterSpacing: 0.3 },
  subtitle: { marginTop: 2, fontSize: 13.5, lineHeight: 19 },
  chips: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  chip: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,248,234,0.26)',
  },
  chipActive: { backgroundColor: Brand.gold, borderColor: Brand.gold },
  chipText: { color: '#FFF8EA', fontSize: 13.5, fontWeight: '700' },
  chipTextActive: { color: Brand.ink },
  chipCount: { minWidth: 20, height: 20, paddingHorizontal: 6, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,248,234,0.16)' },
  chipCountText: { color: '#FFF8EA', fontSize: 11.5, fontWeight: '800' },
  thumb: { borderRadius: 14, overflow: 'hidden', backgroundColor: Brand.poster },
  thumbEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  thumbDate: { position: 'absolute', left: 6, top: 6, minWidth: 34, alignItems: 'center', paddingVertical: 3, paddingHorizontal: 5, borderRadius: 8, backgroundColor: 'rgba(255,251,245,0.94)' },
  thumbDay: { color: Brand.ink, fontSize: 15, lineHeight: 16, fontWeight: '900' },
  thumbMon: { color: Brand.gray, fontSize: 9.5, lineHeight: 11, fontWeight: '800', letterSpacing: 0.6 },
});
