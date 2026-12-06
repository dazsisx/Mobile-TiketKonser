import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, Text as SvgText, TextPath } from 'react-native-svg';

import { Brand, Display } from '@/constants/theme';
import { formatRupiah, getImageUrl, type EventItem } from '@/utils/api';
import { potongTanggal, rentangHarga } from '@/utils/format';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

/* ---------- teks judul condensed (Big Shoulders, huruf kapital) ---------- */

export function DText({
  weight = 'black',
  style,
  ...props
}: TextProps & { weight?: keyof typeof Display }) {
  return <Text {...props} style={[{ fontFamily: Display[weight], textTransform: 'uppercase', color: Brand.ink }, style]} />;
}

/* ---------- chip tanggal (hari + bulan) ---------- */

export function DateChip({
  iso,
  tone = 'paper',
  large = false,
  style,
}: {
  iso: string;
  tone?: 'paper' | 'gold';
  large?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { hari, bulan } = potongTanggal(iso);
  return (
    <View
      accessibilityLabel={`${hari} ${bulan}`}
      style={[styles.dateChip, large && styles.dateChipLarge, tone === 'gold' && { backgroundColor: Brand.gold }, style]}>
      <DText style={[styles.dateDay, large && { fontSize: 32 }]}>{hari}</DText>
      <Text style={[styles.dateMon, large && { fontSize: 12 }]}>{bulan}</Text>
    </View>
  );
}

/* ---------- kicker kecil dengan garis di belakang ---------- */

export function Kicker({ children, color = Brand.gold }: { children: string; color?: string }) {
  return (
    <View style={styles.kickerRow}>
      <Text style={[styles.kicker, { color }]}>{children.toUpperCase()}</Text>
      <View style={[styles.kickerLine, { backgroundColor: color }]} />
    </View>
  );
}

/* ---------- judul seksi: kotak tinta berikon emas + judul + bar emas ---------- */

export function SectionTitle({
  title,
  hint,
  icon,
  light = false,
}: {
  title: string;
  hint?: string;
  icon?: IconName;
  light?: boolean;
}) {
  return (
    <View style={styles.secRow}>
      {icon ? (
        <View style={styles.secIcon}>
          <MaterialIcons name={icon} size={18} color={Brand.gold} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <DText style={[styles.secTitle, light && { color: '#FFFFFF' }]}>{title}</DText>
        <View style={styles.secBar} />
        {hint ? <Text style={[styles.secHint, light && { color: 'rgba(255,255,255,0.7)' }]}>{hint}</Text> : null}
      </View>
    </View>
  );
}

/* ---------- pita berjalan (marquee) ---------- */

export function Ribbon({
  words,
  bg = Brand.ink,
  color = Brand.gold,
  size = 18,
}: {
  words: string[];
  bg?: string;
  color?: string;
  size?: number;
}) {
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const text = `${words.join('   /   ')}   /   `.repeat(2);

  useEffect(() => {
    if (!width) return;
    x.value = 0;
    x.value = withRepeat(withTiming(-width, { duration: width * 26, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(x);
  }, [width, x]);

  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const textStyle: TextStyle = { fontSize: size, letterSpacing: 2.2, color, flexShrink: 0 };

  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ backgroundColor: bg, overflow: 'hidden' }}>
      <Animated.View style={[{ flexDirection: 'row', width: 8000, paddingVertical: 5 }, animated]}>
        <DText
          weight="extra"
          numberOfLines={1}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          style={textStyle}>
          {text}
        </DText>
        <DText weight="extra" numberOfLines={1} style={textStyle}>{text}</DText>
      </Animated.View>
    </View>
  );
}

/* ---------- tombol ---------- */

type ButtonTone = 'gold' | 'ink' | 'ghost' | 'ghostDark' | 'danger';

export function BrandButton({
  label,
  onPress,
  tone = 'gold',
  icon,
  trailing = true,
  loading = false,
  disabled = false,
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  tone?: ButtonTone;
  icon?: IconName;
  trailing?: boolean;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const off = disabled || loading;
  const palette = {
    gold: { bg: Brand.gold, fg: Brand.ink, border: Brand.gold, radius: 13 },
    ink: { bg: Brand.ink, fg: Brand.paper, border: Brand.ink, radius: 999 },
    ghost: { bg: 'transparent', fg: Brand.ink, border: Brand.line, radius: 13 },
    ghostDark: { bg: 'transparent', fg: '#FFFFFF', border: 'rgba(255,255,255,0.28)', radius: 13 },
    danger: { bg: Brand.dangerBg, fg: Brand.danger, border: Brand.dangerLine, radius: 13 },
  }[tone];

  return (
    <Animated.View style={[animated, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: off, busy: loading }}
        disabled={off}
        onPress={onPress}
        // eslint-disable-next-line react-hooks/immutability
        onPressIn={() => { scale.value = withSpring(0.97, { damping: 14, stiffness: 180 }); }}
        // eslint-disable-next-line react-hooks/immutability
        onPressOut={() => { scale.value = withSpring(1, { damping: 14, stiffness: 180 }); }}
        style={[
          styles.btn,
          compact && styles.btnCompact,
          { backgroundColor: palette.bg, borderColor: palette.border, borderRadius: palette.radius },
          off && { opacity: 0.55 },
        ]}>
        {loading ? (
          <ActivityIndicator color={palette.fg} />
        ) : (
          <>
            {icon && !trailing ? <MaterialIcons name={icon} size={18} color={palette.fg} /> : null}
            <Text style={[styles.btnText, compact && { fontSize: 13 }, { color: palette.fg }]}>{label}</Text>
            {icon && trailing ? <MaterialIcons name={icon} size={18} color={palette.fg} /> : null}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

/** Tombol "‹ Kembali" berbentuk pil, untuk latar gelap maupun terang. */
export function BackPill({ onPress, dark = true, label = 'Kembali' }: { onPress: () => void; dark?: boolean; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={[styles.back, { borderColor: dark ? 'rgba(255,255,255,0.28)' : Brand.line }]}>
      <MaterialIcons name="arrow-back" size={16} color={dark ? '#FFFFFF' : Brand.ink} />
      <Text style={[styles.backText, { color: dark ? '#FFFFFF' : Brand.ink }]}>{label}</Text>
    </Pressable>
  );
}

/* ---------- lencana status ---------- */

const TONES = {
  ok: { bg: '#DCF1E7', fg: '#0B5E57', dot: Brand.teal },
  wait: { bg: '#FBE6B8', fg: '#6B4300', dot: Brand.gold },
  bad: { bg: '#FDE2E0', fg: '#9B1C1C', dot: '#DC2626' },
  off: { bg: 'rgba(29,42,39,0.1)', fg: '#4B5551', dot: '#8A948F' },
} as const;

export function StatusBadge({ label, tone }: { label: string; tone: keyof typeof TONES }) {
  const palette = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: palette.dot }]} />
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

/* ---------- sobekan tiket ---------- */

/** Garis putus-putus dengan dua lubang di sisi kiri-kanan. `hole` = warna latar di belakang kartu. */
export function Perforation({ hole, line = Brand.authPaperLine }: { hole: string; line?: string }) {
  return (
    <View style={{ height: 0, zIndex: 2 }}>
      <View style={[styles.hole, { left: -10, backgroundColor: hole }]} />
      <View style={[styles.hole, { right: -10, backgroundColor: hole }]} />
      <View style={{ marginHorizontal: 20, borderTopWidth: 2, borderStyle: 'dashed', borderColor: line }} />
    </View>
  );
}

/* ---------- kartu poster (kartu event FE: poster 16:9 + sobekan) ---------- */

export function PosterCard({
  event,
  onPress,
  rank,
  width,
  favorite,
  onFavorite,
  favoriteBusy,
  index = 0,
}: {
  event: EventItem;
  onPress: () => void;
  rank?: number;
  width?: number;
  favorite?: boolean;
  onFavorite?: () => void;
  favoriteBusy?: boolean;
  index?: number;
}) {
  const url = getImageUrl(event.poster ?? event.image_url ?? event.banner);
  const closed = event.status === 'ditutup';
  const range = rentangHarga(event);

  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 70).springify().damping(18).stiffness(110)} style={width ? { width } : undefined}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Lihat detail ${event.nama_event}`} onPress={onPress}>
        <View style={styles.poster}>
          {url ? (
            <Image source={{ uri: url }} contentFit="cover" transition={250} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={styles.posterEmpty}>
              <DText numberOfLines={3} style={styles.posterEmptyText}>{event.nama_event}</DText>
            </View>
          )}
          <View style={[styles.notch, { left: -7 }]} />
          <View style={[styles.notch, { right: -7 }]} />
          <DateChip iso={event.tanggal} style={{ position: 'absolute', left: 9, top: 9 }} />
          {rank !== undefined ? (
            <View style={styles.rank}>
              <DText style={styles.rankText}>{String(rank).padStart(2, '0')}</DText>
            </View>
          ) : null}
          {closed ? (
            <View style={styles.closed}>
              <Text style={styles.closedText}>DITUTUP</Text>
            </View>
          ) : null}
        </View>
        {onFavorite ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favorite ? 'Hapus dari wishlist' : 'Simpan ke wishlist'}
            disabled={favoriteBusy}
            hitSlop={6}
            onPress={onFavorite}
            style={[styles.heart, favoriteBusy && { opacity: 0.5 }]}>
            <MaterialIcons name={favorite ? 'favorite' : 'favorite-border'} size={18} color={favorite ? '#E11D48' : Brand.ink} />
          </Pressable>
        ) : null}
        <Text numberOfLines={2} style={styles.cardTitle}>{event.nama_event}</Text>
        <View style={styles.cardLoc}>
          <MaterialIcons name="place" size={12} color={Brand.gray} />
          <Text numberOfLines={1} style={styles.cardLocText}>{event.lokasi}</Text>
        </View>
        <View style={styles.cardPriceRow}>
          <Text style={styles.cardPriceLbl}>MULAI</Text>
          <DText style={styles.cardPrice}>{range ? formatRupiah(range.min) : 'Belum tersedia'}</DText>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/* ---------- stempel berputar (FlyerHero) ---------- */

export function Stamp({ value, label, color = Brand.gold }: { value: string | number; label: string; color?: string }) {
  const rotation = useSharedValue(0);
  useEffect(() => {
    rotation.value = withRepeat(withTiming(360, { duration: 38000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(rotation);
  }, [rotation]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  const ring = `${label} • TIKET KONSER • ${label} • TIKET KONSER •`.toUpperCase();

  return (
    <View style={styles.stamp} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, spin]}>
        <Svg width="100%" height="100%" viewBox="0 0 200 200">
          <Defs>
            <Path id="ring" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0" />
          </Defs>
          <Circle cx="100" cy="100" r="96" fill="none" stroke={color} strokeWidth={2} strokeDasharray="2 6" />
          <SvgText fill={color} fontSize={17} fontWeight="700" letterSpacing={4}>
            <TextPath href="#ring">{ring}</TextPath>
          </SvgText>
        </Svg>
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <DText style={{ color, fontSize: 26 }}>{value}</DText>
      </View>
    </View>
  );
}

/* ---------- kepala halaman bergaya poster (FlyerHero) ---------- */

export function FlyerHero({
  kicker,
  title,
  tagline,
  blurb,
  stampValue,
  stampLabel,
  stats,
  ink = '#FFF4DC',
  muted = 'rgba(255,244,220,0.76)',
  line = 'rgba(255,244,220,0.24)',
}: {
  kicker: string;
  title: string;
  tagline: string;
  blurb?: string;
  stampValue?: string | number;
  stampLabel?: string;
  stats?: { value: string | number; label: string }[];
  ink?: string;
  muted?: string;
  line?: string;
}) {
  return (
    <View style={{ marginBottom: 6 }}>
      <Kicker>{kicker}</Kicker>
      <View style={{ marginTop: 6 }}>
        <DText style={[styles.flyerTitle, { color: ink }]}>{title}</DText>
        {stampValue !== undefined ? (
          <View style={styles.flyerStamp}>
            <Stamp value={stampValue} label={stampLabel ?? title} />
          </View>
        ) : null}
      </View>
      <Text style={[styles.flyerTagline, { color: ink }]}>{tagline}</Text>
      {blurb ? <Text style={[styles.flyerBlurb, { color: muted }]}>{blurb}</Text> : null}
      {stats?.length ? (
        <View style={[styles.statsRow, { borderColor: line }]}>
          {stats.map((stat, i) => (
            <View key={stat.label} style={[styles.statCell, i > 0 && { borderLeftWidth: 1.5, borderLeftColor: line, paddingLeft: 12 }]}>
              <DText weight="extra" numberOfLines={1} adjustsFontSizeToFit style={[styles.statValue, { color: ink }]}>{stat.value}</DText>
              <Text numberOfLines={1} style={[styles.statLabel, { color: muted }]}>{stat.label.toUpperCase()}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/* ---------- state kosong ---------- */

export function EmptyState({
  icon,
  title,
  text,
  action,
  dark = false,
}: {
  icon: IconName;
  title: string;
  text: string;
  action?: ReactNode;
  dark?: boolean;
}) {
  const ink = dark ? '#FFF4DC' : Brand.ink;
  return (
    <View style={[styles.empty, { borderColor: dark ? 'rgba(255,244,220,0.3)' : Brand.line }]}>
      <MaterialIcons name={icon} size={40} color={dark ? Brand.gold : Brand.teal} />
      <DText style={[styles.emptyTitle, { color: ink }]}>{title}</DText>
      <Text style={[styles.emptyText, { color: dark ? 'rgba(255,244,220,0.75)' : Brand.gray }]}>{text}</Text>
      {action ? <View style={{ marginTop: 16 }}>{action}</View> : null}
    </View>
  );
}

/** Kotak muat (skeleton) pengganti spinner, seperti halaman FE. */
export function Skeleton({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) {
  const opacity = useSharedValue(0.55);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 800, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ height, borderRadius: 12, backgroundColor: Brand.poster }, animated, style]} />;
}

const styles = StyleSheet.create({
  dateChip: {
    minWidth: 44,
    alignItems: 'center',
    paddingHorizontal: 7,
    paddingTop: 4,
    paddingBottom: 5,
    borderRadius: 7,
    backgroundColor: Brand.paper,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  dateChipLarge: { minWidth: 56, borderRadius: 9, paddingHorizontal: 10 },
  dateDay: { fontSize: 22, lineHeight: 22 },
  dateMon: { marginTop: 1, fontSize: 10, fontWeight: '800', letterSpacing: 1.6, color: Brand.ink },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  kicker: { fontSize: 11.5, fontWeight: '700', letterSpacing: 2.2 },
  kickerLine: { height: 1.5, width: 44 },
  secRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  secIcon: { marginTop: 3, width: 36, height: 36, borderRadius: 8, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  secTitle: { fontSize: 32, lineHeight: 32 },
  secBar: { width: 44, height: 4, borderRadius: 4, marginTop: 7, backgroundColor: Brand.gold },
  secHint: { marginTop: 8, fontSize: 13, color: Brand.gray },
  btn: {
    minHeight: 50,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
  },
  btnCompact: { minHeight: 44, paddingHorizontal: 14 },
  btnText: { fontSize: 15, fontWeight: '800' },
  back: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingLeft: 10,
    paddingRight: 15,
    borderWidth: 1.5,
    borderRadius: 999,
  },
  backText: { fontSize: 13.5, fontWeight: '600' },
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 4, paddingLeft: 9, paddingRight: 11, borderRadius: 999 },
  badgeDot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 11.5, fontWeight: '700' },
  hole: { position: 'absolute', top: -10, width: 20, height: 20, borderRadius: 10 },
  poster: { aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: Brand.poster },
  posterEmpty: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 14, paddingBottom: 30 },
  posterEmptyText: { fontSize: 26, lineHeight: 25, textAlign: 'center', color: 'rgba(31,41,55,0.7)' },
  notch: { position: 'absolute', top: '62%', width: 14, height: 14, borderRadius: 7, backgroundColor: Brand.paper },
  rank: { position: 'absolute', left: 0, bottom: 0, paddingHorizontal: 11, paddingTop: 2, borderTopRightRadius: 12, backgroundColor: Brand.paper },
  rankText: { fontSize: 36, lineHeight: 38 },
  closed: { position: 'absolute', right: 9, top: 9, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 5, backgroundColor: Brand.ink },
  closedText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  heart: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  cardTitle: { marginTop: 11, fontSize: 14.5, lineHeight: 18, fontWeight: '700', color: Brand.ink },
  cardLoc: { marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardLocText: { flex: 1, fontSize: 12, color: Brand.gray },
  cardPriceRow: { marginTop: 8, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  cardPriceLbl: { fontSize: 10.5, fontWeight: '600', letterSpacing: 1.1, color: Brand.gray },
  cardPrice: { fontSize: 22, lineHeight: 22 },
  stamp: { width: 74, height: 74 },
  flyerStamp: { position: 'absolute', right: 0, top: -30, transform: [{ rotate: '-8deg' }] },
  flyerTitle: { fontSize: 76, lineHeight: 64, letterSpacing: -0.4 },
  flyerTagline: { marginTop: 16, fontSize: 20, lineHeight: 25, fontWeight: '600', maxWidth: 440 },
  flyerBlurb: { marginTop: 8, fontSize: 14, lineHeight: 21, maxWidth: 440 },
  statsRow: { marginTop: 22, flexDirection: 'row', borderTopWidth: 1.5, borderBottomWidth: 1.5 },
  statCell: { flex: 1, paddingVertical: 12, paddingRight: 10, minWidth: 0 },
  statValue: { fontSize: 28, lineHeight: 28 },
  statLabel: { marginTop: 5, fontSize: 10, fontWeight: '600', letterSpacing: 1.3 },
  empty: { alignItems: 'center', paddingVertical: 38, paddingHorizontal: 22, borderWidth: 2, borderStyle: 'dashed', borderRadius: 16 },
  emptyTitle: { marginTop: 10, fontSize: 28, lineHeight: 28, textAlign: 'center' },
  emptyText: { marginTop: 8, fontSize: 13.5, lineHeight: 20, textAlign: 'center', maxWidth: 300 },
});
