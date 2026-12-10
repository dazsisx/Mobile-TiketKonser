import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import CategoryCurtain, { type CategoryCurtainHandle } from '@/components/kategori/category-curtain';
import { BrandButton, DateChip, DText, EmptyState, Kicker, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { fetchEvents, formatRupiah, getImageUrl, type EventItem } from '@/utils/api';
import { formatHariTanggal, formatJamWib, rentangHarga } from '@/utils/format';
import { SORT_KEYS, SORT_LABEL, cocokKata, urutkan, type SortKey } from '@/utils/jelajah';
import {
  PAGE_BY_SLUG,
  PAGE_KATEGORI,
  isPageSlug,
  kategoriOf,
  tampilPublik,
  type PageSlug,
} from '@/utils/kategori';
import { cocokKota, kotaLabelDariSlug, kotaOptions, toKotaParam } from '@/utils/kota';

const pad = (n: number) => String(n).padStart(2, '0');

function param(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default function KategoriScreen() {
  const router = useRouter();
  const bottomSpace = useTabBarSpace();
  const params = useLocalSearchParams<{ slug?: string | string[]; kota?: string | string[]; q?: string | string[] }>();
  const rawSlug = param(params.slug) ?? 'semua';
  const initialSlug: PageSlug = isPageSlug(rawSlug) ? rawSlug : 'semua';

  const [slug, setSlug] = useState<PageSlug>(initialSlug);
  const [sort, setSort] = useState<SortKey>('terdekat');
  const [kota, setKota] = useState<string | null>(toKotaParam(param(params.kota)));
  const [q, setQ] = useState((param(params.q) ?? '').slice(0, 80));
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

  // Pindah kategori dari luar (mis. tautan lain ke layar yang sama) mengikuti parameter rute.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    slugRef.current = initialSlug;
    setSlug(initialSlug);
  }, [initialSlug]);

  // Transisi tirai antar kategori (sama seperti website).
  const curtainRef = useRef<CategoryCurtainHandle>(null);
  const slugRef = useRef<PageSlug>(initialSlug);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    slugRef.current = slug;
  }, [slug]);

  // Pembuka saat halaman pertama dibuka: tirai penuh yang memudar.
  useEffect(() => {
    const t = PAGE_BY_SLUG[initialSlug];
    void curtainRef.current?.intro({ label: t.label, bg: t.theme.bg, ink: t.theme.ink, accent: t.theme.accent });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = useCallback(async (target: PageSlug) => {
    if (busyRef.current || target === slugRef.current) return;
    const curtain = curtainRef.current;
    const swap = () => {
      slugRef.current = target;
      setSlug(target);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    };
    if (!curtain) {
      swap();
      return;
    }
    const to = PAGE_BY_SLUG[target];
    const dir = PAGE_KATEGORI.findIndex((k) => k.slug === target) > PAGE_KATEGORI.findIndex((k) => k.slug === slugRef.current) ? 1 : -1;
    busyRef.current = true;
    setBusy(true);
    try {
      await curtain.play({ label: to.label, bg: to.theme.bg, ink: to.theme.ink, accent: to.theme.accent }, dir, swap);
    } finally {
      if (slugRef.current !== target) swap();
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const publik = useMemo(() => (events ?? []).filter(tampilPublik), [events]);

  // Jumlah per tab dihitung dengan filter kota + kata kunci yang sama, seperti website.
  const grouped = useMemo(() => {
    const map = Object.fromEntries(PAGE_KATEGORI.map((k) => [k.slug, [] as EventItem[]])) as Record<PageSlug, EventItem[]>;
    publik
      .filter((event) => cocokKota(event, kota))
      .filter((event) => cocokKata(event, q))
      .forEach((event) => {
        map[kategoriOf(event)].push(event);
        map.semua.push(event);
      });
    return map;
  }, [publik, kota, q]);

  const list = useMemo(() => urutkan(grouped[slug], sort), [grouped, slug, sort]);
  const kotaChoices = useMemo(() => kotaOptions(publik), [publik]);

  const def = PAGE_BY_SLUG[slug];
  const theme = def.theme;
  const loading = events === null && !error;
  const kelas = list.reduce((n, event) => n + (event.kategori_tiket?.length ?? 0), 0);
  const termurah = list.reduce<number | null>((min, event) => {
    const range = rentangHarga(event);
    return range && (min === null || range.min < min) ? range.min : min;
  }, null);
  const filterAktif = kota !== null || q.trim() !== '';
  const idx = PAGE_KATEGORI.findIndex((k) => k.slug === slug);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]} edges={['top']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.accent} />}
        showsVerticalScrollIndicator={false}>
        {/* ===== pemilih kategori ===== */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {PAGE_KATEGORI.map((k, i) => {
            const active = k.slug === slug;
            return (
              <Pressable
                key={k.slug}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                disabled={busy}
                onPress={() => void go(k.slug)}
                style={[styles.tab, { borderColor: theme.line }, active && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
                <Text style={[styles.tabTop, { color: active ? theme.onAccent : theme.muted }]}>{pad(i)}</Text>
                <DText weight="extra" style={[styles.tabLabel, { color: active ? theme.onAccent : theme.ink }]}>{k.label}</DText>
                <Text style={[styles.tabCount, { color: active ? theme.onAccent : theme.muted }]}>
                  {events ? `${grouped[k.slug].length} acara` : 'memuat…'}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* ===== hero ===== */}
        <Animated.View key={`hero-${slug}`} entering={FadeInDown.duration(450).delay(100)} style={styles.hero}>
          <Kicker color={theme.accent}>{slug === 'semua' ? 'Semua kategori' : `Kategori ${pad(idx)} / ${pad(PAGE_KATEGORI.length - 1)}`}</Kicker>
          <DText style={[styles.title, { color: theme.ink }]}>{def.label}</DText>
          <Text style={[styles.tagline, { color: theme.ink }]}>{def.tagline}</Text>
          <Text style={[styles.blurb, { color: theme.muted }]}>{def.blurb}</Text>
          <View style={[styles.stats, { borderColor: theme.line }]}>
            <Stat value={loading ? '—' : String(list.length)} label="Acara" theme={theme} />
            <Stat value={loading ? '—' : String(kelas)} label="Kelas tiket" theme={theme} divider />
            <Stat value={termurah === null ? '—' : formatRupiah(termurah)} label="Harga mulai" theme={theme} divider />
          </View>
        </Animated.View>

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

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {SORT_KEYS.map((key) => (
            <Pill key={key} label={SORT_LABEL[key]} icon="sort" selected={sort === key} theme={theme} onPress={() => setSort(key)} />
          ))}
        </ScrollView>

        <View style={styles.listHead}>
          <Text style={[styles.listCount, { color: theme.muted }]} accessibilityLiveRegion="polite">
            {loading ? 'Memuat acara…' : `${list.length} acara, lengkap dengan kelas tiketnya`}
          </Text>
          {filterAktif ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => { setKota(null); setQ(''); }}>
              <Text style={[styles.reset, { color: theme.accent }]}>Reset filter</Text>
            </Pressable>
          ) : null}
        </View>
        {kota ? (
          <Text style={[styles.listCount, { color: theme.muted, marginTop: -8, marginBottom: 12 }]}>
            Lokasi: {kotaChoices.find((o) => o.slug === kota)?.label ?? kotaLabelDariSlug(kota)}
          </Text>
        ) : null}

        {/* ===== isi ===== */}
        {error ? (
          <View style={{ gap: 8 }}>
            <ErrorBanner message={error} />
            <BrandButton tone="ghostDark" label="Coba lagi" icon="refresh" trailing={false} compact onPress={() => void load(true)} />
          </View>
        ) : loading ? (
          <View style={{ gap: 16 }}>
            {[0, 1, 2].map((n) => <Skeleton key={n} height={170} style={{ backgroundColor: theme.line }} />)}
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
          <View style={{ gap: 16 }}>
            {list.map((event, i) => (
              <CategoryEventCard
                key={`${slug}-${event.id}`}
                index={i}
                event={event}
                accent={def.ticketAccent}
                onPress={() => router.push({ pathname: '/events/[id]', params: { id: String(event.id) } })}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
    <CategoryCurtain ref={curtainRef} />
    </View>
  );
}

type Theme = (typeof PAGE_BY_SLUG)[PageSlug]['theme'];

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
    <View style={[styles.stat, divider && { borderLeftWidth: 1.5, borderLeftColor: theme.line, paddingLeft: 12 }]}>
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
  icon,
}: {
  label: string;
  selected: boolean;
  theme: Theme;
  onPress: () => void;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.pill, { borderColor: theme.line }, selected && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
      {icon && selected ? <MaterialIcons name="check" size={15} color={theme.onAccent} /> : null}
      <Text style={[styles.pillText, { color: selected ? theme.onAccent : theme.ink }]}>{label}</Text>
    </Pressable>
  );
}

function CategoryEventCard({ event, accent, index, onPress }: { event: EventItem; accent: string; index: number; onPress: () => void }) {
  const poster = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const range = rentangHarga(event);
  const open = event.status === 'aktif';
  const jam = formatJamWib(event.tanggal);
  const tiers = [...(event.kategori_tiket ?? [])].sort((a, b) => parseFloat(a.harga) - parseFloat(b.harga));

  return (
    <Animated.View entering={FadeInDown.duration(420).delay(180 + Math.min(index, 6) * 50)}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Lihat detail ${event.nama_event}`} onPress={onPress} style={styles.card}>
      <View style={styles.poster}>
        {poster ? (
          <Image source={{ uri: poster }} contentFit="cover" transition={200} style={StyleSheet.absoluteFill} />
        ) : (
          <View style={styles.posterEmpty}>
            <DText numberOfLines={3} style={{ fontSize: 28, lineHeight: 28, textAlign: 'center' }}>{event.nama_event}</DText>
          </View>
        )}
        <DateChip iso={event.tanggal} style={{ position: 'absolute', left: 10, top: 10 }} />
        {!open ? (
          <View style={styles.closed}><Text style={styles.closedText}>PENJUALAN DITUTUP</Text></View>
        ) : null}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.when}>{formatHariTanggal(event.tanggal)}{jam ? ` · ${jam}` : ''}</Text>
        <DText numberOfLines={2} style={styles.evTitle}>{event.nama_event}</DText>
        {event.artis?.nama ? (
          <View style={styles.meta}><MaterialIcons name="mic" size={15} color={Brand.gray} /><Text numberOfLines={1} style={styles.metaText}>{event.artis.nama}</Text></View>
        ) : null}
        <View style={styles.meta}><MaterialIcons name="place" size={15} color={Brand.gray} /><Text numberOfLines={2} style={styles.metaText}>{event.lokasi}</Text></View>
        {tiers.length ? (
          <Text numberOfLines={1} style={styles.tiers}>
            {tiers.length} kelas tiket · {tiers.slice(0, 2).map((t) => t.nama_kelas).join(', ')}{tiers.length > 2 ? '…' : ''}
          </Text>
        ) : (
          <Text style={styles.tiers}>Kelas tiket belum diumumkan.</Text>
        )}
        <View style={styles.buy}>
          <View>
            <Text style={styles.from}>{range && range.min !== range.max ? 'MULAI DARI' : 'HARGA'}</Text>
            <DText style={[styles.price, { color: accent }]}>{range ? formatRupiah(range.min) : '—'}</DText>
          </View>
          <View style={[styles.cta, !open && { backgroundColor: Brand.border }]}>
            <Text style={[styles.ctaText, !open && { color: Brand.gray }]}>{open ? 'Pilih tiket' : 'Ditutup'}</Text>
            {open ? <MaterialIcons name="arrow-forward" size={16} color={Brand.paper} /> : null}
          </View>
        </View>
      </View>
    </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 48, width: '100%', maxWidth: 720, alignSelf: 'center' },
  tabs: { gap: 10, paddingBottom: 18 },
  tab: { minWidth: 104, paddingVertical: 10, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1.5, gap: 1 },
  tabTop: { fontSize: 11, fontWeight: '600', letterSpacing: 1.6 },
  tabLabel: { fontSize: 21, lineHeight: 22 },
  tabCount: { fontSize: 11.5 },
  hero: { marginBottom: 18 },
  title: { marginTop: 6, fontSize: 56, lineHeight: 54 },
  tagline: { marginTop: 10, fontSize: 16, fontWeight: '700', lineHeight: 22 },
  blurb: { marginTop: 6, fontSize: 13.5, lineHeight: 20 },
  stats: { flexDirection: 'row', marginTop: 16, paddingVertical: 12, borderTopWidth: 1.5, borderBottomWidth: 1.5 },
  stat: { flex: 1, minWidth: 0 },
  statValue: { fontSize: 28, lineHeight: 30 },
  statLabel: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, marginTop: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1.5 },
  searchInput: { flex: 1, fontSize: 14.5, paddingVertical: 0 },
  chipRow: { gap: 8, paddingTop: 12 },
  pill: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5 },
  pillText: { fontSize: 13, fontWeight: '700' },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 14 },
  listCount: { fontSize: 12.5 },
  reset: { fontSize: 13, fontWeight: '800' },
  card: { borderRadius: 16, backgroundColor: Brand.authPaper, overflow: 'hidden' },
  poster: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Brand.poster },
  posterEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  closed: { position: 'absolute', right: 10, top: 10, paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, backgroundColor: 'rgba(17,24,39,0.82)' },
  closedText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800', letterSpacing: 1 },
  cardBody: { padding: 16 },
  when: { color: Brand.authPaperMuted, fontSize: 12.5, fontWeight: '600' },
  evTitle: { marginTop: 6, fontSize: 30, lineHeight: 30, color: Brand.authPaperInk },
  meta: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 7 },
  metaText: { flex: 1, color: Brand.authPaperMuted, fontSize: 13.5, lineHeight: 19 },
  tiers: { marginTop: 12, color: Brand.authPaperMuted, fontSize: 12.5 },
  buy: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: 2, borderStyle: 'dashed', borderTopColor: Brand.authPaperLine },
  from: { color: Brand.authPaperMuted, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4 },
  price: { fontSize: 30, lineHeight: 30 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: Brand.ink },
  ctaText: { color: Brand.paper, fontSize: 14, fontWeight: '800' },
});
