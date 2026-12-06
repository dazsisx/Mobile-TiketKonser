import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PurchaseHeader from '@/components/pembelian/purchase-header';
import { BrandButton, DText, EmptyState, SectionTitle, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { fetchEventById, formatRupiah, type EventItem, type TicketCategory } from '@/utils/api';
import VenueMap from '@/components/events/venue-map';
import { sisaOf } from '@/utils/format';
import { resolveLayout } from '@/utils/venueLayouts';

// Batas per pesanan; BE sendiri mengecek sisa kuota
const MAX_TICKETS_PER_ORDER = 5;
type Selection = { id: number; qty: number } | null;

const timeLabel = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`;
};

export default function TicketSelectionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Selection>(null);
  const [lastUpdated, setLastUpdated] = useState(timeLabel);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await fetchEventById(id);
      setEvent(data);
      setError('');
      setLastUpdated(timeLabel());
      // Stok bisa berubah: sesuaikan pilihan yang sudah ada
      setSelected((prev) => {
        if (!prev) return prev;
        const tier = data.kategori_tiket?.find((item) => item.id === prev.id);
        if (!tier) return null;
        const max = Math.min(MAX_TICKETS_PER_ORDER, sisaOf(tier));
        return max < 1 ? null : { id: prev.id, qty: Math.min(prev.qty, max) };
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Event gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const tiers = event?.kategori_tiket ?? [];
  const sortedTiers = [...tiers].sort((a, b) => parseFloat(a.harga) - parseFloat(b.harga));
  const saleOpen = event?.status === 'aktif';
  const selectedTier = tiers.find((tier) => tier.id === selected?.id) ?? null;
  const totalTickets = selectedTier && selected ? selected.qty : 0;
  const totalPrice = selectedTier ? parseFloat(selectedTier.harga) * totalTickets : 0;
  const maxQty = selectedTier ? Math.min(MAX_TICKETS_PER_ORDER, sisaOf(selectedTier)) : 0;
  const canContinue = totalTickets > 0 && saleOpen;

  function add(tier: TicketCategory) {
    const max = Math.min(MAX_TICKETS_PER_ORDER, sisaOf(tier));
    setSelected((prev) => {
      // Satu pesanan = satu kategori: memilih kategori lain menggantikan yang lama
      if (!prev || prev.id !== tier.id) return max >= 1 ? { id: tier.id, qty: 1 } : prev;
      return { id: tier.id, qty: Math.min(prev.qty + 1, max) };
    });
  }

  function remove(tier: TicketCategory) {
    setSelected((prev) => {
      if (!prev || prev.id !== tier.id) return prev;
      return prev.qty <= 1 ? null : { id: tier.id, qty: prev.qty - 1 };
    });
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/events/[id]', params: { id: String(id) } });
  }

  function next() {
    if (!selectedTier || totalTickets === 0 || !saleOpen) return;
    router.push({
      pathname: '/pembelian/checkout/[id]',
      params: { id: String(id), kategori: String(selectedTier.id), jumlah: String(totalTickets) },
    });
  }

  return (
    <View style={styles.page}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 + insets.bottom }}>
        <PurchaseHeader event={event} step={1} onBack={goBack} />

        <View style={styles.body}>
          {loading ? (
            <View style={{ gap: 14 }}>
              <Skeleton height={32} style={{ width: '50%' }} />
              <Skeleton height={96} />
              <Skeleton height={96} />
            </View>
          ) : error || !event ? (
            <View style={{ gap: 14 }}>
              <ErrorBanner message={error || 'Event tidak ditemukan.'} />
              <BrandButton label="Coba lagi" tone="ink" onPress={() => void load()} />
            </View>
          ) : (
            <>
              {!saleOpen ? (
                <View style={styles.notice} accessibilityRole="alert">
                  <MaterialIcons name="info-outline" size={18} color={Brand.goldDark} />
                  <Text style={styles.noticeText}>Penjualan tiket untuk event ini sedang tidak dibuka.</Text>
                </View>
              ) : null}

              <SectionTitle
                title="Pilih zona"
                hint={`Pilih satu kelas tiket per pesanan, maksimal ${MAX_TICKETS_PER_ORDER} tiket.`}
              />
              <View style={styles.refreshRow}>
                <Text style={styles.updated}>Pembaruan {lastUpdated}</Text>
                <Pressable accessibilityRole="button" disabled={refreshing} onPress={() => void load()} style={styles.refresh} hitSlop={8}>
                  <Text style={styles.refreshText}>{refreshing ? 'Memperbarui…' : 'Perbarui'}</Text>
                  <MaterialIcons name="refresh" size={16} color={Brand.teal} />
                </Pressable>
              </View>

              {tiers.length === 0 ? (
                <EmptyState icon="confirmation-number" title="Belum ada tiket" text="Belum ada kategori tiket untuk event ini." />
              ) : (
                <View style={{ marginTop: 6, gap: 12 }}>
                  <View style={styles.mapCard}>
                    <VenueMap layout={resolveLayout(event)} tiers={tiers} selected={selected} saleOpen={saleOpen} onSelect={add} />
                  </View>
                  <DText style={styles.listTitle}>Daftar kelas</DText>
                  {sortedTiers.map((tier) => {
                    const sisa = sisaOf(tier);
                    const habis = sisa === 0;
                    const persen = tier.kuota > 0 ? Math.min(100, (sisa / tier.kuota) * 100) : 0;
                    const tipis = !habis && persen <= 15;
                    const isSelected = selected?.id === tier.id;
                    return (
                      <View key={tier.id} style={[styles.tier, isSelected && styles.tierSelected, habis && { opacity: 0.55 }]}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: isSelected, disabled: habis || !saleOpen }}
                          disabled={habis || !saleOpen}
                          onPress={() => add(tier)}
                          style={styles.tierBtn}>
                          <View style={styles.tierTop}>
                            <Text style={styles.tierName}>{tier.nama_kelas}</Text>
                            <DText style={styles.tierPrice}>{habis ? 'Habis' : formatRupiah(tier.harga)}</DText>
                          </View>
                          <View style={styles.tierBar}>
                            <View style={styles.track}>
                              <View style={[styles.fill, { width: `${persen}%`, backgroundColor: tipis ? '#DC2626' : Brand.teal }]} />
                            </View>
                            <Text style={[styles.left, tipis && { color: '#B91C1C', fontWeight: '700' }]}>
                              {habis ? 'Habis terjual' : tipis ? `Tinggal ${sisa}` : `${sisa.toLocaleString('id-ID')} tersisa`}
                            </Text>
                          </View>
                        </Pressable>
                        {isSelected && selected ? (
                          <View style={styles.stepper}>
                            <Text style={styles.stepperLabel}>Jumlah tiket</Text>
                            <View style={styles.qty}>
                              <Pressable accessibilityLabel={`Kurangi ${tier.nama_kelas}`} onPress={() => remove(tier)} style={styles.qtyBtn}>
                                <MaterialIcons name="remove" size={18} color={Brand.ink} />
                              </Pressable>
                              <DText style={styles.qtyNum} accessibilityLiveRegion="polite">{selected.qty}</DText>
                              <Pressable
                                accessibilityLabel={`Tambah ${tier.nama_kelas}`}
                                disabled={selected.qty >= maxQty}
                                onPress={() => add(tier)}
                                style={[styles.qtyBtn, styles.qtyPlus, selected.qty >= maxQty && { opacity: 0.4 }]}>
                                <MaterialIcons name="add" size={18} color={Brand.ink} />
                              </Pressable>
                            </View>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      {/* bar total tetap di bawah */}
      <View style={[styles.dock, { paddingBottom: 12 + insets.bottom }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.dockLbl}>{`TOTAL ${totalTickets} TIKET`}</Text>
          <DText style={styles.dockAmt}>{formatRupiah(totalPrice)}</DText>
        </View>
        <View style={{ minWidth: 160 }}>
          <BrandButton label="Lanjutkan" icon="arrow-forward" disabled={!canContinue} onPress={next} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Brand.paper },
  body: { paddingHorizontal: 16, paddingTop: 28, gap: 6 },
  mapCard: { padding: 10, borderRadius: 16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF' },
  listTitle: { marginTop: 18, fontSize: 28, lineHeight: 28 },
  notice: { flexDirection: 'row', gap: 10, padding: 13, marginBottom: 18, borderRadius: 13, backgroundColor: '#FFFBEB', borderWidth: 1.5, borderColor: '#FDE68A' },
  noticeText: { flex: 1, color: Brand.goldDark, fontSize: 13.5, lineHeight: 19, fontWeight: '600' },
  refreshRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 6 },
  updated: { color: Brand.grayLight, fontSize: 12.5 },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36 },
  refreshText: { color: Brand.teal, fontSize: 13, fontWeight: '700' },
  tier: { borderRadius: 14, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  tierSelected: { borderColor: Brand.ink, borderWidth: 2 },
  tierBtn: { padding: 15, minHeight: 74 },
  tierTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  tierName: { flex: 1, color: Brand.ink, fontSize: 16, fontWeight: '700' },
  tierPrice: { fontSize: 26, lineHeight: 26 },
  tierBar: { marginTop: 11, flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 5, borderRadius: 5, backgroundColor: 'rgba(31,41,55,0.1)', overflow: 'hidden' },
  fill: { height: 5, borderRadius: 5 },
  left: { color: Brand.gray, fontSize: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingVertical: 11, borderTopWidth: 1.5, borderTopColor: Brand.line, borderStyle: 'dashed', backgroundColor: Brand.paper },
  stepperLabel: { color: Brand.ink, fontSize: 14, fontWeight: '600' },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  qtyBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF' },
  qtyPlus: { backgroundColor: Brand.gold, borderColor: Brand.gold },
  qtyNum: { minWidth: 26, textAlign: 'center', fontSize: 30, lineHeight: 30 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 12, backgroundColor: Brand.ink, elevation: 16, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: -6 } },
  dockLbl: { color: 'rgba(255,255,255,0.65)', fontSize: 10.5, fontWeight: '700', letterSpacing: 1.5 },
  dockAmt: { color: '#FFFFFF', fontSize: 28, lineHeight: 28 },
});
