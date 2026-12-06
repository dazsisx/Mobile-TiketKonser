import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { DText, EmptyState, Kicker, PosterCard, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { tampilPublik } from '@/utils/kategori';
import { addToWishlist, fetchEvents, fetchWishlist, removeFromWishlist, type EventItem } from '@/utils/api';

export default function ExploreScreen() {
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 32 - 14) / 2);
  const router = useRouter();
  const params = useLocalSearchParams<{ genre?: string }>();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [activeGenre, setActiveGenre] = useState('Semua');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [wishlistError, setWishlistError] = useState('');
  const [favoriteBusyId, setFavoriteBusyId] = useState<number | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      const [allEvents, wishlist] = await Promise.all([fetchEvents(), fetchWishlist()]);
      setEvents(allEvents.filter(tampilPublik));
      setWishlistIds(wishlist.map((event) => event.id));
      setError('');
      setWishlistError('');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Event gagal dimuat.';
      setError(message);
      setWishlistError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
  }, [load]));

  const genres = useMemo(() => {
    const available = Array.from(
      new Set(events.map((event) => event.artis?.genre?.trim()).filter((genre): genre is string => Boolean(genre)))
    );
    return ['Semua', ...available];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID');
    return events.filter((event) => {
      const artistGenre = event.artis?.genre?.trim() || 'Lainnya';
      const matchesGenre = activeGenre === 'Semua' || artistGenre === activeGenre;
      const searchable = [event.nama_event, event.lokasi, event.artis?.nama, artistGenre]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('id-ID');
      return matchesGenre && (!query || searchable.includes(query));
    });
  }, [activeGenre, events, search]);

  function openEvent(event: EventItem) {
    router.push({ pathname: '/events/[id]', params: { id: String(event.id) } });
  }

  async function toggleWishlist(eventId: number) {
    setFavoriteBusyId(eventId);
    setWishlistError('');
    try {
      if (wishlistIds.includes(eventId)) {
        await removeFromWishlist(eventId);
        setWishlistIds((current) => current.filter((id) => id !== eventId));
      } else {
        await addToWishlist(eventId);
        setWishlistIds((current) => [...current, eventId]);
      }
    } catch (caught) {
      setWishlistError(caught instanceof Error ? caught.message : 'Wishlist gagal diperbarui.');
    } finally {
      setFavoriteBusyId(null);
    }
  }

  useFocusEffect(useCallback(() => {
    if (params.genre) setActiveGenre(params.genre);
  }, [params.genre]));

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Kicker>Temukan keseruanmu</Kicker>
            <DText style={styles.title}>Jelajahi event</DText>
            <View style={styles.bar} />
          </View>
          <Pressable accessibilityLabel="Buka wishlist" onPress={() => router.push('/(tabs)/wishlist')} style={styles.heartButton}>
            <MaterialIcons name="favorite-border" size={22} color={Brand.ink} />
          </Pressable>
        </View>

        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={21} color={Brand.gray} />
          <TextInput
            accessibilityLabel="Cari event, artis, atau lokasi"
            placeholder="Cari event, artis, atau lokasi"
            placeholderTextColor={Brand.grayLight}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            style={styles.searchInput}
          />
          {search ? (
            <Pressable accessibilityLabel="Hapus pencarian" hitSlop={8} onPress={() => setSearch('')}>
              <MaterialIcons name="close" size={19} color={Brand.gray} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal contentContainerStyle={styles.categories} showsHorizontalScrollIndicator={false}>
          {genres.map((genre) => {
            const selected = genre === activeGenre;
            return (
              <Pressable
                key={genre}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setActiveGenre(genre)}
                style={[styles.categoryChip, selected && styles.categoryChipSelected]}>
                <Text style={[styles.categoryText, selected && styles.categoryTextSelected]}>{genre}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeading}>
          <DText style={styles.sectionTitle}>Semua event</DText>
          <Text style={styles.sectionSubtitle} accessibilityLiveRegion="polite">
            {filteredEvents.length} event tersedia
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBlock}>
            <ErrorBanner message={error} />
            <Pressable onPress={() => void load(true)} style={styles.retry}>
              <Text style={styles.retryText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : null}
        {wishlistError && !error ? <View style={styles.errorBlock}><ErrorBanner message={wishlistError} /></View> : null}

        {loading ? (
          <View style={styles.grid}>
            {[0, 1, 2, 3].map((n) => <Skeleton key={n} height={150} style={{ width: cardWidth }} />)}
          </View>
        ) : filteredEvents.length ? (
          <View style={styles.grid}>
            {filteredEvents.map((event, index) => (
              <PosterCard
                key={event.id}
                event={event}
                width={cardWidth}
                index={index}
                onPress={() => openEvent(event)}
                favorite={wishlistIds.includes(event.id)}
                favoriteBusy={favoriteBusyId === event.id}
                onFavorite={() => void toggleWishlist(event.id)}
              />
            ))}
          </View>
        ) : (
          <EmptyState icon="search-off" title="Event tidak ditemukan" text="Ubah kata kunci atau pilih kategori lain." />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.paper },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32, width: '100%', maxWidth: 720, alignSelf: 'center', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, gap: 12 },
  title: { marginTop: 6, fontSize: 46, lineHeight: 44 },
  bar: { width: 44, height: 4, borderRadius: 4, marginTop: 9, backgroundColor: Brand.gold },
  heartButton: { width: 44, height: 44, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  searchBox: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line },
  searchInput: { flex: 1, color: Brand.ink, fontSize: 14.5, paddingVertical: 0 },
  categories: { gap: 9, paddingTop: 16, paddingBottom: 22 },
  categoryChip: { paddingHorizontal: 16, height: 40, justifyContent: 'center', borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line },
  categoryChipSelected: { backgroundColor: Brand.teal, borderColor: Brand.teal },
  categoryText: { color: Brand.ink, fontSize: 13.5, fontWeight: '600' },
  categoryTextSelected: { color: '#FFFFFF' },
  sectionHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 },
  sectionTitle: { fontSize: 30, lineHeight: 30 },
  sectionSubtitle: { color: Brand.gray, fontSize: 12.5 },
  errorBlock: { marginBottom: 12 },
  retry: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: Brand.teal, fontSize: 13, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, rowGap: 26 },
});
