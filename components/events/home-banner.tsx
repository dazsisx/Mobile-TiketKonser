import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { DateChip, DText } from '@/components/ui/brand';
import Grain from '@/components/ui/grain';
import { Brand } from '@/constants/theme';
import { getHargaTermurah, getImageUrl, type EventItem } from '@/utils/api';

const SLIDE_MS = 6000;

function SegmentFill() {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(1, { duration: SLIDE_MS, easing: Easing.linear });
  }, [progress]);
  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return <Animated.View style={[styles.segFill, style]} />;
}

/** Banner penuh layar seperti hero landing page FE: poster, chip tanggal emas, judul condensed, tombol emas, penanda waktu. */
export default function HomeBanner({ events, onOpen }: { events: EventItem[]; onOpen: (event: EventItem) => void }) {
  const { width } = useWindowDimensions();
  const height = Math.min(Math.round(width * 1.3), 540);
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [active, setActive] = useState(0);
  const total = events.length;

  function go(index: number) {
    setActive(index);
    ref.current?.scrollTo({ x: index * width, animated: true });
  }

  useEffect(() => {
    if (total < 2) return;
    const timer = setTimeout(() => go((active + 1) % total), SLIDE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, total, width]);

  return (
    <View style={{ height, backgroundColor: Brand.ink }}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(event) => setActive(Math.round(event.nativeEvent.contentOffset.x / width))}>
        {events.map((event) => {
          const url = getImageUrl(event.poster ?? event.image_url ?? event.banner);
          return (
            <Pressable
              key={event.id}
              accessibilityRole="button"
              accessibilityLabel={`Lihat detail ${event.nama_event}`}
              onPress={() => onOpen(event)}
              style={{ width, height }}>
              {url ? <Image source={{ uri: url }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null}
              <LinearGradient
                colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.38)', 'rgba(0,0,0,0.88)']}
                locations={[0, 0.5, 1]}
                style={StyleSheet.absoluteFill}
              />
              <Grain />
              <View style={styles.body}>
                <View style={styles.metaRow}>
                  <DateChip iso={event.tanggal} tone="gold" large />
                  <View style={styles.loc}>
                    <MaterialIcons name="place" size={16} color={Brand.gold} />
                    <Text numberOfLines={1} style={styles.locText}>{event.lokasi}</Text>
                  </View>
                </View>
                <DText numberOfLines={3} style={styles.title}>{event.nama_event}</DText>
                <View style={styles.cta}>
                  <Text style={styles.ctaText}>
                    {event.status === 'ditutup' ? 'Tiket ditutup' : `Beli tiket · mulai ${getHargaTermurah(event.kategori_tiket)}`}
                  </Text>
                  <MaterialIcons name="arrow-forward" size={16} color={Brand.ink} />
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {total > 1 ? (
        <View style={styles.bottom} pointerEvents="box-none">
          <View style={styles.segs}>
            {events.map((event, index) => (
              <Pressable
                key={event.id}
                accessibilityRole="button"
                accessibilityLabel={`Ke banner ${index + 1}`}
                onPress={() => go(index)}
                hitSlop={{ top: 10, bottom: 10 }}
                style={styles.seg}>
                {index < active ? <View style={[styles.segFill, { width: '100%' }]} /> : null}
                {index === active ? <SegmentFill key={`fill-${active}`} /> : null}
              </Pressable>
            ))}
          </View>
          <DText weight="extra" style={styles.counter}>
            {String(active + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </DText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 54 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  loc: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  locText: { flex: 1, color: 'rgba(255,255,255,0.92)', fontSize: 13.5, fontWeight: '500' },
  title: { marginTop: 14, color: '#FFFFFF', fontSize: 54, lineHeight: 49 },
  cta: {
    marginTop: 20,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: Brand.gold,
  },
  ctaText: { color: Brand.ink, fontSize: 14, fontWeight: '800' },
  bottom: { position: 'absolute', left: 20, right: 20, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 14 },
  segs: { flex: 1, flexDirection: 'row', gap: 6 },
  seg: { flex: 1, maxWidth: 64, height: 3, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' },
  segFill: { height: 3, borderRadius: 3, backgroundColor: Brand.gold },
  counter: { color: '#FFFFFF', fontSize: 18, letterSpacing: 1.4 },
});
