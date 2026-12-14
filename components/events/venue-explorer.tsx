import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import VenueMap, { OffMapChips } from '@/components/events/venue-map';
import VenueMap3D from '@/components/events/venue-map-3d';
import { Brand } from '@/constants/theme';
import type { TicketCategory } from '@/utils/api';
import type { VenueLayout } from '@/utils/venueLayouts';
import { buildScene3DInput } from '@/utils/venueMapping';

type Selection = { id: number; qty: number } | null;

/** Denah 3D dipakai kalau kategori tiket 3 atau lebih; di bawah itu denah 2D. */
export const MIN_TIERS_FOR_3D = 3;

/**
 * Pemilih denah: 2D bila kategori < 3 (atau WebGL tidak tersedia), selain itu 3D
 * dengan tombol untuk pindah ke denah 2D.
 */
export default function VenueExplorer({
  layout,
  tiers,
  selected,
  saleOpen,
  title,
  onSelect,
}: {
  layout: VenueLayout;
  tiers: TicketCategory[];
  selected: Selection;
  saleOpen: boolean;
  title?: string;
  onSelect: (tier: TicketCategory) => void;
}) {
  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState('');
  const eligible = tiers.length >= MIN_TIERS_FOR_3D && !failed;
  const show3D = eligible && mode === '3d';

  const { input, mapping } = useMemo(() => buildScene3DInput(layout, tiers, selected, saleOpen, title ?? ''), [layout, tiers, selected, saleOpen, title]);

  const onPick = useCallback(
    (tierId: number | null) => {
      const tier = tiers.find((t) => t.id === tierId);
      if (!tier) return;
      const z = input.zones.find((x) => x.tierId === tier.id);
      if (!z?.available) {
        setNote(saleOpen ? `${tier.nama_kelas} sudah habis.` : 'Penjualan tiket sedang tidak dibuka.');
        return;
      }
      setNote('');
      if (selected?.id !== tier.id) onSelect(tier);
    },
    [tiers, input.zones, saleOpen, selected?.id, onSelect],
  );
  const unsupported = useCallback(() => setFailed(true), []);

  if (!show3D) {
    return (
      <View>
        {eligible ? <Toggle mode={mode} setMode={setMode} /> : null}
        <VenueMap layout={layout} tiers={tiers} selected={selected} saleOpen={saleOpen} onSelect={onSelect} />
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <Toggle mode={mode} setMode={setMode} />
      <VenueMap3D input={input} onPick={onPick} onUnsupported={unsupported} />
      {note ? <Text style={styles.note}>{note}</Text> : null}
      <OffMapChips offMap={mapping.offMap} selected={selected} saleOpen={saleOpen} onSelect={onSelect} />
    </View>
  );
}

function Toggle({ mode, setMode }: { mode: '3d' | '2d'; setMode: (m: '3d' | '2d') => void }) {
  return (
    <View style={styles.toggle} accessibilityRole="tablist">
      {(['3d', '2d'] as const).map((m) => (
        <Pressable key={m} accessibilityRole="tab" accessibilityState={{ selected: mode === m }} onPress={() => setMode(m)} style={[styles.seg, mode === m && styles.segOn]}>
          <Text style={[styles.segText, mode === m && styles.segTextOn]}>{m === '3d' ? 'Tampilan 3D' : 'Denah 2D'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { alignSelf: 'flex-start', flexDirection: 'row', padding: 3, marginBottom: 10, borderRadius: 999, backgroundColor: '#F3F4F6' },
  seg: { minHeight: 32, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 999 },
  segOn: { backgroundColor: Brand.ink },
  segText: { color: Brand.gray, fontSize: 12.5, fontWeight: '700' },
  segTextOn: { color: '#FFFFFF' },
  note: { color: '#B91C1C', fontSize: 12.5, fontWeight: '600' },
});
