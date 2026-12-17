import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import VenueMap3D, { type VenueMap3DHandle } from '@/components/events/venue-map-3d';
import Grain from '@/components/ui/grain';
import { BrandButton, DText, Kicker } from '@/components/ui/brand';
import { BrandLogo } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { fetchEvents, getImageUrl } from '@/utils/api';
import { tampilPublik } from '@/utils/kategori';
import { markOnboardingSeen } from '@/utils/session-storage';
import { buildSceneInput, generateVenue, type GenTier } from '@/utils/venueGenerator';

/**
 * Onboarding tiga slide, tampil sekali untuk pengguna yang belum masuk. Latar sama dengan layar Welcome
 * (hijau tua + krem + emas) supaya terasa satu alur. Ilustrasi digambar langsung dari bahasa visual aplikasi:
 * poster bertumpuk, denah venue 3D (tribun bertingkat, sama dengan halaman pembelian), dan tiket sobek ber-QR.
 */

const PAGES = [
  {
    kicker: 'Temukan',
    title: 'Cari panggung\nyang kamu tunggu.',
    body: 'Konser, festival, sampai stand-up. Semua acara pilihan ada di satu tempat; cari lewat nama, artis, atau kotamu.',
  },
  {
    kicker: 'Pilih zona',
    title: 'Lihat denah,\nlalu pilih zonamu.',
    body: 'Sisa kuota tiap zona terlihat langsung, jadi kamu tahu mana yang masih ada sebelum masuk ke checkout.',
  },
  {
    kicker: 'Masuk',
    title: 'Bayar, lalu\ntinggal tunjukkan.',
    body: 'E-ticket ber-QR terbit otomatis setelah pembayaran terkonfirmasi. Simpan di Pesanan, scan di pintu masuk.',
  },
] as const;

const CREAM = '#FFF8EA';
const INK = '#1D2A27';

/* ------------------------------------------------------------------ */
/* ilustrasi 1: kipas poster                                          */
/* ------------------------------------------------------------------ */

const FALLBACK_CARDS = [
  { label: 'Konser', bg: Brand.gold, fg: INK },
  { label: 'Festival', bg: Brand.teal, fg: '#FFF4DC' },
  { label: 'Stand-up', bg: '#E0475B', fg: '#FFF4DC' },
];

function PosterCard({ uri, index, spread, scale }: { uri?: string; index: number; spread: SharedValue<number>; scale: number }) {
  // index 0 = kiri belakang, 1 = kanan belakang, 2 = tengah depan
  const base = [
    { x: -66, y: 18, r: -11 },
    { x: 66, y: 10, r: 9 },
    { x: 0, y: -6, r: -1 },
  ][index];
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(spread.value, [0, 0.4, 1], [0, 1, 1]),
    transform: [
      { translateX: base.x * spread.value * scale },
      { translateY: base.y * spread.value },
      { rotate: `${base.r * spread.value}deg` },
      { scale: 0.86 + 0.14 * spread.value },
    ],
  }));
  const fb = FALLBACK_CARDS[index];
  return (
    <Animated.View style={[styles.printCard, { zIndex: index === 2 ? 3 : 1 }, style]}>
      {uri ? (
        <Image source={{ uri }} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fb.bg, padding: 12, justifyContent: 'flex-end' }]}>
          <DText style={{ color: fb.fg, fontSize: 34, lineHeight: 32 }}>{fb.label}</DText>
        </View>
      )}
    </Animated.View>
  );
}

function PosterFan({ vis, scale }: { vis: SharedValue<number>; scale: number }) {
  const [posters, setPosters] = useState<string[]>([]);
  const intro = useSharedValue(0);

  useEffect(() => {
    intro.value = withDelay(250, withSpring(1, { damping: 14, stiffness: 90 }));
  }, [intro]);

  useEffect(() => {
    let alive = true;
    fetchEvents()
      .then((events) => {
        if (!alive) return;
        const list = events
          .filter(tampilPublik)
          .map((event) => getImageUrl(event.poster ?? event.image_url ?? event.banner))
          .filter((uri): uri is string => Boolean(uri));
        setPosters(Array.from(new Set(list)).slice(0, 3));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const spread = useDerivedValue(() => vis.value * intro.value);
  const ready = posters.length >= 3;

  return (
    <View style={styles.artBox}>
      {[0, 1, 2].map((i) => (
        <PosterCard key={i} index={i} spread={spread} scale={scale} uri={ready ? posters[i] : undefined} />
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* ilustrasi 2: denah venue 3D                                        */
/* ------------------------------------------------------------------ */

// Kategori contoh (bukan data event asli) untuk membangun venue lewat generator yang sama dengan halaman pembelian:
// dua zona berdiri di lantai + tribun bawah + tribun atas. Nama dengan kata "pit"/"festival"/"tribun" menentukan jenis zonanya.
const DEMO_TIERS: GenTier[] = [
  { id: 1, nama_kelas: 'Front Pit', harga: 1500000, kuota: 300, terjual: 232 },
  { id: 2, nama_kelas: 'Festival', harga: 900000, kuota: 800, terjual: 360 },
  { id: 3, nama_kelas: 'Tribun Bawah', harga: 650000, kuota: 600, terjual: 210 },
  { id: 4, nama_kelas: 'Tribun Atas', harga: 400000, kuota: 700, terjual: 150 },
];

const DEMO_ROTATE_MS = 2200;

function ZoneMap({ vis }: { vis: SharedValue<number> }) {
  const mapRef = useRef<VenueMap3DHandle>(null);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);

  const layout = useMemo(() => generateVenue(DEMO_TIERS), []);
  const input = useMemo(() => buildSceneInput(layout, DEMO_TIERS, null, true, ''), [layout]);

  // WebView + three.js cukup berat: tidak dimuat sampai slide ini hampir terlihat, atau sambil menunggu di slide 1.
  useAnimatedReaction(
    () => vis.value > 0.25,
    (now, prev) => {
      if (now && !prev) scheduleOnRN(setMounted, true);
    },
    []
  );
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 1800);
    return () => clearTimeout(t);
  }, []);

  // Setelah scene siap, sorot zona bergantian (tampilan ini hanya ilustrasi, tidak bisa diketuk).
  useEffect(() => {
    if (!ready) return;
    let i = 0;
    const show = () => {
      setActive(i);
      mapRef.current?.focusZone(layout.zones[i].id);
    };
    show();
    const timer = setInterval(() => {
      i = (i + 1) % layout.zones.length;
      show();
    }, DEMO_ROTATE_MS);
    return () => clearInterval(timer);
  }, [ready, layout]);

  const noop = useCallback(() => undefined, []);
  const onReady = useCallback(() => setReady(true), []);
  const onUnsupported = useCallback(() => setFailed(true), []);

  const wrap = useAnimatedStyle(() => ({ opacity: vis.value, transform: [{ translateY: (1 - vis.value) * 24 }] }));

  // Perangkat tanpa WebGL: pakai ilustrasi datar supaya slide tidak kosong.
  if (failed) return <ZoneMapFlat vis={vis} />;

  const zone = layout.zones[active];
  const tiers = DEMO_TIERS.filter((t) => zone.tierIds.includes(t.id));
  const kuota = tiers.reduce((a, t) => a + t.kuota, 0);
  const sisa = tiers.reduce((a, t) => a + Math.max(0, t.kuota - t.terjual), 0);
  const ratio = kuota > 0 ? sisa / kuota : 0;

  return (
    <Animated.View style={[styles.artBox, wrap]}>
      <View style={styles.mapCard3d} pointerEvents="none">
        {mounted ? (
          <VenueMap3D
            ref={mapRef}
            input={input}
            height={208}
            onPickZone={noop}
            onEnterZone={noop}
            onOverview={noop}
            onReady={onReady}
            onUnsupported={onUnsupported}
          />
        ) : (
          <View style={styles.mapPlaceholder} />
        )}
      </View>

      <Animated.View key={zone.id} entering={FadeInDown.duration(260)} style={styles.zoneChip}>
        <View style={[styles.zoneDot, { backgroundColor: zone.fill }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.zoneName}>{zone.label}</Text>
          <View style={styles.zoneTrack}>
            <View style={[styles.zoneFill, { width: `${ratio * 100}%`, backgroundColor: ratio < 0.4 ? '#DC2626' : Brand.teal }]} />
          </View>
        </View>
        <Text style={styles.zoneLeft}>{ratio < 0.4 ? 'Hampir habis' : 'Masih ada'}</Text>
      </Animated.View>
    </Animated.View>
  );
}

/* Cadangan datar untuk perangkat tanpa WebGL; tidak tampil di perangkat normal. */

const ZONES = [
  { name: 'Front Pit', fill: '#E0475B', kuota: 0.34, d: 'M86 70 L194 70 L212 104 L68 104 Z', pattern: 'dots' as const },
  { name: 'Tribune', fill: '#8B5CF6', kuota: 0.72, d: 'M64 110 L216 110 L236 146 L44 146 Z', pattern: 'rows' as const },
  { name: 'Festival', fill: '#0F766E', kuota: 0.9, d: 'M40 152 L240 152 L262 190 L18 190 Z', pattern: 'dots' as const },
];

function ZoneMapFlat({ vis }: { vis: SharedValue<number> }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setActive((n) => (n + 1) % ZONES.length), 1900);
    return () => clearInterval(timer);
  }, []);

  const wrap = useAnimatedStyle(() => ({ opacity: vis.value, transform: [{ translateY: (1 - vis.value) * 24 }] }));
  const zone = ZONES[active];

  return (
    <Animated.View style={[styles.artBox, wrap]}>
      <View style={styles.mapCard}>
        <Svg width="100%" height="100%" viewBox="0 0 280 206">
          <Defs>
            <Pattern id="ob-dots" width="7" height="7" patternUnits="userSpaceOnUse">
              <Circle cx="2" cy="2" r="1" fill="rgba(255,255,255,0.45)" />
            </Pattern>
            <Pattern id="ob-rows" width="8" height="5" patternUnits="userSpaceOnUse">
              <Rect x="0" y="3" width="8" height="1" fill="rgba(255,255,255,0.4)" />
            </Pattern>
          </Defs>
          {/* panggung */}
          <Path d="M92 14 L188 14 L202 50 L78 50 Z" fill={INK} />
          <Rect x="60" y="20" width="8" height="26" rx="2" fill="#374151" />
          <Rect x="212" y="20" width="8" height="26" rx="2" fill="#374151" />
          {ZONES.map((z, i) => (
            <Fragment key={z.name}>
              <Path d={z.d} fill={z.fill} opacity={i === active ? 1 : 0.35} />
              <Path d={z.d} fill={`url(#ob-${z.pattern})`} opacity={i === active ? 1 : 0.35} />
              {i === active ? <Path d={z.d} fill="none" stroke={INK} strokeWidth="3" strokeLinejoin="round" /> : null}
            </Fragment>
          ))}
        </Svg>
      </View>

      <Animated.View key={active} entering={FadeInDown.duration(260)} style={styles.zoneChip}>
        <View style={[styles.zoneDot, { backgroundColor: zone.fill }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.zoneName}>{zone.name}</Text>
          <View style={styles.zoneTrack}>
            <View style={[styles.zoneFill, { width: `${zone.kuota * 100}%`, backgroundColor: zone.kuota < 0.4 ? '#DC2626' : Brand.teal }]} />
          </View>
        </View>
        <Text style={styles.zoneLeft}>{zone.kuota < 0.4 ? 'Hampir habis' : 'Masih ada'}</Text>
      </Animated.View>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* ilustrasi 3: tiket sobek ber-QR                                    */
/* ------------------------------------------------------------------ */

const GRID = 19;

/** Pola QR dekoratif yang deterministik (bukan kode asli). */
function qrCells() {
  let seed = 7;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const cells: { x: number; y: number }[] = [];
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= GRID - 7 && y < 7) || (x < 7 && y >= GRID - 7);
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      if (!inFinder(x, y) && next() > 0.52) cells.push({ x, y });
    }
  }
  return cells;
}

function Finder({ x, y, u }: { x: number; y: number; u: number }) {
  return (
    <>
      <Rect x={x * u} y={y * u} width={7 * u} height={7 * u} fill={INK} />
      <Rect x={(x + 1) * u} y={(y + 1) * u} width={5 * u} height={5 * u} fill={CREAM} />
      <Rect x={(x + 2) * u} y={(y + 2) * u} width={3 * u} height={3 * u} fill={INK} />
    </>
  );
}

function TicketArt({ vis }: { vis: SharedValue<number> }) {
  const cells = useMemo(() => qrCells(), []);
  const QR = 116;
  const u = QR / GRID;
  const scan = useSharedValue(0);

  useEffect(() => {
    scan.value = withRepeat(withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [scan]);

  const wrap = useAnimatedStyle(() => ({ opacity: vis.value, transform: [{ translateY: (1 - vis.value) * 24 }, { rotate: `${(1 - vis.value) * 4}deg` }] }));
  const scanStyle = useAnimatedStyle(() => ({ transform: [{ translateY: scan.value * (QR - 3) }] }));
  const stamp = useAnimatedStyle(() => {
    const k = Math.max(0, vis.value * 2 - 1); // baru muncul saat slide hampir penuh
    return { opacity: k, transform: [{ rotate: '-12deg' }, { scale: 1.5 - 0.5 * k }] };
  });

  return (
    <Animated.View style={[styles.artBox, wrap]}>
      <View style={styles.ticket}>
        <View style={styles.ticketTop}>
          <Text style={styles.ticketLabel}>E-TICKET</Text>
          <DText style={styles.ticketZone}>Front Pit</DText>
          <View style={styles.ticketMeta}>
            <Text style={styles.ticketMetaText}>1 TIKET</Text>
            <View style={styles.metaDot} />
            <Text style={styles.ticketMetaText}>MASUK 1×</Text>
          </View>
        </View>

        {/* sobekan */}
        <View style={styles.tear}>
          <View style={[styles.notch, { left: -11 }]} />
          <View style={[styles.notch, { right: -11 }]} />
          <View style={styles.tearLine} />
        </View>

        <View style={styles.ticketBottom}>
          <View style={{ width: QR, height: QR }}>
            <Svg width={QR} height={QR}>
              <Finder x={0} y={0} u={u} />
              <Finder x={GRID - 7} y={0} u={u} />
              <Finder x={0} y={GRID - 7} u={u} />
              {cells.map((c) => (
                <Rect key={`${c.x}-${c.y}`} x={c.x * u} y={c.y * u} width={u + 0.4} height={u + 0.4} fill={INK} />
              ))}
            </Svg>
            <Animated.View style={[styles.scanLine, scanStyle]} />
          </View>
          <Text style={styles.scanHint}>Tunjukkan di pintu masuk</Text>
        </View>

        <Animated.View style={[styles.stamp, stamp]}>
          <DText weight="extra" style={styles.stampText}>Lunas</DText>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* halaman + kontrol                                                  */
/* ------------------------------------------------------------------ */

function Page({ index, scrollX, width, art, copyIndex }: { index: number; scrollX: SharedValue<number>; width: number; art: (vis: SharedValue<number>) => ReactNode; copyIndex: number }) {
  const vis = useDerivedValue(() => 1 - Math.min(Math.abs(scrollX.value / width - index), 1));
  const artStyle = useAnimatedStyle(() => {
    const p = scrollX.value / width - index;
    return { transform: [{ translateX: p * width * 0.3 }] };
  });
  const copyStyle = useAnimatedStyle(() => {
    const p = scrollX.value / width - index;
    return { opacity: 1 - Math.min(Math.abs(p) * 1.7, 1), transform: [{ translateY: Math.min(Math.abs(p), 1) * 18 }] };
  });
  const page = PAGES[copyIndex];
  const numStyle = useAnimatedStyle(() => ({ opacity: vis.value * 0.09 }));

  return (
    <View style={{ width, flex: 1 }}>
      <Animated.View style={[styles.art, artStyle]}>
        <Animated.View style={[styles.bigNum, numStyle]} pointerEvents="none">
          <DText style={styles.bigNumText}>{`0${index + 1}`}</DText>
        </Animated.View>
        {art(vis)}
      </Animated.View>
      <Animated.View style={[styles.copy, copyStyle]}>
        <Kicker>{page.kicker}</Kicker>
        <DText style={styles.title}>{page.title}</DText>
        <Text style={styles.body}>{page.body}</Text>
      </Animated.View>
    </View>
  );
}

function Segment({ index, scrollX, width }: { index: number; scrollX: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const p = scrollX.value / width;
    return {
      width: interpolate(p, [index - 1, index, index + 1], [10, 34, 10], 'clamp'),
      backgroundColor: interpolateColor(p, [index - 1, index, index + 1], ['rgba(255,244,220,0.3)', Brand.gold, 'rgba(255,244,220,0.3)']),
    };
  });
  return <Animated.View style={[styles.segment, style]} />;
}

export default function OnboardingScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const scrollX = useSharedValue(0);
  const scrollRef = useRef<Animated.ScrollView>(null);
  const [page, setPage] = useState(0);
  const last = page === PAGES.length - 1;
  const compact = height < 700;

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;
  });

  // Halaman aktif dihitung dari posisi gulir (bukan dari event gulir selesai) supaya tombol Lanjut/Mulai selalu sinkron,
  // baik saat digeser jari maupun lewat scrollTo.
  useAnimatedReaction(
    () => Math.round(scrollX.value / width),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setPage, Math.max(0, Math.min(PAGES.length - 1, current)));
    },
    [width]
  );

  async function finish() {
    await markOnboardingSeen();
    router.replace('/(auth)/welcome');
  }

  function next() {
    if (last) void finish();
    else scrollRef.current?.scrollTo({ x: (page + 1) * width, animated: true });
  }

  const skipStyle = useAnimatedStyle(() => ({ opacity: interpolate(scrollX.value / width, [PAGES.length - 2, PAGES.length - 1], [1, 0], 'clamp') }));

  const arts = [
    (vis: SharedValue<number>) => <PosterFan vis={vis} scale={compact ? 0.85 : 1} />,
    (vis: SharedValue<number>) => <ZoneMap vis={vis} />,
    (vis: SharedValue<number>) => <TicketArt vis={vis} />,
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <Grain opacity={0.06} />
      <View style={styles.top}>
        <View style={styles.logo}><BrandLogo variant="mark" size={30} /></View>
        <Animated.View style={skipStyle} pointerEvents={last ? 'none' : 'auto'}>
          <Pressable accessibilityRole="button" accessibilityLabel="Lewati pengenalan" onPress={() => void finish()} hitSlop={10} style={styles.skip}>
            <Text style={styles.skipText}>Lewati</Text>
          </Pressable>
        </Animated.View>
      </View>

      <Animated.ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={onScroll}
        style={{ flex: 1 }}>
        {PAGES.map((_, index) => (
          <Page key={index} index={index} copyIndex={index} scrollX={scrollX} width={width} art={arts[index]} />
        ))}
      </Animated.ScrollView>

      <View style={styles.bottom}>
        <View style={styles.segments} accessibilityLabel={`Slide ${page + 1} dari ${PAGES.length}`}>
          {PAGES.map((_, index) => (
            <Segment key={index} index={index} scrollX={scrollX} width={width} />
          ))}
        </View>
        <View style={{ minWidth: 150 }}>
          <BrandButton label={last ? 'Mulai' : 'Lanjut'} icon="arrow-forward" onPress={next} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Brand.authBg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 12 },
  logo: { width: 46, height: 46, borderRadius: 23, backgroundColor: Brand.authPaper, alignItems: 'center', justifyContent: 'center' },
  skip: { minHeight: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: 'rgba(255,244,220,0.8)', fontSize: 14.5, fontWeight: '700' },

  art: { flex: 1, minHeight: 250, alignItems: 'center', justifyContent: 'center' },
  artBox: { width: 300, height: 290, alignItems: 'center', justifyContent: 'center' },
  bigNum: { position: 'absolute', top: -6, right: 10 },
  bigNumText: { color: Brand.authInk, fontSize: 190, lineHeight: 180 },
  copy: { paddingHorizontal: 22, paddingTop: 6, paddingBottom: 8, width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { marginTop: 10, color: Brand.authInk, fontSize: 48, lineHeight: 46 },
  body: { marginTop: 14, color: 'rgba(255,244,220,0.78)', fontSize: 15.5, lineHeight: 24, maxWidth: 380 },

  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 18 },
  segments: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  segment: { height: 6, borderRadius: 3 },

  // poster
  printCard: {
    position: 'absolute',
    width: 150,
    height: 208,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 5,
    borderColor: CREAM,
    backgroundColor: CREAM,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },

  // denah
  mapCard: { width: 300, height: 220, padding: 10, borderRadius: 18, backgroundColor: CREAM, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  mapCard3d: { width: 300, height: 220, padding: 6, borderRadius: 20, backgroundColor: CREAM, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  mapPlaceholder: { width: '100%', height: 208, borderRadius: 16, backgroundColor: '#1c2227' },
  zoneChip: { position: 'absolute', bottom: 6, left: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  zoneDot: { width: 14, height: 14, borderRadius: 7 },
  zoneName: { color: INK, fontSize: 14.5, fontWeight: '800' },
  zoneTrack: { marginTop: 6, height: 4, borderRadius: 2, backgroundColor: 'rgba(29,42,39,0.12)', overflow: 'hidden' },
  zoneFill: { height: 4, borderRadius: 2 },
  zoneLeft: { color: Brand.gray, fontSize: 11.5, fontWeight: '700' },

  // tiket
  ticket: { width: 236, borderRadius: 18, backgroundColor: CREAM, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
  ticketTop: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 16 },
  ticketLabel: { color: '#5F6B67', fontSize: 10.5, fontWeight: '700', letterSpacing: 2 },
  ticketZone: { marginTop: 4, color: INK, fontSize: 38, lineHeight: 38 },
  ticketMeta: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  ticketMetaText: { color: '#5F6B67', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  metaDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#5F6B67' },
  tear: { height: 0, zIndex: 2 },
  notch: { position: 'absolute', top: -11, width: 22, height: 22, borderRadius: 11, backgroundColor: Brand.authBg },
  tearLine: { marginHorizontal: 18, borderTopWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(29,42,39,0.28)' },
  ticketBottom: { alignItems: 'center', paddingTop: 22, paddingBottom: 16, gap: 10 },
  scanLine: { position: 'absolute', left: -6, right: -6, top: 0, height: 3, borderRadius: 2, backgroundColor: Brand.gold, shadowColor: Brand.gold, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  scanHint: { color: '#5F6B67', fontSize: 11.5, fontWeight: '600' },
  stamp: { position: 'absolute', right: -6, bottom: 52, paddingHorizontal: 10, paddingVertical: 2, borderWidth: 3, borderRadius: 6, borderColor: Brand.teal, backgroundColor: 'rgba(255,248,234,0.9)' },
  stampText: { color: Brand.teal, fontSize: 26, lineHeight: 28, letterSpacing: 2 },
});