import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { BrandButton, EmptyState, Skeleton, StatusBadge } from '@/components/ui/brand';
import { FilterChips, PosterThumb, ScreenHeader } from '@/components/ui/list-kit';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { Brand } from '@/constants/theme';
import { fetchMyOrders, formatRupiah, formatTanggal, getImageUrl, type Order } from '@/utils/api';
import { useNow } from '@/hooks/use-now';
import { potongTanggal, STATUS_LABEL, STATUS_TONE, formatSisaWaktu, refundInfo, sisaWaktuBayar, statusOf, type StatusKey } from '@/utils/format';

type Filter = 'semua' | StatusKey;

const STATUS_ORDER: StatusKey[] = ['menunggu-pembayaran', 'menunggu-verifikasi', 'berhasil', 'ditolak', 'dibatalkan', 'kedaluwarsa'];
const TAB_LABEL: Record<Filter, string> = {
  semua: 'Semua',
  'menunggu-pembayaran': 'Belum bayar',
  'menunggu-verifikasi': 'Diperiksa',
  berhasil: 'Berhasil',
  ditolak: 'Ditolak',
  dibatalkan: 'Dibatalkan',
  kedaluwarsa: 'Kedaluwarsa',
};

export default function OrdersScreen() {
  const bottomSpace = useTabBarSpace();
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

  // Detik berjalan hanya selama ada pesanan yang menunggu pembayaran dengan batas bayar.
  const hasCountdown = useMemo(() => orders.some((order) => sisaWaktuBayar(order, 0) !== null), [orders]);
  const now = useNow(hasCountdown && isFocused);
  // Batas sudah lewat di layar tapi BE belum menutup pesanan: status tetap dari BE, jadi cukup minta data terbaru lebih sering.
  const overdue = orders.some((order) => (sisaWaktuBayar(order, now) ?? 1) <= 0);

  // Refresh berkala selama ada pesanan pending (mekanisme polling yang sama dengan sebelumnya).
  useEffect(() => {
    if (!isFocused || !orders.some((order) => order.status_bayar === 'pending')) return;
    const timer = setInterval(() => void load(), overdue ? 5000 : 15000);
    return () => clearInterval(timer);
  }, [isFocused, load, orders, overdue]);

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
  const subtitle = !ready
    ? 'Riwayat transaksi'
    : orders.length === 0
      ? 'Setiap transaksi akan tercatat di sini'
      : `${orders.length} transaksi · ${tiketBerhasil} tiket berhasil · ${formatRupiah(totalBelanja)}`;

  function openOrder(order: Order) {
    router.push({ pathname: '/pembelian/[id]', params: { id: String(order.id) } });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        stickyHeaderIndices={[2]}
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Pesanan" subtitle={subtitle} />

        {ready && orders.length > 0 ? (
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
              <Pressable accessibilityLabel="Hapus pencarian" hitSlop={10} onPress={() => setQuery('')}>
                <MaterialIcons name="close" size={18} color="rgba(255,251,245,0.7)" />
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View />
        )}

        {ready && orders.length > 0 ? (
          <FilterChips<Filter>
            bg={Brand.orderBg}
            value={filter}
            onChange={setFilter}
            items={tabs.map((key) => ({ key, label: TAB_LABEL[key], count: counts[key] ?? 0 }))}
          />
        ) : (
          <View />
        )}

        <View style={styles.list}>
          {error ? (
            <View>
              <ErrorBanner message={error} />
              <Pressable onPress={() => { setLoading(true); void load(true); }} style={styles.retry}><Text style={styles.retryText}>Coba lagi</Text></Pressable>
            </View>
          ) : null}

          {loading ? (
            <>
              <Skeleton height={150} style={styles.skeleton} />
              <Skeleton height={150} style={styles.skeleton} />
            </>
          ) : !error && orders.length === 0 ? (
            <EmptyState
              dark
              icon="confirmation-number"
              title="Belum ada pembelian"
              text="Kamu belum pernah memesan tiket. Temukan konser favoritmu, dan setiap transaksi akan tercatat di sini."
              action={<BrandButton label="Cari konser" icon="arrow-forward" onPress={() => router.navigate('/(tabs)/explore')} />}
            />
          ) : !error && visibleOrders.length === 0 ? (
            <EmptyState dark icon="search" title="Tidak ada yang cocok" text="Coba kata kunci lain atau ubah filter status." />
          ) : (
            visibleOrders.map((order) => (
              <OrderCard key={order.id} order={order} now={now} onPress={() => openOrder(order)} />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function OrderCard({ order, now, onPress }: { order: Order; now: number; onPress: () => void }) {
  const key = statusOf(order);
  const sisa = key === 'menunggu-pembayaran' ? sisaWaktuBayar(order, now) : null;
  const refund = key === 'dibatalkan' ? refundInfo(order) : null;
  const poster = getImageUrl(order.event?.poster ?? order.event?.image_url ?? order.event?.banner);
  const created = order.createdAt ?? order.created_at;
  const tgl = order.event?.tanggal ? potongTanggal(order.event.tanggal) : null;
  const canPay = key === 'menunggu-pembayaran' && !(sisa !== null && sisa <= 0);
  const urgent = sisa !== null && sisa > 0 && sisa < 5 * 60000;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pesanan ${order.event?.nama_event ?? ''}, ${STATUS_LABEL[key]}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}>
      <View style={styles.row}>
        <PosterThumb uri={poster} width={72} height={92} day={tgl?.hari} month={tgl?.bulan} />
        <View style={styles.info}>
          <View style={styles.topRow}>
            <StatusBadge label={STATUS_LABEL[key]} tone={STATUS_TONE[key]} />
            {order.kode_tiket ? <Text numberOfLines={1} style={styles.code}>{order.kode_tiket}</Text> : null}
          </View>
          <Text numberOfLines={2} style={styles.title}>{order.event?.nama_event ?? 'Event tidak tersedia'}</Text>
          <Text numberOfLines={1} style={styles.meta}>
            {order.kategori_tiket?.nama_kelas ?? 'Tiket'} × {order.jumlah}
            {created ? ` · ${formatTanggal(created)}` : ''}
          </Text>
        </View>
      </View>

      {sisa !== null && sisa > 0 ? (
        <View style={[styles.timer, urgent && styles.timerUrgent]} accessibilityRole="timer" accessibilityLabel={`Sisa waktu pembayaran ${formatSisaWaktu(sisa)}`}>
          <MaterialIcons name="schedule" size={15} color={urgent ? '#9B1C1C' : '#6B4300'} />
          <Text style={[styles.timerText, urgent && { color: '#9B1C1C' }]}>Bayar dalam {formatSisaWaktu(sisa)}</Text>
        </View>
      ) : null}
      {sisa !== null && sisa <= 0 ? <Text style={styles.expiring}>Batas waktu pembayaran habis. Memeriksa status terbaru…</Text> : null}
      {refund ? (
        <View style={styles.refund}>
          <StatusBadge tone={refund.tone} label={refund.label} />
          <Text style={styles.refundText}>{refund.text}</Text>
        </View>
      ) : null}

      <View style={styles.footer}>
        <View>
          <Text style={styles.from}>Total</Text>
          <Text style={styles.price}>{formatRupiah(order.total_harga)}</Text>
        </View>
        {canPay ? (
          <BrandButton compact tone="gold" label="Bayar" onPress={onPress} />
        ) : (
          <View style={styles.more}>
            <Text style={styles.moreText}>{key === 'berhasil' ? 'Lihat tiket' : 'Detail'}</Text>
            <MaterialIcons name="chevron-right" size={20} color={Brand.teal} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.orderBg },
  list: { paddingHorizontal: 16, paddingTop: 6, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
  skeleton: { backgroundColor: 'rgba(255,251,245,0.12)', borderRadius: 18 },
  retry: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: Brand.gold, fontSize: 13, fontWeight: '800' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, marginHorizontal: 16, marginBottom: 4, paddingHorizontal: 14, borderRadius: 14, backgroundColor: 'rgba(255,251,245,0.08)' },
  searchInput: { flex: 1, color: '#FFFBF5', fontSize: 14.5, paddingVertical: 0 },
  card: { padding: 12, borderRadius: 20, backgroundColor: Brand.authPaper, gap: 10 },
  row: { flexDirection: 'row', gap: 12 },
  info: { flex: 1 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  code: { flexShrink: 1, color: Brand.authPaperMuted, fontSize: 11.5, fontWeight: '700', letterSpacing: 0.8 },
  title: { marginTop: 6, color: Brand.authPaperInk, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  meta: { marginTop: 4, color: Brand.authPaperMuted, fontSize: 12.5 },
  timer: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 11, borderRadius: 999, backgroundColor: '#FBE6B8' },
  timerUrgent: { backgroundColor: '#FDE2E0' },
  timerText: { color: '#6B4300', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  expiring: { color: Brand.authPaperMuted, fontSize: 12.5, lineHeight: 18 },
  refund: { gap: 6, alignItems: 'flex-start' },
  refundText: { color: Brand.authPaperMuted, fontSize: 12.5, lineHeight: 18 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: Brand.authPaperLine },
  from: { color: Brand.authPaperMuted, fontSize: 11.5, fontWeight: '600' },
  price: { color: Brand.authPaperInk, fontSize: 18, lineHeight: 22, fontWeight: '900' },
  more: { flexDirection: 'row', alignItems: 'center' },
  moreText: { color: Brand.teal, fontSize: 13.5, fontWeight: '700' },
});
