import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DateChip, DText } from '@/components/ui/brand';
import Grain from '@/components/ui/grain';
import { Brand } from '@/constants/theme';
import { getHargaTermurah, getImageUrl, type EventItem } from '@/utils/api';

const SLIDE_MS = 6000;
/** Tinggi panel info di bawah poster pada layout ponsel (chip, judul, harga + tombol, pagination). */
const PHONE_INFO_H = 204;
/** Warna panel/overlay diturunkan dari Brand.ink (#1F2937) supaya tetap senada dengan identitas website. */
const PANEL = 'rgba(17,24,39,0.8)';
const SHADE = 'rgba(17,24,39,0.45)';
const PANEL_SOLID = '#111827';
/**
 * Latar blur. Blur membuat tepi gambar memudar (transparan), sehingga lapisan latar dibuat lebih besar dari
 * container (BLEED) dan dipotong oleh overflow hidden: tepi yang memudar tidak pernah terlihat.
 */
const BLUR = 30;
const BLEED = BLUR * 2;

/** Ukuran dan jarak banner untuk lebar layar tertentu (ponsel kecil/besar, tablet, desktop). */
function getLayout(width: number) {
  const isWide = width >= 768;
  const contentW = Math.min(width, 1120);
  const pad = isWide ? 32 : 16;
  const gap = 40;
  const wideH = width >= 1024 ? 440 : 380;
  const posterColW = isWide ? Math.round((contentW - pad * 2 - gap) * 0.5) : 0;
  // Area poster berukuran TETAP untuk semua slide (ponsel: rasio 4:3, dibatasi 460) supaya banner tidak bergeser.
  const stageH = isWide ? wideH - 48 : Math.min(Math.round(width * 0.75), 460);
  const height = isWide ? wideH : stageH + PHONE_INFO_H;
  const titleSize = width >= 1024 ? 44 : width >= 768 ? 36 : width >= 420 ? 28 : width >= 360 ? 25 : 23;
  const priceSize = isWide ? 28 : 22;
  return { isWide, contentW, pad, gap, wideH, posterColW, stageH, height, titleSize, priceSize };
}

type LayoutInfo = ReturnType<typeof getLayout>;

function SegmentFill() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: SLIDE_MS, easing: Easing.linear });
  }, [progress]);
  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return <Animated.View style={[styles.segFill, style]} />;
}

function Slide({
  event,
  width,
  layout,
  onOpen,
}: {
  event: EventItem;
  width: number;
  layout: LayoutInfo;
  onOpen: (event: EventItem) => void;
}) {
  const { isWide, contentW, pad, gap, wideH, posterColW, stageH, height, titleSize, priceSize } = layout;
  const url = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const closed = event.status === 'ditutup';
  const hasPrice = Boolean(event.kategori_tiket?.length);

  const info = (
    <>
      <View style={styles.metaRow}>
        <DateChip iso={event.tanggal} tone="gold" large={isWide} />
        <View style={styles.loc}>
          <MaterialIcons name="place" size={isWide ? 18 : 16} color={Brand.gold} />
          <Text numberOfLines={1} style={[styles.locText, isWide && { fontSize: 16 }]}>{event.lokasi}</Text>
        </View>
      </View>

      <DText
        numberOfLines={2}
        style={[styles.title, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.05), marginTop: isWide ? 14 : 8 }]}>
        {event.nama_event}
      </DText>

      <View style={[styles.actionRow, { marginTop: isWide ? 20 : 10 }]}>
        {hasPrice && !closed ? (
          <View style={styles.priceBox}>
            <Text style={styles.priceLabel}>MULAI DARI</Text>
            <DText numberOfLines={1} style={[styles.price, { fontSize: priceSize, lineHeight: priceSize + 2 }]}>
              {getHargaTermurah(event.kategori_tiket)}
            </DText>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        <View style={[styles.cta, isWide && styles.ctaWide]}>
          <Text style={[styles.ctaText, isWide && { fontSize: 16 }]}>{closed ? 'Tiket ditutup' : 'Beli tiket'}</Text>
          <MaterialIcons name="arrow-forward" size={isWide ? 18 : 16} color={Brand.ink} />
        </View>
      </View>
    </>
  );

  /** Lapisan depan: poster asli, rasio asli, utuh (contain), di tengah area poster. */
  const foreground = url ? (
    <Image source={{ uri: url }} contentFit="contain" contentPosition="center" cachePolicy="memory-disk" style={StyleSheet.absoluteFill} />
  ) : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Lihat detail ${event.nama_event}`}
      onPress={() => onOpen(event)}
      style={{ width }}>
      <View style={{ width, height, backgroundColor: PANEL_SOLID, overflow: 'hidden' }}>
        {/* Lapisan belakang: poster yang sama, cover + blur, dibuat lebih besar dari container agar tepinya tidak memudar */}
        {url ? (
          <Image
            source={{ uri: url }}
            contentFit="cover"
            blurRadius={BLUR}
            cachePolicy="memory-disk"
            style={{ position: 'absolute', top: -BLEED, left: -BLEED, right: -BLEED, bottom: -BLEED }}
          />
        ) : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: SHADE }]} />
        <Grain />

        {isWide ? (
          <View style={[styles.wideRow, { width: contentW, height: wideH, paddingHorizontal: pad, gap }]}>
            <View style={{ width: posterColW, height: stageH }}>{foreground}</View>
            <View style={styles.wideInfo}>{info}</View>
          </View>
        ) : (
          <>
            <View style={{ width, height: stageH }}>{foreground}</View>
            <View style={[styles.phoneInfo, { height: PHONE_INFO_H, paddingHorizontal: pad }]}>{info}</View>
          </>
        )}
      </View>
    </Pressable>
  );
}

/**
 * Banner hero beranda.
 * Poster dirender dengan dua lapisan dari sumber gambar yang sama:
 *   - belakang: cover + blur + overlay (selalu memenuhi area, tanpa celah);
 *   - depan: contain (rasio asli, seluruh isi poster terlihat, di tengah).
 * Area poster berukuran tetap untuk semua slide, jadi banner tidak bergeser saat slide berganti.
 * - Ponsel: area poster 4:3 (maks 460) lalu panel info di bawahnya.
 * - Tablet/desktop (>= 768): poster di kiri, info di kanan, konten dibatasi 1120px.
 */
export default function HomeBanner({ events, onOpen }: { events: EventItem[]; onOpen: (event: EventItem) => void }) {
  const { width } = useWindowDimensions();
  const layout = getLayout(width);
  const { isWide, contentW, pad, gap, posterColW, height } = layout;

  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = events.length;

  function go(index: number) {
    setActive(index);
    ref.current?.scrollTo({ x: index * width, animated: true });
  }

  // Geser otomatis; berhenti sementara selagi pengguna menyeret banner.
  useEffect(() => {
    if (total < 2 || paused) return;
    const timer = setTimeout(() => go((active + 1) % total), SLIDE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, total, width, paused]);

  // Pada layout lebar, pagination sejajar dengan kolom info (kanan poster).
  const padLeft = isWide ? pad + posterColW + gap : pad;

  return (
    <View style={{ height, backgroundColor: PANEL_SOLID, overflow: 'hidden' }}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={StyleSheet.absoluteFill}
        onScrollBeginDrag={() => setPaused(true)}
        onMomentumScrollEnd={(event) => {
          setActive(Math.round(event.nativeEvent.contentOffset.x / width));
          setPaused(false);
        }}>
        {events.map((event) => (
          <Slide key={event.id} event={event} width={width} layout={layout} onOpen={onOpen} />
        ))}
      </ScrollView>

      {total > 1 ? (
        <View style={styles.bottom} pointerEvents="box-none">
          <View style={[styles.bottomInner, { width: contentW, paddingLeft: padLeft, paddingRight: pad }]} pointerEvents="box-none">
            <View style={styles.segs}>
              {events.map((event, index) => (
                <Pressable
                  key={event.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Ke banner ${index + 1}`}
                  accessibilityState={{ selected: index === active }}
                  onPress={() => go(index)}
                  hitSlop={{ top: 14, bottom: 14 }}
                  style={styles.seg}>
                  {index < active ? <View style={[styles.segFill, { width: '100%' }]} /> : null}
                  {index === active ? <SegmentFill key={`fill-${active}`} /> : null}
                </Pressable>
              ))}
            </View>
            <DText weight="extra" style={styles.counter}>
              {String(active + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
            </DText>
            {isWide ? (
              <View style={styles.arrows}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Banner sebelumnya"
                  onPress={() => go((active - 1 + total) % total)}
                  style={styles.arrow}>
                  <MaterialIcons name="chevron-left" size={22} color="#FFFFFF" />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Banner berikutnya"
                  onPress={() => go((active + 1) % total)}
                  style={styles.arrow}>
                  <MaterialIcons name="chevron-right" size={22} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // layout ponsel
  phoneInfo: { backgroundColor: PANEL, paddingTop: 12, paddingBottom: 34, justifyContent: 'flex-end' },
  // layout tablet / desktop
  wideRow: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center' },
  wideInfo: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
  // info event
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  loc: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  locText: { flex: 1, color: 'rgba(255,255,255,0.94)', fontSize: 14, fontWeight: '600' },
  title: { color: '#FFFFFF' },
  actionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  priceBox: { flex: 1, minWidth: 0 },
  priceLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 10.5, fontWeight: '700', letterSpacing: 1.4 },
  price: { color: '#FFFFFF' },
  cta: {
    minHeight: 44,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: Brand.gold,
  },
  ctaWide: { minHeight: 50, paddingHorizontal: 24 },
  ctaText: { color: Brand.ink, fontSize: 14.5, fontWeight: '800' },
  // pagination
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 12, alignItems: 'center' },
  bottomInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  segs: { flex: 1, flexDirection: 'row', gap: 5 },
  seg: { flex: 1, maxWidth: 40, height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  segFill: { height: 4, borderRadius: 4, backgroundColor: Brand.gold },
  counter: { color: 'rgba(255,255,255,0.9)', fontSize: 14, letterSpacing: 1.2 },
  arrows: { flexDirection: 'row', gap: 8 },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
});
