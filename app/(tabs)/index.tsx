import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import HomeBanner from '@/components/events/home-banner';
import CategoryChips from '@/components/home/category-chips';
import CityChips from '@/components/home/city-chips';
import { ListRow, RailCard } from '@/components/home/event-tiles';
import HomeHeader from '@/components/home/home-header';
import SectionHeader from '@/components/home/section-header';
import { EmptyState, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useWishlist } from '@/hooks/use-wishlist';
import { fetchEvents, type EventItem } from '@/utils/api';
import { totalTerjual } from '@/utils/format';
import { cocokKata } from '@/utils/jelajah';
import { tampilPublik, type PageSlug } from '@/utils/kategori';
import { kotaOptions } from '@/utils/kota';

const MAX_CONTENT = 720;
const GUTTER = 16;
const RAIL_GAP = 12;
const DAY_MS = 24 * 3600 * 1000;

export default function HomeScreen() {
  const bottomSpace = useTabBarSpace();
  const router = useRouter();
  const { user, startupError } = useAuth();
  const wishlist = useWishlist();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  // Pencarian di Beranda: null = tidak sedang mencari, string = kata kunci yang dikirim (boleh kosong).
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  // Waktu acuan "Minggu ini": diambil saat data dimuat, bukan saat render.
  const [loadedAt, setLoadedAt] = useState(0);

  const loadEvents = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else if (!events.length) setLoading(true);
    try {
      const result = await fetchEvents();
      setEvents(result.filter(tampilPublik));
      setLoadedAt(Date.now());
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Event gagal dimuat.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [events.length]);

  useFocusEffect(useCallback(() => {
    void loadEvents();
  }, [loadEvents]));

  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, MAX_CONTENT);
  // Kartu rail ±43% lebar konten (maks. 200) supaya kartu berikutnya mengintip.
  const railCard = Math.min(Math.round(contentWidth * 0.43), 200);

  // Teratas = terlaris (jatuh ke tanggal terdekat bila belum ada penjualan), Terbaru = id terbesar,
  // Minggu ini = acara aktif 7 hari ke depan, Untuk kamu = acara lain yang belum tampil di Teratas.
  const { banners, topEvents, newestEvents, weekEvents, cities, otherEvents } = useMemo(() => {
    const now = loadedAt;
    const top = [...events]
      .sort((a, b) => totalTerjual(b) - totalTerjual(a) || new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime())
      .slice(0, 8);
    const topIds = new Set(top.map((event) => event.id));
    return {
      banners: events.slice(0, 6),
      topEvents: top,
      newestEvents: [...events].sort((a, b) => b.id - a.id).slice(0, 5),
      weekEvents: events
        .filter((event) => {
          const time = new Date(event.tanggal).getTime();
          return event.status === 'aktif' && time >= now - 6 * 3600 * 1000 && time <= now + 7 * DAY_MS;
        })
        .sort((a, b) => new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime())
        .slice(0, 8),
      cities: kotaOptions(events).slice(0, 10),
      otherEvents: events.filter((event) => !topIds.has(event.id)).slice(0, 8),
    };
  }, [events, loadedAt]);
  const topAdaPenjualan = topEvents.some((event) => totalTerjual(event) > 0);

  // Semua jalur ke Jelajah membawa slug/kota/q lengkap + `ts`, supaya filter lama di Jelajah ikut diganti.
  function openJelajah(filter: { slug?: PageSlug; kota?: string; q?: string } = {}) {
    router.navigate({
      pathname: '/(tabs)/explore',
      params: { slug: filter.slug ?? 'semua', kota: filter.kota ?? '', q: filter.q ?? '', ts: String(Date.now()) },
    });
  }

  function openSemua() {
    openJelajah();
  }

  function openKategori(slug: PageSlug) {
    openJelajah({ slug });
  }

  function openKota(kota: string) {
    openJelajah({ kota });
  }

  function openEvent(event: EventItem) {
    router.push({ pathname: '/events/[id]', params: { id: String(event.id) } });
  }

  function search(q: string) {
    setSubmittedQuery(q);
  }

  function clearSearch() {
    setSubmittedQuery(null);
  }

  const searchResults = useMemo(
    () => (submittedQuery ? events.filter((event) => cocokKata(event, submittedQuery)) : []),
    [events, submittedQuery]
  );

  function favoriteProps(event: EventItem) {
    return {
      favorite: wishlist.ids.includes(event.id),
      favoriteBusy: wishlist.busyId === event.id,
      onFavorite: () => void wishlist.toggle(event.id),
    };
  }

  function rail(list: EventItem[], ranked = false) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
        snapToInterval={railCard + RAIL_GAP}
        decelerationRate="fast">
        {list.map((event, index) => (
          <RailCard
            key={event.id}
            event={event}
            width={railCard}
            rank={ranked ? index + 1 : undefined}
            onPress={() => openEvent(event)}
            {...favoriteProps(event)}
          />
        ))}
      </ScrollView>
    );
  }

  function refresh() {
    void loadEvents(true);
    void wishlist.reload();
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        <HomeHeader
          nama={user?.nama}
          avatarUrl={user?.avatar_url}
          onSearch={search}
          onClear={clearSearch}
          onWishlist={() => router.push('/(tabs)/wishlist')}
          onProfile={() => router.push('/(tabs)/profile')}
        />

        {startupError ? (
          <View style={[styles.pad, styles.banner]}>
            <ErrorBanner message={`Sesi tersimpan, tetapi belum dapat diperiksa: ${startupError}`} />
          </View>
        ) : null}
        {error ? (
          <View style={[styles.pad, styles.banner]}>
            <ErrorBanner message={error} />
            <Pressable onPress={() => void loadEvents(true)} style={styles.retry}>
              <Text style={styles.retryText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : null}
        {wishlist.error ? (
          <View style={[styles.pad, styles.banner]}>
            <ErrorBanner message={wishlist.error} />
          </View>
        ) : null}

        {submittedQuery !== null ? (
          <View style={[styles.pad, styles.block]}>
            {loading ? (
              <Skeleton height={120} />
            ) : submittedQuery === '' ? (
              <EmptyState icon="search-off" title="Tidak ada hasil pencarian" text="Ketik kata kunci (nama event, artis, atau kota) lalu tekan cari." />
            ) : searchResults.length ? (
              <>
                <Text style={styles.resultCount}>{`${searchResults.length} hasil untuk “${submittedQuery}”`}</Text>
                <View style={styles.list}>
                  {searchResults.map((event) => (
                    <ListRow key={event.id} event={event} onPress={() => openEvent(event)} {...favoriteProps(event)} />
                  ))}
                </View>
              </>
            ) : (
              <EmptyState icon="search-off" title="Tidak ada hasil pencarian" text={`Tidak ada event yang cocok dengan “${submittedQuery}”. Coba kata kunci lain.`} />
            )}
          </View>
        ) : null}

        {submittedQuery !== null ? null : (
        <>
        <View style={styles.block}>
          <CategoryChips onSelect={openKategori} />
        </View>

        {loading ? (
          <View style={[styles.pad, { gap: 14, marginTop: 20 }]}>
            <Skeleton height={176} style={{ borderRadius: 18 }} />
            <Skeleton height={26} style={{ width: '45%', marginTop: 12 }} />
            <Skeleton height={150} />
          </View>
        ) : (
          <>
            <View style={styles.block}>
              {banners.length ? (
                <HomeBanner events={banners} onOpen={openEvent} contentWidth={contentWidth} />
              ) : (
                <View style={styles.pad}>
                  <EmptyState icon="event-busy" title="Belum ada event" text="Acara baru akan muncul di sini. Tarik layar ke bawah untuk memuat ulang." />
                </View>
              )}
            </View>

            {topEvents.length ? (
              <View style={styles.section}>
                <SectionHeader title="Event Teratas" onSeeAll={openSemua} />
                <Text style={styles.hint}>{topAdaPenjualan ? 'Tiket paling laris saat ini' : 'Acara yang akan segera hadir'}</Text>
                {rail(topEvents, true)}
              </View>
            ) : null}

            {newestEvents.length ? (
              <View style={styles.section}>
                <SectionHeader title="Event Terbaru" onSeeAll={openSemua} />
                <View style={[styles.list, styles.pad]}>
                  {newestEvents.map((event) => (
                    <ListRow key={event.id} event={event} onPress={() => openEvent(event)} {...favoriteProps(event)} />
                  ))}
                </View>
              </View>
            ) : null}

            {weekEvents.length ? (
              <View style={styles.section}>
                <SectionHeader title="Minggu Ini" onSeeAll={openSemua} />
                <Text style={styles.hint}>Acara dalam 7 hari ke depan</Text>
                {rail(weekEvents)}
              </View>
            ) : null}

            {cities.length ? (
              <View style={styles.section}>
                <SectionHeader title="Cari per Kota" />
                <View style={{ marginTop: 14 }}>
                  <CityChips options={cities} onSelect={openKota} />
                </View>
              </View>
            ) : null}

            {otherEvents.length ? (
              <View style={styles.section}>
                <SectionHeader title="Untuk Kamu" onSeeAll={openSemua} />
                {rail(otherEvents)}
              </View>
            ) : null}
          </>
        )}
        </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.paper },
  content: { paddingBottom: 120, width: '100%', maxWidth: MAX_CONTENT, alignSelf: 'center', flexGrow: 1 },
  pad: { paddingHorizontal: GUTTER },
  banner: { marginTop: 12 },
  block: { marginTop: 18 },
  section: { marginTop: 28 },
  resultCount: { fontSize: 13, fontWeight: '700', color: Brand.gray },
  hint: { marginTop: 2, paddingHorizontal: GUTTER, fontSize: 12.5, color: Brand.gray },
  rail: { paddingHorizontal: GUTTER, gap: RAIL_GAP, paddingTop: 14 },
  list: { marginTop: 14, gap: 10 },
  retry: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: Brand.teal, fontSize: 13, fontWeight: '800' },
});
