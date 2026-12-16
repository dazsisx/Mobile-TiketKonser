import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { BrandButton, EmptyState, Skeleton, StatusBadge } from '@/components/ui/brand';
import { FilterChips, PosterThumb, ScreenHeader } from '@/components/ui/list-kit';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { Brand } from '@/constants/theme';
import { fetchWishlist, formatRupiah, getImageUrl, removeFromWishlist, type EventItem } from '@/utils/api';
import { formatJamWib, formatTanggalSingkat, ketersediaan, potongTanggal, rentangHarga } from '@/utils/format';

type Filter = 'semua' | 'bisa';

export default function WishlistScreen() {
  const bottomSpace = useTabBarSpace();
  const router = useRouter();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [filter, setFilter] = useState<Filter>('semua');

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      setEvents(await fetchWishlist());
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Wishlist gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  async function remove(event: EventItem) {
    setRemovingId(event.id);
    setError('');
    try {
      await removeFromWishlist(event.id);
      setEvents((current) => current.filter((item) => item.id !== event.id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Event gagal dihapus dari wishlist.');
    } finally {
      setRemovingId(null);
    }
  }

  function openEvent(event: EventItem) {
    router.push({ pathname: '/events/[id]', params: { id: String(event.id) } });
  }

  const buyable = useMemo(() => events.filter((event) => ketersediaan(event).bisaBeli), [events]);
  const list = filter === 'bisa' ? buyable : events;
  const ready = !loading && !error;
  const subtitle = !ready ? 'Event yang kamu simpan' : events.length === 0 ? 'Simpan event favoritmu di sini' : `${events.length} event disimpan`;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        stickyHeaderIndices={[1]}
        contentContainerStyle={{ paddingBottom: bottomSpace }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        <ScreenHeader title="Wishlist" subtitle={subtitle} />

        {ready && events.length > 0 ? (
          <FilterChips<Filter>
            bg={Brand.wishlistBg}
            value={filter}
            onChange={setFilter}
            items={[
              { key: 'semua', label: 'Semua', count: events.length },
              { key: 'bisa', label: 'Bisa dibeli', count: buyable.length },
            ]}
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
          ) : !error && events.length === 0 ? (
            <EmptyState
              dark
              icon="favorite-border"
              title="Wishlist masih kosong"
              text="Tekan ikon hati pada event yang kamu suka, dan event itu akan tersimpan di sini."
              action={<BrandButton label="Jelajahi event" icon="arrow-forward" onPress={() => router.navigate('/(tabs)/explore')} />}
            />
          ) : !error && list.length === 0 ? (
            <EmptyState dark icon="search" title="Tidak ada yang cocok" text="Belum ada event di wishlist yang bisa dibeli saat ini." />
          ) : (
            list.map((event) => {
              const { bisaBeli, label } = ketersediaan(event);
              const jam = formatJamWib(event.tanggal);
              const range = rentangHarga(event);
              const tgl = potongTanggal(event.tanggal);
              const place = event.artis?.nama ? `${event.artis.nama} · ${event.lokasi}` : event.lokasi;
              return (
                <Pressable
                  key={event.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Buka ${event.nama_event}`}
                  onPress={() => openEvent(event)}
                  style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }, removingId === event.id && { opacity: 0.5 }]}>
                  <View style={styles.row}>
                    <PosterThumb
                      uri={getImageUrl(event.poster ?? event.image_url ?? event.banner)}
                      width={88}
                      height={116}
                      day={tgl.hari}
                      month={tgl.bulan}
                    />
                    <View style={styles.info}>
                      <View style={styles.topRow}>
                        <StatusBadge label={label} tone={bisaBeli ? 'ok' : 'off'} />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Hapus ${event.nama_event} dari wishlist`}
                          disabled={removingId === event.id}
                          hitSlop={6}
                          onPress={() => void remove(event)}
                          style={styles.heart}>
                          <MaterialIcons name="favorite" size={20} color="#E11D48" />
                        </Pressable>
                      </View>
                      <Text numberOfLines={2} style={styles.title}>{event.nama_event}</Text>
                      <View style={styles.metaRow}>
                        <MaterialIcons name="event" size={14} color={Brand.authPaperMuted} />
                        <Text numberOfLines={1} style={styles.meta}>{formatTanggalSingkat(event.tanggal)}{jam ? ` · ${jam}` : ''}</Text>
                      </View>
                      <View style={styles.metaRow}>
                        <MaterialIcons name="place" size={14} color={Brand.authPaperMuted} />
                        <Text numberOfLines={1} style={styles.meta}>{place}</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.footer}>
                    <View>
                      <Text style={styles.from}>{range && range.min !== range.max ? 'Mulai dari' : 'Harga'}</Text>
                      <Text style={styles.price}>{range ? formatRupiah(range.min) : '—'}</Text>
                    </View>
                    {bisaBeli ? (
                      <BrandButton
                        compact
                        tone="gold"
                        label="Beli tiket"
                        onPress={() => router.push({ pathname: '/pembelian/tiket/[id]', params: { id: String(event.id) } })}
                      />
                    ) : (
                      <Text style={styles.closed}>Lihat detail</Text>
                    )}
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.wishlistBg },
  list: { paddingHorizontal: 16, paddingTop: 6, gap: 12, width: '100%', maxWidth: 720, alignSelf: 'center' },
  skeleton: { backgroundColor: 'rgba(255,248,234,0.12)', borderRadius: 18 },
  retry: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: Brand.gold, fontSize: 13, fontWeight: '800' },
  card: { padding: 12, borderRadius: 20, backgroundColor: Brand.authPaper, gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  info: { flex: 1, minHeight: 116 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heart: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  title: { marginTop: 6, color: Brand.authPaperInk, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 5 },
  meta: { flex: 1, color: Brand.authPaperMuted, fontSize: 12.5 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: Brand.authPaperLine },
  from: { color: Brand.authPaperMuted, fontSize: 11.5, fontWeight: '600' },
  price: { color: Brand.authPaperInk, fontSize: 18, lineHeight: 22, fontWeight: '900' },
  closed: { color: Brand.teal, fontSize: 13.5, fontWeight: '700' },
});
