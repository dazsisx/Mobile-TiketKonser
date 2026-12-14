import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DText } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';

/** Judul section satu baris: judul di kiri, "Lihat semua ›" di kanan. */
export default function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  return (
    <View style={styles.row}>
      <DText numberOfLines={1} style={styles.title}>{title}</DText>
      {onSeeAll ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Lihat semua ${title}`} onPress={onSeeAll} hitSlop={8} style={styles.link}>
          <Text style={styles.linkText}>Lihat semua</Text>
          <MaterialIcons name="chevron-right" size={18} color={Brand.teal} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 16 },
  title: { flex: 1, fontSize: 25, lineHeight: 28 },
  link: { flexDirection: 'row', alignItems: 'center' },
  linkText: { color: Brand.teal, fontSize: 13, fontWeight: '700' },
});
