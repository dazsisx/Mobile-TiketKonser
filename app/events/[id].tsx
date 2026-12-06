import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackPill, BrandButton, DateChip, DText, EmptyState, Kicker, Ribbon, Skeleton } from '@/components/ui/brand';
import Grain from '@/components/ui/grain';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import {
  addToWishlist,
  fetchEventById,
  fetchWishlist,
  formatTanggal,
  getHargaTermurah,
  getImageUrl,
  removeFromWishlist,
  type EventItem,
} from '@/utils/api';
import { formatHariTanggal, formatJamWib, rentangHarga } from '@/utils/format';
import { kategoriLabel } from '@/utils/kategori';

const STATUS_LABEL: Record<string, string> = {
  aktif: 'Penjualan dibuka',
  ditutup: 'Penjualan ditutup',
  draft: 'Belum dibuka',
  selesai: 'Acara selesai',
};

export default function EventDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'deskripsi' | 'profil'>('deskripsi');
  const [saved, setSaved] = useState(false);
  const [savingWish, setSavingWish] = useState(false);
  const [notice, setNotice] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const descY = useRef(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, wishlist] = await Promise.all([fetchEventById(id), fetchWishlist().catch(() => [])]);
      setEvent(data);
      setSaved(wishlist.some((item) => item.id === data.id));
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Event gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }

  async function toggleWishlist() {
    if (!event || savingWish) return;
    setSavingWish(true);
    setNotice('');
    try {
      if (saved) await removeFromWishlist(event.id);
      else await addToWishlist(event.id);
      setSaved(!saved);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'Wishlist gagal diperbarui.');
    } finally {
      setSavingWish(false);
    }
  }

  async function share() {
    if (!event) return;
    try {
      await Share.share({
        title: event.nama_event,
        message: `${event.nama_event} · ${formatHariTanggal(event.tanggal)} · ${event.lokasi}`,
      });
    } catch {
      /* dibatalkan pengguna */
    }
  }

  function buy() {
    if (!event) return;
    router.push({ pathname: '/pembelian/tiket/[id]', params: { id: String(event.id) } });
  }

  if (loading) {
    return (
      <View style={styles.page}>
        <View style={{ backgroundColor: Brand.ink, paddingTop: insets.top + 14, paddingHorizontal: 16, paddingBottom: 26, gap: 14 }}>
          <BackPill onPress={goBack} />
          <Skeleton height={190} style={{ backgroundColor: 'rgba(255,255,255,0.12)' }} />
          <Skeleton height={44} style={{ backgroundColor: 'rgba(255,255,255,0.12)', width: '70%' }} />
        </View>
      </View>
    );
  }

  if (error || !event) {
    return (
      <SafeAreaView style={styles.page}>
        <View style={{ padding: 16, gap: 18 }}>
          <BackPill onPress={goBack} dark={false} />
          <EmptyState
            icon="error-outline"
            title="Event tidak ditemukan"
            text={error || 'Event tidak tersedia.'}
            action={<BrandButton label="Coba lagi" tone="ink" onPress={() => void load()} />}
          />
        </View>
      </SafeAreaView>
    );
  }

  const poster = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const kategori = kategoriLabel(event);
  const jam = formatJamWib(event.tanggal);
  const range = rentangHarga(event);
  const priceLabel = range && range.min !== range.max ? 'Harga tiket mulai' : 'Harga tiket';
  const price = getHargaTermurah(event.kategori_tiket);
  const saleOpen = event.status === 'aktif';
  const creator = event.artis?.nama ?? 'Promotor';

  const buyButton = saleOpen ? (
    <BrandButton label="Beli tiket" icon="arrow-forward" onPress={buy} />
  ) : (
    <BrandButton label={STATUS_LABEL[event.status] ?? 'Tidak tersedia'} tone="ghostDark" disabled onPress={() => undefined} />
  );

  return (
    <View style={styles.page}>
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        {/* ===== hero gelap ===== */}
        <View style={styles.hero}>
          {poster ? <Image source={{ uri: poster }} contentFit="cover" blurRadius={26} style={[StyleSheet.absoluteFill, { opacity: 0.32 }]} /> : null}
          <LinearGradient colors={['rgba(31,41,55,0.55)', 'rgba(31,41,55,0.92)']} style={StyleSheet.absoluteFill} />
          <Grain />
          <View style={{ paddingTop: insets.top + 14, paddingHorizontal: 16, paddingBottom: 34 }}>
            <BackPill onPress={goBack} />
            <View style={styles.posterWrap}>
              {poster ? (
                <Image source={{ uri: poster }} accessibilityLabel={event.nama_event} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} />
              ) : (
                <View style={styles.posterEmpty}>
                  <DText numberOfLines={3} style={{ color: 'rgba(255,255,255,0.55)', fontSize: 34, lineHeight: 32, textAlign: 'center' }}>{event.nama_event}</DText>
                </View>
              )}
              <DateChip iso={event.tanggal} tone="gold" large style={{ position: 'absolute', right: 12, top: 12 }} />
            </View>

            <View style={{ marginTop: 22 }}>
              <Kicker>{kategori}</Kicker>
              <DText style={styles.title}>{event.nama_event}</DText>
              <View style={styles.byRow}>
                <Text style={styles.byText}>oleh <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{creator}</Text></Text>
                {event.artis ? <MaterialIcons name="verified" size={17} color={Brand.mint} /> : null}
              </View>
              {event.deskripsi ? (
                <View style={{ marginTop: 14 }}>
                  <Text numberOfLines={2} style={styles.excerpt}>{event.deskripsi}</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setTab('deskripsi');
                      scrollRef.current?.scrollTo({ y: descY.current, animated: true });
                    }}
                    style={styles.excerptLink}>
                    <Text style={styles.excerptLinkText}>Baca deskripsi lengkap</Text>
                    <MaterialIcons name="expand-more" size={18} color={Brand.gold} />
                  </Pressable>
                </View>
              ) : null}
            </View>

            <View style={styles.facts}>
              <View style={styles.fact}>
                <MaterialIcons name="place" size={19} color={Brand.gold} />
                <Text style={styles.factText}>{event.lokasi}</Text>
              </View>
              <View style={styles.fact}>
                <MaterialIcons name="calendar-today" size={18} color={Brand.gold} />
                <Text style={styles.factText}>{formatHariTanggal(event.tanggal)}{jam ? ` · ${jam}` : ''}</Text>
              </View>
            </View>

            <View style={{ marginTop: 22 }}>
              <Text style={styles.ctaFrom}>{priceLabel.toUpperCase()}</Text>
              <DText style={styles.ctaPrice}>{price}</DText>
            </View>
            <View style={styles.secondRow}>
              <BrandButton
                compact
                tone="ghostDark"
                icon={saved ? 'favorite' : 'favorite-border'}
                trailing={false}
                label={saved ? 'Disimpan' : 'Simpan'}
                loading={savingWish}
                onPress={() => void toggleWishlist()}
                style={{ flex: 1 }}
              />
              <BrandButton compact tone="ghostDark" icon="share" trailing={false} label="Bagikan" onPress={() => void share()} style={{ flex: 1 }} />
            </View>
            {notice ? <View style={{ marginTop: 12 }}><ErrorBanner message={notice} /></View> : null}
          </View>
        </View>

        <Ribbon words={[kategori]} bg={Brand.gold} color={Brand.ink} />

        {/* ===== ringkasan ===== */}
        <View style={styles.stats}>
          {[
            { value: formatTanggal(event.tanggal), label: 'Tanggal' },
            { value: jam || 'Menyusul', label: 'Waktu' },
            { value: STATUS_LABEL[event.status] ?? event.status, label: 'Status' },
          ].map((stat, index) => (
            <View key={stat.label} style={[styles.stat, index > 0 && { borderTopWidth: 1.5, borderTopColor: Brand.line }]}>
              <DText weight="extra" style={styles.statValue}>{stat.value}</DText>
              <Text style={styles.statLabel}>{stat.label.toUpperCase()}</Text>
            </View>
          ))}
        </View>

        {/* ===== deskripsi / profil ===== */}
        <View style={styles.descSection} onLayout={(e) => { descY.current = e.nativeEvent.layout.y; }}>
          <View style={styles.tabs} accessibilityRole="tablist">
            {([
              ['deskripsi', 'Deskripsi', 'description'],
              ['profil', 'Profil kreator', 'person'],
            ] as const).map(([key, label, icon]) => {
              const selected = tab === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => setTab(key)}
                  style={[styles.tab, selected && styles.tabSelected]}>
                  <MaterialIcons name={icon} size={19} color={selected ? Brand.ink : Brand.grayLight} />
                  <DText style={[styles.tabText, { color: selected ? Brand.ink : Brand.grayLight }]}>{label}</DText>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.prose}>
            {tab === 'deskripsi'
              ? event.deskripsi || 'Belum ada deskripsi untuk event ini.'
              : event.artis?.bio || 'Belum ada profil kreator untuk event ini.'}
          </Text>
        </View>
      </ScrollView>

      {/* bar beli tetap di bawah */}
      <View style={[styles.dock, { paddingBottom: 12 + insets.bottom }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.dockFrom}>{priceLabel.toUpperCase()}</Text>
          <DText style={styles.dockPrice}>{price}</DText>
        </View>
        <View style={{ minWidth: 150 }}>{buyButton}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Brand.paper },
  hero: { backgroundColor: Brand.ink, overflow: 'hidden' },
  posterWrap: {
    marginTop: 18,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#2B3645',
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
  posterEmpty: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 18 },
  title: { marginTop: 8, color: '#FFFFFF', fontSize: 48, lineHeight: 44 },
  byRow: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  byText: { color: 'rgba(255,255,255,0.75)', fontSize: 15 },
  excerpt: { color: 'rgba(255,255,255,0.78)', fontSize: 14.5, lineHeight: 22 },
  excerptLink: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 8, alignSelf: 'flex-start', minHeight: 36 },
  excerptLinkText: { color: Brand.gold, fontSize: 13.5, fontWeight: '700', textDecorationLine: 'underline' },
  facts: { marginTop: 18, gap: 11 },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  factText: { flex: 1, color: 'rgba(255,255,255,0.9)', fontSize: 15, lineHeight: 21 },
  ctaFrom: { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '700', letterSpacing: 1.6 },
  ctaPrice: { marginTop: 2, color: '#FFFFFF', fontSize: 40, lineHeight: 40 },
  secondRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stats: { marginHorizontal: 16, marginTop: 28, borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: Brand.line },
  stat: { paddingVertical: 14 },
  statValue: { fontSize: 28, lineHeight: 28 },
  statLabel: { marginTop: 5, fontSize: 11, fontWeight: '700', letterSpacing: 1.6, color: Brand.gray },
  descSection: { marginTop: 40, paddingHorizontal: 16 },
  tabs: { flexDirection: 'row', gap: 26, borderBottomWidth: 1.5, borderBottomColor: Brand.line },
  tab: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingBottom: 12, marginBottom: -1.5, borderBottomWidth: 3, borderBottomColor: 'transparent', minHeight: 44 },
  tabSelected: { borderBottomColor: Brand.gold },
  tabText: { fontSize: 24, lineHeight: 26 },
  prose: { marginTop: 20, fontSize: 15.5, lineHeight: 27, color: '#4B5563' },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: Brand.ink,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  dockFrom: { color: 'rgba(255,255,255,0.65)', fontSize: 10.5, fontWeight: '700', letterSpacing: 1.5 },
  dockPrice: { color: '#FFFFFF', fontSize: 28, lineHeight: 28 },
});
