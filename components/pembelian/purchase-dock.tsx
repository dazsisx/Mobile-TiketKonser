import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DText } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';

/** Bar bawah tetap: label kecil + nominal di kiri, tombol aksi di kanan. Dipakai detail event, pilih tiket, dan checkout. */
export default function PurchaseDock({ label, amount, children }: { label: string; amount: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.dock, { paddingBottom: 10 + insets.bottom }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={styles.label}>{label}</Text>
        <DText numberOfLines={1} style={styles.amount}>{amount}</DText>
      </View>
      <View style={{ minWidth: 150 }}>{children}</View>
    </View>
  );
}

/** Ruang kosong yang perlu disisakan di bawah ScrollView agar isi terakhir tidak tertutup dock. */
export const DOCK_SPACE = 92;

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: Brand.ink,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  label: { color: 'rgba(255,255,255,0.65)', fontSize: 10.5, fontWeight: '700', letterSpacing: 1.3 },
  amount: { color: '#FFFFFF', fontSize: 24, lineHeight: 26 },
});
