import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { Brand } from '@/constants/theme';
import type { KotaOption } from '@/utils/kota';

/** Pill kota (hanya kota yang punya acara), bisa digeser horizontal. */
export default function CityChips({ options, onSelect }: { options: KotaOption[]; onSelect: (slug: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {options.map((option) => (
        <Pressable
          key={option.slug}
          accessibilityRole="button"
          accessibilityLabel={`Acara di ${option.label}`}
          onPress={() => onSelect(option.slug)}
          style={styles.pill}>
          <MaterialIcons name="place" size={16} color={Brand.teal} />
          <Text style={styles.label}>{option.label}</Text>
          <Text style={styles.count}>{option.count}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 8 },
  pill: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Brand.border,
  },
  label: { fontSize: 13.5, fontWeight: '700', color: Brand.ink },
  count: { fontSize: 12, fontWeight: '600', color: Brand.grayLight },
});
