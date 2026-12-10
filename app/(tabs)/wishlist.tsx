import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import PaperTicket from '@/components/pembelian/paper-ticket';
import { BrandButton, DText, EmptyState, FlyerHero, Skeleton, StatusBadge } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { Brand } from '@/constants/theme';
import { fetchWishlist, formatRupiah, getImageUrl, removeFromWishlist, type EventItem } from '@/utils/api';
import { formatHariTanggal, formatJamWib, ketersediaan, rentangHarga, sisaOf } from '@/utils/format';

const TIER_PREVIEW = 3;
const pad = (n: number) => String(n).padStart(2, '0');

export default function WishlistScreen() {
  const bottomSpace = useTabBarSpace();
  const router = useRouter();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [onlyBuyable, setOnlyBuyable] = useState(false);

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
  const termurah = useMemo(
    () => buyable.reduce<number | null>((min, event) => {
      const range = rentangHarga(event);
      return range && (min === null || range.min < min) ? range.min : min;
    }, null),
    [buyable]
  );
  const list = onlyBuyable ? buyable : events;
  const ready = !loading && !error;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={Brand.gold} />}
        showsVerticalScrollIndicator={false}>
        <FlyerHero
          kicker="Event yang kamu simpan"
          title="Wishlist"
          stampLabel="Wishlist"
          stampValue={ready ? pad(events.length) : '…'}
          tagline={ready && events.length > 0 ? 'Event yang ingin kamu datangi.' : 'Simpan event favoritmu di sini.'}
          blurb="Pantau harga dan ketersediaan tiket, lalu beli begitu kamu siap."
          stats={[
            { value: ready ? events.length : '—', label: 'Disimpan' },
            { value: ready ? buyable.length : '—', label: 'Bisa dibeli' },
            { value: ready ? (termurah !== null ? formatRupiah(termurah) : '—') : '—', label: 'Termurah' },
          ]}
        />

        {error ? (
          <View style={{ marginTop: 22 }}>
            <ErrorBanner message={error} />
            <Pressable onPress={() => { setLoading(true); void load(true); }} style={styles.retry}><Text style={styles.retryText}>Coba lagi</Text></Pressable>
          </View>
        ) : null}

        {loading ? (
          <View style={{ marginTop: 26 }}><Skeleton height={300} style={{ backgroundColor: 'rgba(255,244,220,0.12)' }} /></View>
        ) : events.length === 0 ? (
          <View style={{ marginTop: 26 }}>
            <EmptyState
              dark
              icon="favorite-border"
              title="Wishlist masih kosong"
              text="Tekan ikon hati pada event yang kamu suka, dan event itu akan tersimpan di sini."
              action={<BrandButton label="Jelajahi event" icon="arrow-forward" onPress={() => router.navigate('/(tabs)/explore')} />}
            />
          </View>
        ) : (
          <>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: onlyBuyable }}
              onPress={() => setOnlyBuyable((value) => !value)}
              style={[styles.toggle, onlyBuyable && { backgroundColor: Brand.gold, borderColor: Brand.gold }]}>
              <MaterialIcons name={onlyBuyable ? 'check-box' : 'check-box-outline-blank'} size={20} color={onlyBuyable ? Brand.ink : '#FFF4DC'} />
              <Text style={[styles.toggleText, onlyBuyable && { color: Brand.ink }]}>Hanya yang bisa dibeli</Text>
            </Pressable>
            <Text style={styles.count} accessibilityLiveRegion="polite">Menampilkan {list.length} dari {events.length} event</Text>

            {list.length === 0 ? (
              <EmptyState dark icon="search" title="Tidak ada yang cocok" text="Tidak ada event yang bisa dibeli saat ini." />
            ) : (
              <View style={{ gap: 26 }}>
                {list.map((event, index) => {
                  const { bisaBeli, label } = ketersediaan(event);
                  const jam = formatJamWib(event.tanggal);
                  const range = rentangHarga(event);
                  const tiers = [...(event.kategori_tiket ?? [])].sort((a, b) => parseFloat(a.harga) - parseFloat(b.harga));
                  const visible = tiers.slice(0, TIER_PREVIEW);
                  return (
                    <PaperTicket
                      key={event.id}
                      index={index}
                      busy={removingId === event.id}
                      hole={Brand.wishlistBg}
                      posterUrl={getImageUrl(event.poster ?? event.image_url ?? event.banner)}
                      title={event.nama_event}
                      dateIso={event.tanggal}
                      overlay={
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Hapus ${event.nama_event} dari wishlist`}
                          disabled={removingId === event.id}
                          onPress={() => void remove(event)}
                          style={styles.heart}>
                          <MaterialIcons name="favorite" size={20} color="#E11D48" />
                        </Pressable>
                      }
                      main={
                        <Pressable accessibilityRole="button" onPress={() => openEvent(event)}>
                          <StatusBadge label={label} tone={bisaBeli ? 'ok' : 'off'} />
                          <Text style={styles.when}>{formatHariTanggal(event.tanggal)}{jam ? ` · ${jam}` : ''}</Text>
                          <DText style={styles.evTitle}>{event.nama_event}</DText>
                          {event.artis?.nama ? (
                            <View style={styles.metaRow}>
                              <MaterialIcons name="mic" size={15} color={Brand.authPaperMuted} />
                              <Text style={styles.metaText}>{event.artis.nama}</Text>
                            </View>
                          ) : null}
                          <View style={styles.metaRow}>
                            <MaterialIcons name="place" size={15} color={Brand.authPaperMuted} />
                            <Text style={styles.metaText}>{event.lokasi}</Text>
                          </View>
                          {event.artis?.genre ? <View style={styles.tags}><Text style={styles.tag}>{event.artis.genre}</Text></View> : null}
                        </Pressable>
                      }
                      stub={
                        <View>
                          <View style={styles.stubHead}>
                            <Text style={styles.stubTitle}>KELAS TIKET</Text>
                            <Text style={styles.stubCount}>{tiers.length} kelas</Text>
                          </View>
                          {tiers.length === 0 ? (
                            <Text style={styles.noTier}>Kelas tiket belum diumumkan.</Text>
                          ) : (
                            <View style={{ marginTop: 6 }}>
                              {visible.map((tier, i) => {
                                const sisa = sisaOf(tier);
                                return (
                                  <View key={tier.id} style={[styles.tierRow, i > 0 && { borderTopWidth: 1, borderTopColor: Brand.authPaperLine }]}>
                                    <View style={{ flex: 1 }}>
                                      <Text style={styles.tierName}>{tier.nama_kelas}</Text>
                                      <Text style={styles.tierLeft}>{sisa === 0 ? 'Habis terjual' : `${sisa.toLocaleString('id-ID')} tersisa`}</Text>
                                    </View>
                                    <DText weight="extra" style={styles.tierPrice}>{sisa === 0 ? 'Habis' : formatRupiah(tier.harga)}</DText>
                                  </View>
                                );
                              })}
                              {tiers.length > visible.length ? (
                                <Pressable onPress={() => openEvent(event)} style={styles.more}>
                                  <Text style={styles.moreText}>+ {tiers.length - visible.length} kelas lainnya</Text>
                                </Pressable>
                              ) : null}
                            </View>
                          )}
                          <View style={styles.buy}>
                            <View>
                              <Text style={styles.from}>{range && range.min !== range.max ? 'MULAI DARI' : 'HARGA'}</Text>
                              <DText style={styles.fromPrice}>{range ? formatRupiah(range.min) : '—'}</DText>
                            </View>
                            <View style={styles.actions}>
                              <BrandButton compact tone="ghost" label="Detail" onPress={() => openEvent(event)} />
                              {bisaBeli ? (
                                <BrandButton
                                  compact
                                  tone="ink"
                                  label="Beli tiket"
                                  icon="arrow-forward"
                                  onPress={() => router.push({ pathname: '/pembelian/tiket/[id]', params: { id: String(event.id) } })}
                                />
                              ) : null}
                            </View>
                          </View>
                        </View>
                      }
                    />
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.wishlistBg },
  content: { paddingHorizontal: 16, paddingTop: 44, paddingBottom: 40, width: '100%', maxWidth: 720, alignSelf: 'center', flexGrow: 1 },
  retry: { alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 4 },
  retryText: { color: Brand.gold, fontSize: 13, fontWeight: '800' },
  toggle: { alignSelf: 'flex-start', marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,244,220,0.3)' },
  toggleText: { color: '#FFF4DC', fontSize: 13.5, fontWeight: '700' },
  count: { color: 'rgba(255,244,220,0.76)', fontSize: 12.5, marginTop: 12, marginBottom: 18 },
  heart: { position: 'absolute', right: 12, top: 12, width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  when: { marginTop: 12, color: Brand.authPaperMuted, fontSize: 13, fontWeight: '600' },
  evTitle: { marginTop: 6, fontSize: 34, lineHeight: 32, color: Brand.authPaperInk },
  metaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 8 },
  metaText: { flex: 1, color: Brand.authPaperMuted, fontSize: 13.5, lineHeight: 19 },
  tags: { flexDirection: 'row', gap: 8, marginTop: 12 },
  tag: { paddingVertical: 4, paddingHorizontal: 11, borderRadius: 999, borderWidth: 1.5, borderColor: Brand.authPaperLine, color: Brand.authPaperInk, fontSize: 12.5, fontWeight: '600', overflow: 'hidden' },
  stubHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  stubTitle: { color: Brand.authPaperMuted, fontSize: 11.5, fontWeight: '700', letterSpacing: 1.6 },
  stubCount: { color: Brand.authPaperMuted, fontSize: 12, fontWeight: '600' },
  noTier: { marginTop: 8, color: Brand.authPaperMuted, fontSize: 13.5 },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  tierName: { color: Brand.authPaperInk, fontSize: 14.5, fontWeight: '600' },
  tierLeft: { marginTop: 2, color: Brand.authPaperMuted, fontSize: 12 },
  tierPrice: { fontSize: 20, lineHeight: 20, color: Brand.authPaperInk },
  more: { paddingVertical: 8 },
  moreText: { color: Brand.teal, fontSize: 13.5, fontWeight: '700' },
  buy: { marginTop: 14, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  from: { color: Brand.authPaperMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  fromPrice: { fontSize: 30, lineHeight: 30, color: Brand.authPaperInk },
  actions: { flexDirection: 'row', gap: 8 },
});
