import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackPill, BrandButton, DText, EmptyState, Skeleton } from '@/components/ui/brand';
import PurchaseDock, { DOCK_SPACE } from '@/components/pembelian/purchase-dock';
import Grain from '@/components/ui/grain';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import {
  addToWishlist,
  fetchEventById,
  fetchWishlistIds,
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
  const { width, height } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'deskripsi' | 'profil'>('deskripsi');
  const [saved, setSaved] = useState(false);
  const [savingWish, setSavingWish] = useState(false);
  const [notice, setNotice] = useState('');
  const [expanded, setExpanded] = useState(false);
  // Rasio asli poster (lebar/tinggi), dibaca saat gambar termuat supaya kotak poster pas tanpa pita kosong.
  const [posterRatio, setPosterRatio] = useState(16 / 9);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, ids] = await Promise.all([fetchEventById(id), fetchWishlistIds().catch((): number[] => [])]);
      setEvent(data);
      setSaved(ids.includes(data.id));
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
  const body = tab === 'deskripsi'
    ? event.deskripsi || 'Belum ada deskripsi untuk event ini.'
    : event.artis?.bio || 'Belum ada profil kreator untuk event ini.';
  const panjang = body.length > 220;
  // Poster lanskap memenuhi lebar; poster portrait dibatasi tingginya (±52% tinggi layar) lalu dipusatkan.
  const maxPosterW = width - 32;
  const maxPosterH = Math.round(height * 0.5);
  const ratio = Math.min(2.2, Math.max(0.6, posterRatio));
  const posterW = Math.min(maxPosterW, Math.round(maxPosterH * ratio));

  const buyButton = saleOpen ? (
    <BrandButton label="Beli tiket" icon="arrow-forward" onPress={buy} />
  ) : (
    <BrandButton label={STATUS_LABEL[event.status] ?? 'Tidak tersedia'} tone="ghostDark" disabled onPress={() => undefined} />
  );

  return (
    <View style={styles.page}>
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: DOCK_SPACE + insets.bottom }}>
        {/* ===== poster utuh di atas latar buram ===== */}
        <View style={[styles.hero, { paddingTop: insets.top + 60 }]}>
          {poster ? <Image source={{ uri: poster }} contentFit="cover" blurRadius={30} style={[StyleSheet.absoluteFill, { opacity: 0.45 }]} /> : null}
          <LinearGradient colors={['rgba(31,41,55,0.35)', 'rgba(31,41,55,0.9)']} style={StyleSheet.absoluteFill} />
          <Grain />
          <View style={[styles.posterBox, { width: posterW, aspectRatio: poster ? ratio : 16 / 9 }]}>
            {poster ? (
              <Image
                source={{ uri: poster }}
                accessibilityLabel={event.nama_event}
                contentFit="cover"
                transition={250}
                onLoad={(e) => {
                  const { width: w, height: h } = e.source;
                  if (w > 0 && h > 0) setPosterRatio(w / h);
                }}
                style={StyleSheet.absoluteFill}
              />
            ) : (
              <View style={styles.posterEmpty}>
                <DText numberOfLines={4} style={{ color: 'rgba(255,255,255,0.6)', fontSize: 26, lineHeight: 26, textAlign: 'center' }}>{event.nama_event}</DText>
              </View>
            )}
          </View>
        </View>

        {/* ===== lembar isi (menimpa poster) ===== */}
        <View style={styles.sheet}>
          <View style={styles.chips}>
            <View style={styles.chip}><Text style={styles.chipText}>{kategori.toUpperCase()}</Text></View>
            {!saleOpen ? <View style={[styles.chip, { backgroundColor: '#E5E7EB' }]}><Text style={[styles.chipText, { color: Brand.gray }]}>{(STATUS_LABEL[event.status] ?? event.status).toUpperCase()}</Text></View> : null}
          </View>
          <DText style={styles.title}>{event.nama_event}</DText>
          <View style={styles.byRow}>
            <Text style={styles.byText}>oleh <Text style={{ color: Brand.ink, fontWeight: '800' }}>{creator}</Text></Text>
            {event.artis ? <MaterialIcons name="verified" size={16} color={Brand.teal} /> : null}
          </View>

          <View style={styles.facts}>
            <View style={styles.fact}>
              <View style={styles.factIcon}><MaterialIcons name="event" size={20} color={Brand.ink} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.factTitle}>{formatHariTanggal(event.tanggal)}</Text>
                <Text style={styles.factSub}>{jam || 'Jam menyusul'}</Text>
              </View>
            </View>
            <View style={styles.fact}>
              <View style={styles.factIcon}><MaterialIcons name="place" size={20} color={Brand.ink} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.factTitle}>{event.lokasi}</Text>
                {event.kota ? <Text style={styles.factSub}>{event.kota}</Text> : null}
              </View>
            </View>
          </View>

          {notice ? <View style={{ marginTop: 14 }}><ErrorBanner message={notice} /></View> : null}

          {/* deskripsi / profil kreator */}
          <View style={styles.segment} accessibilityRole="tablist">
            {([
              ['deskripsi', 'Deskripsi'],
              ['profil', 'Profil kreator'],
            ] as const).map(([key, label]) => {
              const selected = tab === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  onPress={() => { setTab(key); setExpanded(false); }}
                  style={[styles.segBtn, selected && styles.segBtnOn]}>
                  <Text style={[styles.segText, selected && { color: Brand.ink }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text numberOfLines={expanded || !panjang ? undefined : 5} style={styles.prose}>{body}</Text>
          {panjang ? (
            <Pressable accessibilityRole="button" onPress={() => setExpanded((v) => !v)} style={styles.more} hitSlop={6}>
              <Text style={styles.moreText}>{expanded ? 'Tampilkan lebih sedikit' : 'Baca selengkapnya'}</Text>
              <MaterialIcons name={expanded ? 'expand-less' : 'expand-more'} size={18} color={Brand.teal} />
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {/* tombol melayang: kembali, simpan, bagikan */}
      <View style={[styles.floatRow, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={goBack} hitSlop={6} style={styles.round}>
          <MaterialIcons name="arrow-back" size={22} color="#FFFFFF" />
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
            disabled={savingWish}
            onPress={() => void toggleWishlist()}
            hitSlop={6}
            style={[styles.round, savingWish && { opacity: 0.5 }]}>
            <MaterialIcons name={saved ? 'favorite' : 'favorite-border'} size={21} color={saved ? '#FB7185' : '#FFFFFF'} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Bagikan" onPress={() => void share()} hitSlop={6} style={styles.round}>
            <MaterialIcons name="share" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      <PurchaseDock label={priceLabel.toUpperCase()} amount={price}>
        {buyButton}
      </PurchaseDock>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Brand.paper },
  hero: { backgroundColor: Brand.ink, overflow: 'hidden', paddingHorizontal: 16, paddingBottom: 44, alignItems: 'center' },
  posterBox: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#2B3645',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  posterEmpty: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 18 },
  sheet: { marginTop: -24, paddingHorizontal: 16, paddingTop: 20, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: Brand.paper },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999, backgroundColor: Brand.gold },
  chipText: { color: Brand.ink, fontSize: 10.5, fontWeight: '800', letterSpacing: 1.1 },
  title: { marginTop: 10, fontSize: 28, lineHeight: 29 },
  byRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 5 },
  byText: { color: Brand.gray, fontSize: 14 },
  facts: { marginTop: 18, gap: 12 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line },
  factIcon: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(245,158,11,0.18)' },
  factTitle: { color: Brand.ink, fontSize: 14.5, fontWeight: '700', lineHeight: 20 },
  factSub: { marginTop: 1, color: Brand.gray, fontSize: 12.5 },
  segment: { flexDirection: 'row', marginTop: 22, padding: 4, borderRadius: 999, backgroundColor: 'rgba(31,41,55,0.07)' },
  segBtn: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  segBtnOn: { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segText: { color: Brand.gray, fontSize: 13.5, fontWeight: '700' },
  prose: { marginTop: 14, fontSize: 14.5, lineHeight: 23, color: '#4B5563' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6, alignSelf: 'flex-start', minHeight: 36 },
  moreText: { color: Brand.teal, fontSize: 13.5, fontWeight: '700' },
  floatRow: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  round: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(17,24,39,0.55)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
});
