import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DateChip, DText } from '@/components/ui/brand';
import Grain from '@/components/ui/grain';
import { Brand } from '@/constants/theme';
import { getHargaTermurah, getImageUrl, type EventItem } from '@/utils/api';

const SLIDE_MS = 5000;
const GAP = 12;
const GUTTER = 16;
const CARD_H = 196;
const PAD = 12;
const SHADE = 'rgba(17,24,39,0.55)';
const PANEL_SOLID = '#111827';
/** Blur membuat tepi gambar memudar, jadi lapisan latar dibuat lebih besar dari kartu lalu dipotong. */
const BLUR = 30;
const BLEED = BLUR * 2;

function PromoCard({ event, width, onOpen }: { event: EventItem; width: number; onOpen: (event: EventItem) => void }) {
  const url = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const closed = event.status === 'ditutup';
  const hasPrice = Boolean(event.kategori_tiket?.length) && !closed;
  const [ratio, setRatio] = useState(3 / 4);
  // kotak poster mengikuti rasio asli gambar, jadi poster utuh tanpa ruang kosong/blur di sekelilingnya
  const maxW = Math.round(width * 0.46);
  const maxH = CARD_H - PAD * 2;
  const posterW = Math.round(Math.min(maxW, maxH * ratio));
  const posterH = Math.round(posterW / ratio);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Lihat detail ${event.nama_event}`}
      onPress={() => onOpen(event)}
      style={[styles.card, { width, height: CARD_H }]}>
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

      <View style={styles.inner}>
        <View style={{ width: maxW, height: maxH, justifyContent: 'center' }}>
          {url ? (
            <Image
              source={{ uri: url }}
              contentFit="fill"
              cachePolicy="memory-disk"
              onLoad={(e) => {
                const { width: w, height: h } = e.source;
                if (w && h) setRatio(w / h);
              }}
              style={{ width: posterW, height: posterH, borderRadius: 10 }}
            />
          ) : null}
        </View>

        <View style={styles.info}>
          <View style={styles.metaRow}>
            <DateChip iso={event.tanggal} tone="gold" />
            <View style={styles.loc}>
              <MaterialIcons name="place" size={14} color={Brand.gold} />
              <Text numberOfLines={1} style={styles.locText}>{event.lokasi}</Text>
            </View>
          </View>
          <DText numberOfLines={3} style={styles.title}>{event.nama_event}</DText>
          <View style={styles.bottomRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {hasPrice ? (
                <>
                  <Text style={styles.priceLabel}>MULAI DARI</Text>
                  <DText numberOfLines={1} style={styles.price}>{getHargaTermurah(event.kategori_tiket)}</DText>
                </>
              ) : (
                <Text style={styles.priceLabel}>{closed ? 'TIKET DITUTUP' : ''}</Text>
              )}
            </View>
            <View style={styles.arrow}>
              <MaterialIcons name="arrow-forward" size={18} color={Brand.ink} />
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * Carousel promo beranda ala aplikasi mobile: kartu pendek (±88% lebar) yang bisa digeser,
 * kartu berikutnya mengintip di tepi, ditambah titik indikator. Seluruh kartu bisa diketuk.
 * Geser otomatis tiap beberapa detik, berhenti sementara selagi pengguna menyeret.
 * `contentWidth` = lebar area konten (sudah dibatasi untuk tablet).
 */
export default function HomeBanner({
  events,
  onOpen,
  contentWidth,
}: {
  events: EventItem[];
  onOpen: (event: EventItem) => void;
  contentWidth: number;
}) {
  const cardW = Math.min(Math.round(contentWidth * 0.88), 520);
  const interval = cardW + GAP;
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = events.length;

  function go(index: number) {
    setActive(index);
    ref.current?.scrollTo({ x: index * interval, animated: true });
  }

  useEffect(() => {
    if (total < 2 || paused) return;
    const timer = setTimeout(() => go((active + 1) % total), SLIDE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, total, interval, paused]);

  return (
    <View>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={interval}
        snapToAlignment="start"
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: GAP }}
        onScrollBeginDrag={() => setPaused(true)}
        onMomentumScrollEnd={(event) => {
          setActive(Math.min(total - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / interval))));
          setPaused(false);
        }}>
        {events.map((event) => (
          <PromoCard key={event.id} event={event} width={cardW} onOpen={onOpen} />
        ))}
      </ScrollView>

      {total > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {events.map((event, index) => (
            <View key={event.id} style={[styles.dot, index === active && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, overflow: 'hidden', backgroundColor: PANEL_SOLID },
  inner: { flex: 1, flexDirection: 'row', gap: PAD, padding: PAD },
  info: { flex: 1, minWidth: 0, justifyContent: 'space-between' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  loc: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3 },
  locText: { flex: 1, color: 'rgba(255,255,255,0.94)', fontSize: 12, fontWeight: '600' },
  title: { color: '#FFFFFF', fontSize: 21, lineHeight: 22 },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  priceLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '700', letterSpacing: 1.3 },
  price: { color: '#FFFFFF', fontSize: 20, lineHeight: 22 },
  arrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: Brand.gold, alignItems: 'center', justifyContent: 'center' },
  dots: { marginTop: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(31,41,55,0.2)' },
  dotActive: { width: 18, backgroundColor: Brand.gold },
});
