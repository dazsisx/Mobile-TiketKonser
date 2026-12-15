import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import VenueMap3D, { type VenueMap3DHandle } from '@/components/events/venue-map-3d';
import { Brand } from '@/constants/theme';
import { formatRupiah, type TicketCategory } from '@/utils/api';
import { buildSceneInput, generateVenue } from '@/utils/venueGenerator';

type Selection = { id: number; qty: number } | null;

/**
 * Venue 3D otomatis dari kategori tiket. Tidak ada denah 2D: kalau WebGL tidak
 * tersedia, pembeli memilih lewat daftar kelas di bawah.
 */
export default function VenueExplorer({
  tiers,
  selected,
  saleOpen,
  title,
  onSelect,
}: {
  tiers: TicketCategory[];
  selected: Selection;
  saleOpen: boolean;
  title?: string;
  onSelect: (tier: TicketCategory) => void;
}) {
  const mapRef = useRef<VenueMap3DHandle>(null);
  const [active, setActive] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const layout = useMemo(() => generateVenue(tiers), [tiers]);
  const input = useMemo(() => buildSceneInput(layout, tiers, selected, saleOpen, title ?? ''), [layout, tiers, selected, saleOpen, title]);

  const onEnter = useCallback((zoneId: string) => setActive(zoneId), []);
  const onOverview = useCallback(() => setActive(null), []);
  const unsupported = useCallback(() => setFailed(true), []);

  if (failed) {
    return (
      <View style={styles.fail}>
        <Text style={styles.failTitle}>Tampilan 3D tidak tersedia di perangkat ini</Text>
        <Text style={styles.failText}>Pilih kelas tiket dari daftar di bawah.</Text>
      </View>
    );
  }

  const zoneInfo = (ids: number[]) => {
    const ts = tiers.filter((t) => ids.includes(t.id));
    const sisa = ts.reduce((a, t) => a + Math.max(0, t.sisa_kuota ?? t.kuota - t.terjual), 0);
    const min = Math.min(...ts.map((t) => Number(t.harga) || 0));
    return sisa > 0 && saleOpen ? `${ts.length > 1 ? 'mulai ' : ''}${formatRupiah(min)} · sisa ${sisa}` : saleOpen ? 'habis' : 'ditutup';
  };
  const zone = layout.zones.find((z) => z.id === active);
  const zoneTiers = zone ? tiers.filter((t) => zone.tierIds.includes(t.id)) : [];

  return (
    <View style={{ gap: 12 }}>
      <VenueMap3D ref={mapRef} input={input} onEnterZone={onEnter} onOverview={onOverview} onUnsupported={unsupported} />

      {zone ? (
        <View style={styles.panel}>
          <View style={styles.panelHead}>
            <View style={[styles.dot, { backgroundColor: zone.fill }]} />
            <Text style={styles.panelTitle}>{zone.label}</Text>
            <Pressable accessibilityRole="button" onPress={() => mapRef.current?.exit()} hitSlop={8}>
              <Text style={styles.link}>Kembali ke denah</Text>
            </Pressable>
          </View>
          {zoneTiers.map((t) => {
            const sisa = Math.max(0, t.sisa_kuota ?? t.kuota - t.terjual);
            const ok = saleOpen && sisa > 0;
            const isSel = selected?.id === t.id;
            return (
              <View key={t.id} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowName}>{t.nama_kelas}</Text>
                  <Text style={styles.rowSub}>
                    {formatRupiah(t.harga)} · {ok ? `sisa ${sisa}` : saleOpen ? 'habis' : 'ditutup'}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={!ok || isSel}
                  onPress={() => onSelect(t)}
                  style={[styles.pick, isSel && styles.pickOn, !ok && { opacity: 0.4 }]}>
                  <Text style={[styles.pickText, isSel && { color: Brand.teal }]}>{isSel ? `Dipilih ×${selected?.qty}` : 'Pilih'}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : (
        <View style={styles.legend}>
          {layout.zones.map((z) => (
            <Pressable key={z.id} accessibilityRole="button" accessibilityLabel={`Lihat dari zona ${z.label}`} onPress={() => mapRef.current?.enterZone(z.id)} style={styles.chip}>
              <View style={[styles.dot, { backgroundColor: z.fill }]} />
              <View>
                <Text style={styles.chipText}>{z.label}</Text>
                <Text style={styles.chipSub}>{zoneInfo(z.tierIds)}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fail: { padding: 16, borderRadius: 14, backgroundColor: '#F3F4F6', gap: 4 },
  failTitle: { color: Brand.ink, fontWeight: '700', fontSize: 14 },
  failText: { color: Brand.gray, fontSize: 13 },
  panel: { borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', backgroundColor: '#FFFFFF', padding: 12, gap: 10 },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  panelTitle: { flex: 1, color: Brand.ink, fontWeight: '800', fontSize: 16 },
  link: { color: Brand.teal, fontWeight: '700', fontSize: 12.5 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  rowName: { color: Brand.ink, fontWeight: '700', fontSize: 14 },
  rowSub: { color: Brand.gray, fontSize: 12.5, marginTop: 2 },
  pick: { minHeight: 38, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: Brand.ink, justifyContent: 'center' },
  pickOn: { borderColor: Brand.teal, backgroundColor: '#ECFDF5' },
  pickText: { color: Brand.ink, fontWeight: '800', fontSize: 13 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, paddingVertical: 4, borderRadius: 14, backgroundColor: '#F3F4F6' },
  chipText: { color: Brand.ink, fontWeight: '700', fontSize: 12.5 },
  chipSub: { color: Brand.gray, fontSize: 11, marginTop: 1 },
});
