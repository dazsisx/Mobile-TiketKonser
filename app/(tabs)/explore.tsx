import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandButton, DText, EmptyState, Kicker, Skeleton } from '@/components/ui/brand';
import PosterFit from '@/components/ui/poster-fit';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { useWishlist } from '@/hooks/use-wishlist';
import { fetchEvents, formatRupiah, getImageUrl, type EventItem } from '@/utils/api';
import { formatJamWib, potongTanggal, rentangHarga } from '@/utils/format';
import { SORT_KEYS, SORT_LABEL, cocokKata, urutkan, type SortKey } from '@/utils/jelajah';
import { useKategori } from '@/contexts/KategoriContext';
import {
  SEMUA,
  kategoriOf,
  tampilPublik,
  type PageDef,
  type PageSlug,
} from '@/utils/kategori';
import { cocokKota, kotaLabelDariSlug, kotaOptions, toKotaParam } from '@/utils/kota';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function param(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Jelajah / Semua Kategori. Tampilan mengikuti website (latar bertema per kategori, hero, kartu tiket,
 * transisi tirai), dengan penyesuaian ponsel: tab kategori ringkas dan menempel di atas saat menggulir,
 * hero lebih kecil, urutan lewat bottom sheet, dan kartu acara lebih kompak dengan tombol hati.
 * Parameter rute: `slug`, `kota`, `q`, dan `ts` (penanda navigasi baru dari Beranda supaya filter lama diganti).
 */
export default function KategoriScreen() {
  const router = useRouter();
  const bottomSpace = useTabBarSpace();
  const wishlist = useWishlist();
  const params = useLocalSearchParams<{ slug?: string | string[]; kota?: string | string[]; q?: string | string[]; ts?: string | string[] }>();
  const rawSlug = param(params.slug) ?? 'semua';
  const initialSlug: PageSlug = rawSlug;
  // Tab = "Semua" + kategori dari admin (sama dengan website); slug yang sudah dihapus admin jatuh ke "Semua".
  const { halaman, kategori, siap } = useKategori();
  const halamanRef = useRef(halaman);
  useEffect(() => {
    halamanRef.current = halaman;
  }, [halaman]);
  const paramKota = toKotaParam(param(params.kota));
  const paramQ = (param(params.q) ?? '').slice(0, 80);
  const paramKey = `${initialSlug}|${paramKota ?? ''}|${paramQ}|${param(params.ts) ?? ''}`;

  const [slug, setSlug] = useState<PageSlug>(initialSlug);
  const [sort, setSort] = useState<SortKey>('terdekat');
  const [sortOpen, setSortOpen] = useState(false);
  const [kota, setKota] = useState<string | null>(paramKota);
  const [q, setQ] = useState(paramQ);
  const [events, setEvents] = useState<EventItem[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    setError('');
    try {
      setEvents(await fetchEvents());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Acara gagal dimuat.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Transisi antar kategori: isi lama memudar sambil bergeser tipis, isi baru masuk dari arah yang sama (±300 ms).
  // Tab kategori tetap terlihat dan warna latar berganti halus, jadi tidak ada tirai penuh yang membuat pusing.
  const slugRef = useRef<PageSlug>(initialSlug);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentOpacity = useSharedValue(1);
  const contentX = useSharedValue(0);
  const contentStyle = useAnimatedStyle(() => ({ opacity: contentOpacity.value, transform: [{ translateX: contentX.value }] }));

  useEffect(() => {
    slugRef.current = slug;
  }, [slug]);

  const go = useCallback(async (target: PageSlug) => {
    if (busyRef.current || target === slugRef.current) return;
    const semuaHalaman = halamanRef.current;
    const dir = semuaHalaman.findIndex((k) => k.slug === target) > semuaHalaman.findIndex((k) => k.slug === slugRef.current) ? 1 : -1;
    busyRef.current = true;
    setBusy(true);
    try {
      contentOpacity.value = withTiming(0, { duration: 110, easing: Easing.in(Easing.quad) });
      contentX.value = withTiming(-dir * 24, { duration: 110, easing: Easing.in(Easing.quad) });
      await wait(120);
      slugRef.current = target;
      setSlug(target);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
      contentX.value = dir * 24;
      await wait(32);
      contentOpacity.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) });
      contentX.value = withTiming(0, { duration: 200, easing: Easing.out(Easing.cubic) });
      await wait(200);
    } finally {
      contentOpacity.value = 1;
      contentX.value = 0;
      busyRef.current = false;
      setBusy(false);
    }
  }, [contentOpacity, contentX]);

  // Navigasi baru dari luar (chip kategori/kota atau kolom cari di Beranda) mengganti filter dan kategori.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setKota(paramKota);
    setQ(paramQ);
    void go(initialSlug);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramKey]);

  const publik = useMemo(() => (events ?? []).filter(tampilPublik), [events]);

  // Jumlah per tab dihitung dengan filter kota + kata kunci yang sama, seperti website.
  const grouped = useMemo(() => {
    const map = Object.fromEntries(halaman.map((k) => [k.slug, [] as EventItem[]])) as Record<PageSlug, EventItem[]>;
    publik
      .filter((event) => cocokKota(event, kota))
      .filter((event) => cocokKata(event, q))
      .forEach((event) => {
        // acara tanpa kategori (atau kategorinya dihapus admin) hanya tampil di "Semua"
        const k = kategoriOf(event, kategori);
        if (k) map[k.slug]?.push(event);
        map.semua.push(event);
      });
    return map;
  }, [publik, kota, q, halaman, kategori]);

  const list = useMemo(() => urutkan(grouped[slug] ?? [], sort), [grouped, slug, sort]);
  const kotaChoices = useMemo(() => kotaOptions(publik), [publik]);

  const ditemukan = halaman.find((k) => k.slug === slug);
  const def = ditemukan ?? SEMUA;
  const theme = def.theme;
  const loading = events === null && !error;
  const kelas = list.reduce((n, event) => n + (event.kategori_tiket?.length ?? 0), 0);
  const termurah = list.reduce<number | null>((min, event) => {
    const range = rentangHarga(event);
    return range && (min === null || range.min < min) ? range.min : min;
  }, null);
  const filterAktif = kota !== null || q.trim() !== '';
  const idx = Math.max(0, halaman.indexOf(def));

  // Kategori yang sedang dibuka dihapus admin (daftar sudah termuat, slug tidak ada lagi): pindah ke "Semua".
  useEffect(() => {
    if (siap && !ditemukan) void go('semua');
  }, [siap, ditemukan, go]);

  return (
    <Animated.View style={[{ flex: 1, backgroundColor: theme.bg }, BG_TRANSITION]}>
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={[0]}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void load(true);
              void wishlist.reload();
            }}
            tintColor={theme.accent}
          />
        }
        showsVerticalScrollIndicator={false}>
        {/* ===== pemilih kategori (menempel di atas saat menggulir) ===== */}
        <Animated.View style={[styles.stickyTabs, { backgroundColor: theme.bg }, BG_TRANSITION]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {halaman.map((k) => {
              const active = k.slug === slug;
              return (
                <Pressable
                  key={k.slug}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  disabled={busy}
                  onPress={() => void go(k.slug)}
                  style={[styles.tab, { borderColor: theme.line }, active && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
                  <DText weight="extra" style={[styles.tabLabel, { color: active ? theme.onAccent : theme.ink }]}>{k.label}</DText>
                  {events ? (
                    <Text style={[styles.tabCount, { color: active ? theme.onAccent : theme.muted }]}>{grouped[k.slug]?.length ?? 0}</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>

        <Animated.View style={contentStyle}>
          {/* ===== hero ===== */}
          <View key={`hero-${slug}`} style={styles.hero}>
            <Kicker color={theme.accent}>{slug === 'semua' ? 'Semua kategori' : `Kategori ${String(idx).padStart(2, '0')} / ${String(kategori.length).padStart(2, '0')}`}</Kicker>
            <DText style={[styles.title, { color: theme.ink }]}>{def.label}</DText>
            <Text style={[styles.tagline, { color: theme.ink }]}>{def.tagline}</Text>
            <View style={[styles.stats, { borderColor: theme.line }]}>
              <Stat value={loading ? '—' : String(list.length)} label="Acara" theme={theme} />
              <Stat value={loading ? '—' : String(kelas)} label="Kelas tiket" theme={theme} divider />
              <Stat value={termurah === null ? '—' : formatRupiah(termurah)} label="Harga mulai" theme={theme} divider />
            </View>
          </View>

          {/* ===== pencarian, kota, urutan ===== */}
          <View style={[styles.search, { borderColor: theme.line }]}>
            <MaterialIcons name="search" size={20} color={theme.muted} />
            <TextInput
              accessibilityLabel="Cari acara di kategori ini"
              value={q}
              onChangeText={(text) => setQ(text.slice(0, 80))}
              placeholder="Cari acara, artis, atau kota"
              placeholderTextColor={theme.muted}
              returnKeyType="search"
              autoCorrect={false}
              style={[styles.searchInput, { color: theme.ink }]}
            />
            {q ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" hitSlop={8} onPress={() => setQ('')}>
                <MaterialIcons name="close" size={18} color={theme.muted} />
              </Pressable>
            ) : null}
          </View>

          {kotaChoices.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              <Pill label="Semua kota" selected={kota === null} theme={theme} onPress={() => setKota(null)} />
              {kotaChoices.map((option) => (
                <Pill key={option.slug} label={option.label} selected={kota === option.slug} theme={theme} onPress={() => setKota(option.slug)} />
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.listHead}>
            <Text style={[styles.listCount, { color: theme.muted }]} accessibilityLiveRegion="polite" numberOfLines={1}>
              {loading
                ? 'Memuat acara…'
                : `${list.length} acara${kota ? ` di ${kotaChoices.find((o) => o.slug === kota)?.label ?? kotaLabelDariSlug(kota)}` : ''}`}
            </Text>
            {filterAktif ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => { setKota(null); setQ(''); }}>
                <Text style={[styles.reset, { color: theme.accent }]}>Reset</Text>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Urutkan acara"
              onPress={() => setSortOpen(true)}
              style={[styles.sortButton, { borderColor: theme.line }]}>
              <MaterialIcons name="swap-vert" size={18} color={theme.ink} />
              <Text style={[styles.sortText, { color: theme.ink }]}>{SORT_LABEL[sort]}</Text>
            </Pressable>
          </View>

          {/* ===== isi ===== */}
          {wishlist.error ? (
            <View style={{ marginBottom: 12 }}>
              <ErrorBanner message={wishlist.error} />
            </View>
          ) : null}
          {error ? (
            <View style={{ gap: 8 }}>
              <ErrorBanner message={error} />
              <BrandButton tone="ghostDark" label="Coba lagi" icon="refresh" trailing={false} compact onPress={() => void load(true)} />
            </View>
          ) : loading ? (
            <View style={{ gap: 14 }}>
              {[0, 1, 2, 3].map((n) => <Skeleton key={n} height={124} style={{ backgroundColor: theme.line }} />)}
            </View>
          ) : list.length === 0 ? (
            <EmptyState
              dark={isDark(theme.bg)}
              icon="event-busy"
              title={slug === 'semua' ? 'Belum ada acara' : `Belum ada acara ${def.label}`}
              text={
                filterAktif
                  ? 'Tidak ada acara yang cocok dengan filter ini. Lepas filter untuk melihat semuanya.'
                  : 'Acara untuk kategori ini belum dijadwalkan. Coba lihat kategori lain.'
              }
            />
          ) : (
            <View style={{ gap: 10 }}>
              {list.map((event, i) => (
                <CategoryEventCard
                  key={`${slug}-${event.id}`}
                  index={i}
                  event={event}
                  accent={def.ticketAccent}
                  favorite={wishlist.ids.includes(event.id)}
                  favoriteBusy={wishlist.busyId === event.id}
                  onFavorite={() => void wishlist.toggle(event.id)}
                  onPress={() => router.push({ pathname: '/events/[id]', params: { id: String(event.id) } })}
                />
              ))}
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
    <SortSheet visible={sortOpen} value={sort} onClose={() => setSortOpen(false)} onSelect={(key) => { setSort(key); setSortOpen(false); }} />
    </Animated.View>
  );
}

/** Warna latar berganti halus saat pindah kategori (CSS transition Reanimated 4). */
const BG_TRANSITION = { transitionProperty: 'backgroundColor', transitionDuration: 300 } as const;

type Theme = PageDef['theme'];

/** Perkiraan terang/gelap latar halaman dari luminans hex, untuk memilih gaya tombol/empty state. */
function isDark(hex: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return true;
  const n = parseInt(m[1], 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum < 0.55;
}

function Stat({ value, label, theme, divider }: { value: string; label: string; theme: Theme; divider?: boolean }) {
  return (
    <View style={[styles.stat, divider && { borderLeftWidth: 1, borderLeftColor: theme.line, paddingLeft: 12 }]}>
      <DText weight="extra" numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color: theme.ink }]}>{value}</DText>
      <Text numberOfLines={1} style={[styles.statLabel, { color: theme.muted }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

function Pill({
  label,
  selected,
  theme,
  onPress,
}: {
  label: string;
  selected: boolean;
  theme: Theme;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.pill, { borderColor: theme.line }, selected && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
      <Text style={[styles.pillText, { color: selected ? theme.onAccent : theme.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** Bottom sheet pilihan urutan. */
function SortSheet({
  visible,
  value,
  onClose,
  onSelect,
}: {
  visible: boolean;
  value: SortKey;
  onClose: () => void;
  onSelect: (key: SortKey) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityLabel="Tutup" onPress={onClose} style={styles.backdrop}>
        <Pressable onPress={() => undefined} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <View style={styles.grab} />
          <DText style={styles.sheetTitle}>Urutkan</DText>
          {SORT_KEYS.map((key) => {
            const selected = key === value;
            return (
              <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onSelect(key)} style={styles.sheetRow}>
                <Text style={[styles.sheetLabel, selected && { color: Brand.teal, fontWeight: '800' }]}>{SORT_LABEL[key]}</Text>
                {selected ? <MaterialIcons name="check" size={22} color={Brand.teal} /> : null}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function CategoryEventCard({
  event,
  accent,
  index,
  favorite,
  favoriteBusy,
  onFavorite,
  onPress,
}: {
  event: EventItem;
  accent: string;
  index: number;
  favorite: boolean;
  favoriteBusy: boolean;
  onFavorite: () => void;
  onPress: () => void;
}) {
  const poster = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const range = rentangHarga(event);
  const open = event.status === 'aktif';
  const jam = formatJamWib(event.tanggal);
  const kelas = event.kategori_tiket?.length ?? 0;
  const { hari, bulan } = potongTanggal(event.tanggal);

  return (
    <Animated.View entering={FadeInDown.duration(300).delay(Math.min(index, 6) * 40)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Lihat detail ${event.nama_event}`}
        onPress={onPress}
        style={({ pressed }) => [styles.card, !open && { opacity: 0.78 }, pressed && { transform: [{ scale: 0.985 }] }]}>
        <PosterFit uri={poster} blur={18} style={styles.poster}>
          {!poster ? (
            <View style={styles.posterEmpty}>
              <DText numberOfLines={4} style={{ fontSize: 15, lineHeight: 16, textAlign: 'center' }}>{event.nama_event}</DText>
            </View>
          ) : null}
          {!open ? <View style={styles.closed}><Text style={styles.closedText}>DITUTUP</Text></View> : null}
        </PosterFit>
        <View style={styles.cardBody}>
          <Text numberOfLines={1} style={styles.when}>
            <Text style={[styles.whenDate, { color: accent }]}>{`${hari} ${bulan}`}</Text>
            {jam ? `  ·  ${jam}` : ''}
          </Text>
          <DText numberOfLines={2} style={styles.evTitle}>{event.nama_event}</DText>
          <View style={styles.meta}>
            <MaterialIcons name="place" size={13} color={Brand.authPaperMuted} />
            <Text numberOfLines={1} style={styles.metaText}>{event.artis?.nama ? `${event.artis.nama} · ${event.lokasi}` : event.lokasi}</Text>
          </View>
          <View style={styles.buy}>
            <View style={{ flex: 1 }}>
              <Text style={styles.from}>{!open ? 'PENJUALAN DITUTUP' : range && range.min !== range.max ? 'MULAI DARI' : 'HARGA'}</Text>
              <DText style={[styles.price, { color: open ? accent : Brand.authPaperMuted }]}>{range ? formatRupiah(range.min) : '—'}</DText>
            </View>
            {kelas ? <Text style={styles.kelas}>{kelas} kelas</Text> : null}
          </View>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={favorite ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
        disabled={favoriteBusy}
        hitSlop={8}
        onPress={onFavorite}
        style={[styles.heart, favoriteBusy && { opacity: 0.5 }]}>
        <MaterialIcons name={favorite ? 'favorite' : 'favorite-border'} size={17} color={favorite ? '#E11D48' : Brand.ink} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  stickyTabs: { paddingTop: 10, paddingBottom: 10 },
  tabs: { gap: 8 },
  tab: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1.5 },
  tabLabel: { fontSize: 19, lineHeight: 22 },
  tabCount: { fontSize: 12, fontWeight: '700' },
  hero: { marginTop: 2, marginBottom: 12 },
  title: { marginTop: 2, fontSize: 32, lineHeight: 32 },
  tagline: { marginTop: 4, fontSize: 13, fontWeight: '600', lineHeight: 18, opacity: 0.85 },
  stats: { flexDirection: 'row', marginTop: 10, paddingVertical: 8, borderTopWidth: 1, borderBottomWidth: 1 },
  stat: { flex: 1, minWidth: 0 },
  statValue: { fontSize: 18, lineHeight: 20 },
  statLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 1, marginTop: 1 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5 },
  searchInput: { flex: 1, fontSize: 14.5, paddingVertical: 0 },
  chipRow: { gap: 8, paddingTop: 10 },
  pill: { minHeight: 34, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13, borderRadius: 999, borderWidth: 1.5 },
  pillText: { fontSize: 12.5, fontWeight: '700' },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, marginBottom: 10 },
  listCount: { flex: 1, fontSize: 12.5 },
  reset: { fontSize: 13, fontWeight: '800' },
  sortButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 34, paddingLeft: 8, paddingRight: 12, borderRadius: 999, borderWidth: 1.5 },
  sortText: { fontSize: 12.5, fontWeight: '700' },
  card: { flexDirection: 'row', borderRadius: 14, backgroundColor: Brand.authPaper, overflow: 'hidden' },
  poster: { width: 104, minHeight: 140 },
  posterEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8 },
  closed: { position: 'absolute', left: 6, bottom: 6, paddingVertical: 3, paddingHorizontal: 7, borderRadius: 999, backgroundColor: 'rgba(17,24,39,0.82)' },
  closedText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  cardBody: { flex: 1, minWidth: 0, paddingVertical: 10, paddingLeft: 12, paddingRight: 12 },
  when: { color: Brand.authPaperMuted, fontSize: 11.5, fontWeight: '600', paddingRight: 34 },
  whenDate: { fontWeight: '900', letterSpacing: 0.4 },
  kelas: { color: Brand.authPaperMuted, fontSize: 11, fontWeight: '600', paddingRight: 2, paddingBottom: 2 },
  evTitle: { marginTop: 3, fontSize: 18, lineHeight: 19, color: Brand.authPaperInk },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  metaText: { flex: 1, color: Brand.authPaperMuted, fontSize: 12, lineHeight: 16 },
  buy: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 'auto', paddingTop: 8 },
  from: { color: Brand.authPaperMuted, fontSize: 9, fontWeight: '700', letterSpacing: 1.1 },
  price: { fontSize: 20, lineHeight: 22 },
  heart: { position: 'absolute', right: 8, top: 8, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(17,24,39,0.06)' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(17,24,39,0.5)' },
  sheet: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10, borderTopLeftRadius: 22, borderTopRightRadius: 22, backgroundColor: Brand.paper },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: Brand.border, marginBottom: 14 },
  sheetTitle: { fontSize: 26, lineHeight: 28, marginBottom: 6 },
  sheetRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: Brand.border },
  sheetLabel: { fontSize: 15.5, fontWeight: '600', color: Brand.ink },
});
