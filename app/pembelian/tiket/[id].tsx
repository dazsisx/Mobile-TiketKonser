import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PurchaseHeader from '@/components/pembelian/purchase-header';
import PurchaseDock, { DOCK_SPACE } from '@/components/pembelian/purchase-dock';
import { BrandButton, DText, EmptyState, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { fetchEventById, formatRupiah, type EventItem, type TicketCategory } from '@/utils/api';
import VenueExplorer from '@/components/events/venue-explorer';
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
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: DOCK_SPACE + insets.bottom }}>
        <PurchaseHeader event={event} step={1} onBack={goBack} />

        <View style={styles.body}>
          {loading ? (
            <View style={{ gap: 12 }}>
              <Skeleton height={26} style={{ width: '45%' }} />
              <Skeleton height={150} />
              <Skeleton height={72} />
              <Skeleton height={72} />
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

              <View style={styles.headRow}>
                <View style={{ flex: 1 }}>
                  <DText style={styles.heading}>Pilih zona</DText>
                  <Text style={styles.hint}>{`Satu kelas per pesanan, maks. ${MAX_TICKETS_PER_ORDER} tiket · ${lastUpdated}`}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Perbarui stok tiket" disabled={refreshing} onPress={() => void load()} style={[styles.refresh, refreshing && { opacity: 0.5 }]} hitSlop={6}>
                  <MaterialIcons name="refresh" size={20} color={Brand.teal} />
                </Pressable>
              </View>

              {tiers.length === 0 ? (
                <EmptyState icon="confirmation-number" title="Belum ada tiket" text="Belum ada kategori tiket untuk event ini." />
              ) : (
                <View style={{ gap: 10 }}>
                  <View style={styles.mapCard}>
                    <VenueExplorer layout={resolveLayout(event)} tiers={tiers} selected={selected} saleOpen={saleOpen} title={event.nama_event} onSelect={add} />
                  </View>
                  <Text style={styles.listLabel}>KELAS TIKET</Text>
                  {sortedTiers.map((tier) => {
                    const sisa = sisaOf(tier);
                    const habis = sisa === 0;
                    const persen = tier.kuota > 0 ? Math.min(100, (sisa / tier.kuota) * 100) : 0;
                    const tipis = !habis && persen <= 15;
                    const isSelected = selected?.id === tier.id;
                    return (
                      <View key={tier.id} style={[styles.tier, isSelected && styles.tierSelected, habis && { opacity: 0.5 }]}>
                        <Pressable
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSelected, disabled: habis || !saleOpen }}
                          disabled={habis || !saleOpen}
                          onPress={() => (isSelected ? undefined : add(tier))}
                          style={styles.tierBtn}>
                          <View style={[styles.radio, isSelected && styles.radioOn]}>
                            {isSelected ? <MaterialIcons name="check" size={14} color={Brand.ink} /> : null}
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text numberOfLines={1} style={styles.tierName}>{tier.nama_kelas}</Text>
                            <View style={styles.tierBar}>
                              <View style={styles.track}>
                                <View style={[styles.fill, { width: `${persen}%`, backgroundColor: tipis ? '#DC2626' : Brand.teal }]} />
                              </View>
                              <Text style={[styles.left, tipis && { color: '#B91C1C', fontWeight: '700' }]}>
                                {habis ? 'Habis' : tipis ? `Tinggal ${sisa}` : `${sisa.toLocaleString('id-ID')} sisa`}
                              </Text>
                            </View>
                          </View>
                          <DText style={styles.tierPrice}>{habis ? 'Habis' : formatRupiah(tier.harga)}</DText>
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

      <PurchaseDock label={totalTickets ? `TOTAL ${totalTickets} TIKET` : 'BELUM ADA TIKET'} amount={formatRupiah(totalPrice)}>
        <BrandButton label="Lanjutkan" icon="arrow-forward" disabled={!canContinue} onPress={next} />
      </PurchaseDock>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Brand.paper },
  body: { paddingHorizontal: 16, paddingTop: 18 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  heading: { fontSize: 24, lineHeight: 25 },
  hint: { marginTop: 3, color: Brand.gray, fontSize: 12.5 },
  refresh: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF' },
  mapCard: { padding: 6, borderRadius: 16, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF' },
  listLabel: { marginTop: 8, color: Brand.gray, fontSize: 11, fontWeight: '700', letterSpacing: 1.6 },
  notice: { flexDirection: 'row', gap: 10, padding: 12, marginBottom: 14, borderRadius: 13, backgroundColor: '#FFFBEB', borderWidth: 1.5, borderColor: '#FDE68A' },
  noticeText: { flex: 1, color: Brand.goldDark, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  tier: { borderRadius: 14, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  tierSelected: { borderColor: Brand.ink, borderWidth: 2 },
  tierBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 64 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: Brand.grayLight, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: Brand.gold, borderColor: Brand.gold },
  tierName: { color: Brand.ink, fontSize: 15, fontWeight: '700' },
  tierPrice: { fontSize: 20, lineHeight: 22 },
  tierBar: { marginTop: 7, flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, maxWidth: 110, height: 4, borderRadius: 4, backgroundColor: 'rgba(31,41,55,0.1)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 4 },
  left: { color: Brand.gray, fontSize: 11.5 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 9, borderTopWidth: 1.5, borderTopColor: Brand.line, borderStyle: 'dashed', backgroundColor: Brand.paper },
  stepperLabel: { color: Brand.ink, fontSize: 13.5, fontWeight: '600' },
  qty: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  qtyBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF' },
  qtyPlus: { backgroundColor: Brand.gold, borderColor: Brand.gold },
  qtyNum: { minWidth: 24, textAlign: 'center', fontSize: 26, lineHeight: 28 },
});
