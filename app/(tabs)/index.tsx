import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import HomeBanner from '@/components/events/home-banner';
import { DText, Kicker, PosterCard, Ribbon, SectionTitle, Skeleton } from '@/components/ui/brand';
import { BrandLogo, ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useAuth } from '@/contexts/AuthContext';
import { fetchEvents, type EventItem } from '@/utils/api';
import { totalTerjual } from '@/utils/format';
import { KATEGORI_LABEL, PAGE_KATEGORI, tampilPublik } from '@/utils/kategori';

export default function HomeScreen() {
  const bottomSpace = useTabBarSpace();
  const router = useRouter();
  const { user, startupError } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadEvents = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else if (!events.length) setLoading(true);
    try {
      const result = await fetchEvents();
      setEvents(result.filter(tampilPublik));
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
  const gutter = 16;
  const railCard = Math.round((width - gutter * 2) * 0.6);
  const gridCard = Math.floor((width - gutter * 2 - 14) / 2);

  // Sama dengan landing FE: Teratas = terlaris (jatuh ke tanggal terdekat bila belum ada penjualan),
  // Terbaru = id terbesar, lalu rekomendasi dari acara lain yang belum tampil di Teratas.
  const banners = events.slice(0, 6);
  const topEvents = [...events]
    .sort((a, b) => totalTerjual(b) - totalTerjual(a) || new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime())
    .slice(0, 8);
  const topAdaPenjualan = topEvents.some((event) => totalTerjual(event) > 0);
  const newestEvents = [...events].sort((a, b) => b.id - a.id).slice(0, 8);
  const topIds = new Set(topEvents.map((event) => event.id));
  const otherEvents = events.filter((event) => !topIds.has(event.id)).slice(0, 8);
  const genres = Array.from(
    new Set(events.map((event) => event.artis?.genre?.trim()).filter((genre): genre is string => Boolean(genre)))
  ).slice(0, 8);

  function openEvent(event: EventItem) {
    router.push({ pathname: '/events/[id]', params: { id: String(event.id) } });
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadEvents(true)} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <BrandLogo size={34} />
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buka wishlist"
              onPress={() => router.push('/(tabs)/wishlist')}
              style={styles.heartButton}>
              <MaterialIcons name="favorite-border" size={21} color={Brand.ink} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Buka profil"
              onPress={() => router.push('/(tabs)/profile')}
              style={styles.avatar}>
              {user?.avatar_url ? (
                <Image source={{ uri: user.avatar_url }} contentFit="cover" style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>
                  {user?.nama.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() ?? 'DR'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.greeting}>
          <Kicker>{`Halo, ${user?.nama.split(' ')[0] ?? 'teman'}`}</Kicker>
          <DText style={styles.greetingTitle}>Mau nonton apa hari ini?</DText>
          <View style={styles.greetingBar} />
        </View>

        {startupError ? (
          <View style={styles.pad}><ErrorBanner message={`Sesi tersimpan, tetapi belum dapat diperiksa: ${startupError}`} /></View>
        ) : null}
        {error ? (
          <View style={[styles.pad, styles.errorBlock]}>
            <ErrorBanner message={error} />
            <Pressable onPress={() => void loadEvents(true)} style={styles.retry}>
              <Text style={styles.retryText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : null}

        {loading ? (
          <View style={{ gap: 16 }}>
            <Skeleton height={420} style={{ borderRadius: 0 }} />
            <View style={[styles.pad, { gap: 12 }]}>
              <Skeleton height={30} style={{ width: '55%' }} />
              <Skeleton height={150} />
            </View>
          </View>
        ) : (
          <>
            {banners.length ? (
              <HomeBanner events={banners} onOpen={openEvent} />
            ) : (
              <View style={styles.emptyBanner}>
                <Text style={styles.emptyBannerText}>Belum ada event tersedia</Text>
              </View>
            )}
            <Ribbon words={KATEGORI_LABEL} />

            <View style={[styles.pad, { marginTop: 26 }]}>
              <SectionTitle icon="category" title="Kategori" hint="Telusuri acara berdasarkan jenisnya" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.genreList}>
                {PAGE_KATEGORI.map((k) => (
                  <Pressable
                    key={k.slug}
                    accessibilityRole="button"
                    accessibilityLabel={`Kategori ${k.label}`}
                    onPress={() => router.push({ pathname: '/kategori/[slug]', params: { slug: k.slug } })}
                    style={styles.genreChip}>
                    <View style={[styles.catDot, { backgroundColor: k.theme.accent }]} />
                    <Text style={styles.genreText}>{k.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {genres.length ? (
              <View style={[styles.pad, { marginTop: 26 }]}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.genreList}>
                  {genres.map((genre) => (
                    <Pressable
                      key={genre}
                      onPress={() => router.push({ pathname: '/(tabs)/explore', params: { genre } })}
                      style={styles.genreChip}>
                      <MaterialIcons name="music-note" size={16} color={Brand.teal} />
                      <Text style={styles.genreText}>{genre}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {topEvents.length ? (
              <View style={styles.section}>
                <View style={styles.pad}>
                  <SectionTitle
                    icon="campaign"
                    title="Event Teratas"
                    hint={topAdaPenjualan ? 'Tiket paling laris saat ini' : 'Acara yang akan segera hadir'}
                  />
                  <Pressable onPress={() => router.push('/(tabs)/explore')} style={styles.seeAllWrap}>
                    <Text style={styles.seeAll}>Lihat semua</Text>
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} snapToInterval={railCard + 14} decelerationRate="fast">
                  {topEvents.map((event, index) => (
                    <PosterCard key={event.id} event={event} rank={index + 1} width={railCard} index={index} onPress={() => openEvent(event)} />
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {newestEvents.length ? (
              <View style={styles.section}>
                <View style={styles.pad}>
                  <SectionTitle icon="schedule" title="Event Terbaru" />
                  <Pressable onPress={() => router.push('/(tabs)/explore')} style={styles.seeAllWrap}>
                    <Text style={styles.seeAll}>Lihat semua</Text>
                  </Pressable>
                  <View style={styles.grid}>
                    {newestEvents.map((event, index) => (
                      <PosterCard key={event.id} event={event} width={gridCard} index={index} onPress={() => openEvent(event)} />
                    ))}
                  </View>
                </View>
              </View>
            ) : null}

            {otherEvents.length ? (
              <View style={styles.section}>
                <View style={styles.pad}>
                  <SectionTitle icon="thumb-up" title="Jelajahi Acara Lainnya" />
                  <Pressable onPress={() => router.push('/(tabs)/explore')} style={styles.seeAllWrap}>
                    <Text style={styles.seeAll}>Lihat semua</Text>
                  </Pressable>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail} snapToInterval={railCard + 14} decelerationRate="fast">
                  {otherEvents.map((event, index) => (
                    <PosterCard key={event.id} event={event} width={railCard} index={index} onPress={() => openEvent(event)} />
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.paper },
  content: { paddingBottom: 120, width: '100%', maxWidth: 720, alignSelf: 'center', flexGrow: 1 },
  pad: { paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: Brand.gold, fontSize: 13, fontWeight: '900' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heartButton: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line, alignItems: 'center', justifyContent: 'center' },
  greeting: { paddingHorizontal: 16, marginTop: 4, marginBottom: 18 },
  greetingTitle: { marginTop: 6, fontSize: 40, lineHeight: 40 },
  greetingBar: { width: 44, height: 4, borderRadius: 4, marginTop: 9, backgroundColor: Brand.gold },
  errorBlock: { marginBottom: 14 },
  retry: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: Brand.teal, fontSize: 13, fontWeight: '800' },
  emptyBanner: { height: 300, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.ink },
  emptyBannerText: { color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: '500' },
  genreList: { gap: 9 },
  genreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: Brand.line,
    backgroundColor: '#FFFFFF',
  },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  genreText: { color: Brand.ink, fontSize: 13.5, fontWeight: '700' },
  section: { marginTop: 44 },
  seeAllWrap: { alignSelf: 'flex-start', marginTop: 12, paddingVertical: 4 },
  seeAll: { color: Brand.teal, fontSize: 13.5, fontWeight: '700', textDecorationLine: 'underline' },
  rail: { paddingHorizontal: 16, gap: 14, paddingTop: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 28, marginTop: 20 },
});