import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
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

import FilterSheet from '@/components/events/filter-sheet';
import { DText, EmptyState, Kicker, PosterCard, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { Brand } from '@/constants/theme';
import { tampilPublik } from '@/utils/kategori';
import {
  DEFAULT_FILTERS,
  SORT_LABEL,
  adaFilterApapun,
  dateLabel,
  jumlahFilterAktif,
  terapkanFilter,
  type JelajahFilters,
} from '@/utils/jelajah';
import { kotaLabelDariSlug, kotaPilihan } from '@/utils/kota';
import { addToWishlist, fetchEvents, fetchWishlistIds, removeFromWishlist, type EventItem } from '@/utils/api';

export default function ExploreScreen() {
  const bottomSpace = useTabBarSpace();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 32 - 14) / 2);
  const router = useRouter();
  const params = useLocalSearchParams<{ genre?: string; q?: string }>();
  // Kata kunci dikirim dari kolom search di bottom navigation (param ?q=...).
  const search = typeof params.q === 'string' ? params.q : '';
  const [events, setEvents] = useState<EventItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [filters, setFilters] = useState<JelajahFilters>(DEFAULT_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const activeGenre = filters.genre;
  const setActiveGenre = (genre: string) => setFilters((current) => ({ ...current, genre }));
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [wishlistError, setWishlistError] = useState('');
  const [favoriteBusyId, setFavoriteBusyId] = useState<number | null>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {
      const [allEvents, ids] = await Promise.all([fetchEvents(), fetchWishlistIds().catch(() => null)]);
      setEvents(allEvents.filter(tampilPublik));
      setError('');
      if (ids) {
        setWishlistIds(ids);
        setWishlistError('');
      } else {
        setWishlistError('Status wishlist belum dapat dimuat.');
      }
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

  const filteredEvents = useMemo(() => terapkanFilter(events, filters, search), [events, filters, search]);
  const activeCount = jumlahFilterAktif(filters);
  const anyFilter = adaFilterApapun(filters, search);
  const kotaOptions = useMemo(() => kotaPilihan(events), [events]);

  function resetAll() {
    setFilters(DEFAULT_FILTERS);
    if (search) router.setParams({ q: '' });
  }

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
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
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

        {search ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hapus pencarian"
            onPress={() => router.setParams({ q: '' })}
            style={styles.queryChip}>
            <MaterialIcons name="search" size={18} color={Brand.teal} />
            <Text numberOfLines={1} style={styles.queryText}>{`“${search}”`}</Text>
            <MaterialIcons name="close" size={17} color={Brand.gray} />
          </Pressable>
        ) : null}

        <View style={styles.toolbar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={activeCount ? `Filter dan urutan, ${activeCount} aktif` : 'Filter dan urutan'}
            onPress={() => setSheetOpen(true)}
            style={[styles.filterButton, activeCount > 0 && styles.filterButtonOn]}>
            <MaterialIcons name="tune" size={18} color={activeCount > 0 ? '#FFFFFF' : Brand.ink} />
            <Text style={[styles.filterButtonText, activeCount > 0 && { color: '#FFFFFF' }]}>Filter & urutkan</Text>
            {activeCount > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{activeCount}</Text></View> : null}
          </Pressable>
          {anyFilter ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Reset semua filter" hitSlop={8} onPress={resetAll} style={styles.resetButton}>
              <MaterialIcons name="restart-alt" size={16} color={Brand.teal} />
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Telusuri kategori"
            onPress={() => router.push({ pathname: '/kategori/[slug]', params: { slug: 'semua', ...(search ? { q: search } : {}) } })}
            style={styles.catLink}>
            <MaterialIcons name="category" size={15} color={Brand.ink} />
            <Text style={styles.catLinkText}>Telusuri kategori</Text>
          </Pressable>
        </ScrollView>

        {activeCount > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
            {filters.kota ? (
              <ActiveChip
                label={kotaOptions.find((o) => o.slug === filters.kota)?.label ?? kotaLabelDariSlug(filters.kota)}
                icon="place"
                onRemove={() => setFilters((c) => ({ ...c, kota: null }))}
              />
            ) : null}
            {filters.tanggal !== 'semua' ? (
              <ActiveChip label={dateLabel(filters.tanggal)} icon="event" onRemove={() => setFilters((c) => ({ ...c, tanggal: 'semua' }))} />
            ) : null}
            {filters.hargaMin !== null || filters.hargaMax !== null ? (
              <ActiveChip
                label={hargaLabel(filters.hargaMin, filters.hargaMax)}
                icon="payments"
                onRemove={() => setFilters((c) => ({ ...c, hargaMin: null, hargaMax: null }))}
              />
            ) : null}
            {filters.sort !== 'terdekat' ? (
              <ActiveChip label={SORT_LABEL[filters.sort]} icon="sort" onRemove={() => setFilters((c) => ({ ...c, sort: 'terdekat' }))} />
            ) : null}
          </ScrollView>
        ) : null}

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
          <EmptyState
            icon="search-off"
            title="Event tidak ditemukan"
            text={anyFilter ? 'Tidak ada event yang cocok dengan filter ini. Ubah atau reset filter untuk melihat semuanya.' : 'Belum ada event yang tersedia.'}
            action={anyFilter ? <Pressable accessibilityRole="button" onPress={resetAll} style={styles.emptyReset}><Text style={styles.resetText}>Reset filter</Text></Pressable> : undefined}
          />
        )}
      </ScrollView>
      <FilterSheet
        visible={sheetOpen}
        events={events}
        value={filters}
        onClose={() => setSheetOpen(false)}
        onApply={(next) => {
          setFilters(next);
          setSheetOpen(false);
        }}
      />
    </SafeAreaView>
  );
}

function formatRingkas(n: number) {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)} jt`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} rb`;
  return String(n);
}

function hargaLabel(min: number | null, max: number | null) {
  if (min !== null && max !== null) return `Rp${formatRingkas(min)} – ${formatRingkas(max)}`;
  if (min !== null) return `≥ Rp${formatRingkas(min)}`;
  return `≤ Rp${formatRingkas(max ?? 0)}`;
}

function ActiveChip({ label, icon, onRemove }: { label: string; icon: React.ComponentProps<typeof MaterialIcons>['name']; onRemove: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Hapus filter ${label}`} onPress={onRemove} style={styles.activeChip}>
      <MaterialIcons name={icon} size={15} color={Brand.teal} />
      <Text numberOfLines={1} style={styles.activeChipText}>{label}</Text>
      <MaterialIcons name="close" size={15} color={Brand.gray} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.paper },
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 120, width: '100%', maxWidth: 720, alignSelf: 'center', flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, gap: 12 },
  title: { marginTop: 6, fontSize: 46, lineHeight: 44 },
  bar: { width: 44, height: 4, borderRadius: 4, marginTop: 9, backgroundColor: Brand.gold },
  heartButton: { width: 44, height: 44, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  queryChip: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.teal },
  queryText: { flexShrink: 1, color: Brand.ink, fontSize: 13.5, fontWeight: '700' },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  filterButton: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line },
  filterButtonOn: { backgroundColor: Brand.teal, borderColor: Brand.teal },
  filterButtonText: { color: Brand.ink, fontSize: 13.5, fontWeight: '700' },
  badge: { minWidth: 20, height: 20, paddingHorizontal: 5, borderRadius: 10, backgroundColor: Brand.gold, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: Brand.ink, fontSize: 11.5, fontWeight: '800' },
  resetButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 42, paddingHorizontal: 6 },
  resetText: { color: Brand.teal, fontSize: 13.5, fontWeight: '800' },
  emptyReset: { paddingVertical: 8, paddingHorizontal: 12 },
  activeRow: { gap: 8, paddingTop: 12 },
  catLink: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: Brand.poster },
  catLinkText: { color: Brand.ink, fontSize: 12.5, fontWeight: '700' },
  activeChip: { maxWidth: 220, minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.teal },
  activeChipText: { flexShrink: 1, color: Brand.ink, fontSize: 12.5, fontWeight: '700' },
  categories: { gap: 9, paddingTop: 14, paddingBottom: 22 },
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