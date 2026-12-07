import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import PaperTicket from '@/components/pembelian/paper-ticket';
import { BrandButton, DText, EmptyState, FlyerHero, Skeleton, StatusBadge } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { fetchMyOrders, formatRupiah, formatTanggal, getImageUrl, type Order } from '@/utils/api';
import { STATUS_LABEL, STATUS_TONE, statusOf, type StatusKey } from '@/utils/format';

type Filter = 'semua' | StatusKey;

const STATUS_ORDER: StatusKey[] = ['menunggu-pembayaran', 'menunggu-verifikasi', 'berhasil', 'ditolak', 'kedaluwarsa'];
const TAB_LABEL: Record<Filter, string> = {
  semua: 'Semua',
  'menunggu-pembayaran': 'Belum bayar',
  'menunggu-verifikasi': 'Diperiksa',
  berhasil: 'Berhasil',
  ditolak: 'Ditolak',
  kedaluwarsa: 'Kedaluwarsa',
};
const pad = (n: number) => String(n).padStart(2, '0');

export default function OrdersScreen() {
  const router = useRouter();
  const [isFocused, setIsFocused] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<Filter>('semua');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      setOrders(await fetchMyOrders());
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Riwayat pesanan gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    setIsFocused(true);
    void load();
    return () => setIsFocused(false);
  }, [load]));

  useEffect(() => {
    if (!isFocused || !orders.some((order) => order.status_bayar === 'pending')) return;
    const timer = setInterval(() => void load(), 15000);
    return () => clearInterval(timer);
  }, [isFocused, load, orders]);

  const counts = useMemo(() => {
    const result: Record<string, number> = { semua: orders.length };
    for (const order of orders) {
      const key = statusOf(order);
      result[key] = (result[key] ?? 0) + 1;
    }
    return result;
  }, [orders]);

  const { tiketBerhasil, totalBelanja } = useMemo(() => {
    let tiket = 0;
    let belanja = 0;
    for (const order of orders) {
      if (statusOf(order) !== 'berhasil') continue;
      tiket += order.jumlah;
      belanja += parseFloat(order.total_harga) || 0;
    }
    return { tiketBerhasil: tiket, totalBelanja: belanja };
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== 'semua' && statusOf(order) !== filter) return false;
      if (!q) return true;
      return [order.event?.nama_event, order.kode_tiket, order.kategori_tiket?.nama_kelas, `#${order.id}`]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q));
    });
  }, [filter, orders, query]);

  const tabs: Filter[] = ['semua', ...STATUS_ORDER.filter((key) => counts[key])];
  const ready = !loading && !error;

  function openOrder(order: Order) {
    router.push({ pathname: '/pembelian/[id]', params: { id: String(order.id) } });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        <FlyerHero
          kicker="Riwayat transaksi"
          title="Pesanan"
          stampLabel="Pembelian"
          stampValue={ready ? pad(orders.length) : '…'}
          tagline={ready && orders.length > 0 ? 'Semua tiket yang pernah kamu pesan, di satu tempat.' : 'Setiap transaksi akan tercatat di sini.'}
          blurb="Pantau status pembayaran, lanjutkan yang belum dibayar, dan buka QR tiket yang sudah lunas."
          ink="#FFFBF5"
          muted="rgba(255,251,245,0.74)"
          line="rgba(255,251,245,0.22)"
          stats={[
            { value: ready ? orders.length : '—', label: 'Transaksi' },
            { value: ready ? tiketBerhasil : '—', label: 'Tiket berhasil' },
            { value: ready ? formatRupiah(totalBelanja) : '—', label: 'Total belanja' },
          ]}
        />

        {error ? (
          <View style={{ marginTop: 22 }}>
            <ErrorBanner message={error} />
            <Pressable onPress={() => { setLoading(true); void load(true); }} style={styles.retry}><Text style={styles.retryText}>Coba lagi</Text></Pressable>
          </View>
        ) : null}

        {loading ? (
          <View style={{ gap: 16, marginTop: 26 }}>
            <Skeleton height={300} style={{ backgroundColor: 'rgba(255,251,245,0.12)' }} />
          </View>
        ) : orders.length === 0 ? (
          <View style={{ marginTop: 26 }}>
            <EmptyState
              dark
              icon="confirmation-number"
              title="Belum ada pembelian"
              text="Kamu belum pernah memesan tiket. Temukan konser favoritmu, dan setiap transaksi akan tercatat di sini."
              action={<BrandButton label="Cari konser" icon="arrow-forward" onPress={() => router.push('/(tabs)/explore')} />}
            />
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {tabs.map((key, index) => {
                const active = filter === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setFilter(key)}
                    style={[styles.tab, active && styles.tabActive]}>
                    <Text style={[styles.tabTop, active && { color: Brand.ink }]}>{pad(index)}</Text>
                    <DText weight="extra" style={[styles.tabLabel, active && { color: Brand.ink }]}>{TAB_LABEL[key]}</DText>
                    <Text style={[styles.tabCount, active && { color: Brand.ink }]}>{counts[key] ?? 0} transaksi</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.search}>
              <MaterialIcons name="search" size={20} color="rgba(255,251,245,0.7)" />
              <TextInput
                accessibilityLabel="Cari transaksi"
                value={query}
                onChangeText={setQuery}
                placeholder="Cari event atau kode booking"
                placeholderTextColor="rgba(255,251,245,0.5)"
                style={styles.searchInput}
              />
              {query ? (
                <Pressable accessibilityLabel="Hapus pencarian" hitSlop={8} onPress={() => setQuery('')}>
                  <MaterialIcons name="close" size={18} color="rgba(255,251,245,0.7)" />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.toolbarSub} accessibilityLiveRegion="polite">
              Menampilkan {visibleOrders.length} dari {orders.length} transaksi
            </Text>

            {visibleOrders.length === 0 ? (
              <EmptyState dark icon="search" title="Tidak ada yang cocok" text="Coba kata kunci lain atau ubah filter status." />
            ) : (
              <View style={{ gap: 26, marginTop: 8 }}>
                {visibleOrders.map((order, index) => (
                  <OrderTicket key={order.id} order={order} index={index} onPress={() => openOrder(order)} onPay={() => openOrder(order)} />
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function OrderTicket({ order, index, onPress, onPay }: { order: Order; index: number; onPress: () => void; onPay: () => void }) {
  const key = statusOf(order);
  const poster = getImageUrl(order.event?.poster ?? order.event?.image_url ?? order.event?.banner);
  const created = order.createdAt ?? order.created_at;

  return (
    <PaperTicket
      index={index}
      hole={Brand.orderBg}
      posterUrl={poster}
      title={order.event?.nama_event ?? 'Event'}
      dateIso={order.event?.tanggal}
      main={
        <Pressable accessibilityRole="button" onPress={onPress}>
          <View style={styles.statusRow}>
            <StatusBadge label={STATUS_LABEL[key]} tone={STATUS_TONE[key]} />
            {order.kode_tiket ? <Text style={styles.code}>{order.kode_tiket}</Text> : null}
          </View>
          <DText numberOfLines={2} style={styles.evTitle}>{order.event?.nama_event ?? 'Event tidak tersedia'}</DText>
          {order.event?.lokasi ? (
            <View style={styles.metaRow}>
              <MaterialIcons name="place" size={15} color={Brand.authPaperMuted} />
              <Text style={styles.metaText} numberOfLines={2}>{order.event.lokasi}</Text>
            </View>
          ) : null}
          <View style={styles.tags}>
            <Text style={styles.tag}>{order.kategori_tiket?.nama_kelas ?? 'Tiket'} × {order.jumlah}</Text>
            {created ? <Text style={styles.tag}>Dipesan {formatTanggal(created)}</Text> : null}
          </View>
        </Pressable>
      }
      stub={
        <View>
          <View style={styles.stubHead}>
            <Text style={styles.stubTitle}>TOTAL PEMBAYARAN</Text>
            <Text style={styles.stubCount}>{order.jumlah} tiket</Text>
          </View>
          <DText style={styles.total}>{formatRupiah(order.total_harga)}</DText>
          <View style={styles.actions}>
            <BrandButton
              compact
              tone="ghost"
              label={key === 'berhasil' ? 'Detail & tiket' : 'Detail'}
              onPress={onPress}
              style={{ flex: 1 }}
            />
            {key === 'menunggu-pembayaran' ? (
              <BrandButton compact tone="ink" label="Bayar" icon="arrow-forward" onPress={onPay} style={{ flex: 1 }} />
            ) : null}
          </View>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.orderBg },
  content: { paddingHorizontal: 16, paddingTop: 44, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center', flexGrow: 1 },
  retry: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: Brand.gold, fontSize: 13, fontWeight: '800' },
  tabs: { gap: 10, paddingTop: 26, paddingBottom: 16 },
  tab: { minWidth: 112, paddingVertical: 11, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(255,251,245,0.22)', gap: 2 },
  tabActive: { backgroundColor: Brand.gold, borderColor: Brand.gold },
  tabTop: { color: 'rgba(255,251,245,0.7)', fontSize: 11, fontWeight: '600', letterSpacing: 1.6 },
  tabLabel: { color: '#FFFBF5', fontSize: 22, lineHeight: 22 },
  tabCount: { color: 'rgba(255,251,245,0.7)', fontSize: 11.5 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,251,245,0.22)' },
  searchInput: { flex: 1, color: '#FFFBF5', fontSize: 14.5, paddingVertical: 0 },
  toolbarSub: { color: 'rgba(255,251,245,0.7)', fontSize: 12.5, marginTop: 12, marginBottom: 14 },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  code: { color: Brand.authPaperMuted, fontSize: 12.5, fontWeight: '700', letterSpacing: 1.2 },
  evTitle: { marginTop: 12, fontSize: 32, lineHeight: 30, color: Brand.authPaperInk },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 8 },
  metaText: { flex: 1, color: Brand.authPaperMuted, fontSize: 13.5, lineHeight: 19 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  tag: { paddingVertical: 4, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1.5, borderColor: Brand.authPaperLine, color: Brand.authPaperInk, fontSize: 12.5, fontWeight: '600', overflow: 'hidden' },
  stubHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  stubTitle: { color: Brand.authPaperMuted, fontSize: 11.5, fontWeight: '700', letterSpacing: 1.6 },
  stubCount: { color: Brand.authPaperMuted, fontSize: 12, fontWeight: '600' },
  total: { marginTop: 4, fontSize: 36, lineHeight: 36, color: Brand.authPaperInk },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
});