import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand, Display } from '@/constants/theme';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

// Wishlist tetap ada sebagai halaman (dibuka lewat tombol hati di Jelajahi), tapi tidak tampil di bar.
const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Beranda', icon: 'home-filled' },
  { name: 'explore', label: 'Jelajah', icon: 'explore' },
  { name: 'orders', label: 'Pesanan', icon: 'confirmation-number' },
  { name: 'profile', label: 'Profil', icon: 'person' },
];

const BAR_HEIGHT = 62; // tinggi pill & diameter tombol search
const PAD = 4; // jarak kapsul ke tepi pill
const GAP = 10; // jarak pill ke tombol search
const BOTTOM_GAP = 10;
const BORDER = 1;
/** Tinggi area yang ditempati tab bar di atas inset bawah (tinggi bar + jarak ke tepi). */
export const TAB_BAR_FOOTPRINT = BAR_HEIGHT + BOTTOM_GAP;
const ITEM_HEIGHT = BAR_HEIGHT - BORDER * 2 - PAD * 2;
const ICON = 22;
const LABEL_GAP = 6;
const SPRING = { damping: 17, stiffness: 190, mass: 0.9 };
const GOLD_LINE = 'rgba(245,158,11,0.38)';
const MUTED = 'rgba(255,251,245,0.6)';

type RouteLike = { key: string; name: string; params?: object };

// expo-router 58 memberi tab bar kustom `emitter` + `navigateToTab` (bukan `navigation` seperti React Navigation lama).
export type FloatingTabBarProps = {
  state: { index: number; routes: RouteLike[] };
  emitter: {
    emit: (event: { type: string; target?: string; canPreventDefault?: boolean }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
};

export default function FloatingTabBar({ state, emitter, navigateToTab }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();

  const rowW = Math.min(width - 24, 480);
  const pillW = rowW - BAR_HEIGHT - GAP;
  const innerW = pillW - BORDER * 2 - PAD * 2;
  const count = TABS.length;
  const activeW = Math.min(124, Math.max(100, innerW * 0.4));
  const inactiveW = (innerW - activeW) / (count - 1);
  const eqW = innerW / count;
  const labelSlot = activeW - ICON - LABEL_GAP - 24;
  const searchOpenW = rowW - BAR_HEIGHT - GAP;

  const currentKey = state.routes[state.index]?.key;
  const routes = TABS.map((tab) => state.routes.find((route) => route.name === tab.name));
  const activeIdx = routes.findIndex((route) => route?.key === currentKey);

  // pos = posisi kapsul (pecahan saat meluncur), has = 1 bila salah satu tab di bar sedang aktif.
  const pos = useSharedValue(Math.max(activeIdx, 0));
  const has = useSharedValue(activeIdx >= 0 ? 1 : 0);
  useEffect(() => {
    if (activeIdx >= 0) pos.value = withSpring(activeIdx, SPRING);
    has.value = withTiming(activeIdx >= 0 ? 1 : 0, { duration: 220 });
  }, [activeIdx, pos, has]);

  // ---- search ----
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const s = useSharedValue(0); // 0 = tertutup, 1 = terbuka
  const kb = useSharedValue(0);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const exploreRoute = state.routes.find((route) => route.name === 'explore');
  const exploreQ = ((exploreRoute?.params as { q?: string } | undefined)?.q ?? '').toString();
  const onExplore = currentKey !== undefined && currentKey === exploreRoute?.key;

  // Saat bar tertutup, kolom search mengikuti filter yang aktif di halaman Jelajahi.
  const shown = open ? query : exploreQ;

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (event) => {
      kb.value = withTiming(event.endCoordinates.height, { duration: 220 });
    });
    const hide = Keyboard.addListener(hideEvent, () => {
      kb.value = withTiming(0, { duration: 200 });
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [kb]);

  function tick() {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
  }

  function openSearch() {
    tick();
    setQuery(exploreQ);
    setOpen(true);
    s.value = withSpring(1, SPRING);
    setTimeout(() => inputRef.current?.focus(), 140);
  }

  function closeSearch() {
    inputRef.current?.blur();
    Keyboard.dismiss();
    setOpen(false);
    s.value = withSpring(0, SPRING);
  }

  function changeQuery(text: string) {
    setQuery(text);
    // Di halaman Jelajahi, hasil ikut berubah selagi mengetik.
    if (onExplore) router.setParams({ q: text });
  }

  function submitQuery() {
    const q = shown.trim();
    if (onExplore) router.setParams({ q });
    else router.navigate({ pathname: '/(tabs)/explore', params: { q } });
    closeSearch();
  }

  function pressTab(route: RouteLike) {
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    // "Jelajah" membuka halaman Semua Kategori. Hasil pencarian tetap lewat kolom cari di bar ini.
    if (route.name === 'explore') {
      if (!event.defaultPrevented) router.push({ pathname: '/kategori/[slug]', params: { slug: 'semua' } });
      return;
    }
    if (route.key !== currentKey && !event.defaultPrevented) navigateToTab(route.key);
  }

  function longPressTab(route: RouteLike) {
    emitter.emit({ type: 'tabLongPress', target: route.key });
  }

  // ---- gaya animasi ----
  const wrapStyle = useAnimatedStyle(() => ({
    bottom: Math.max(insets.bottom, kb.value) + BOTTOM_GAP,
  }));
  const pillStyle = useAnimatedStyle(() => ({
    width: interpolate(s.value, [0, 1], [pillW, BAR_HEIGHT], 'clamp'),
  }));
  const searchStyle = useAnimatedStyle(() => ({
    width: interpolate(s.value, [0, 1], [BAR_HEIGHT, searchOpenW], 'clamp'),
  }));
  const tabsLayerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(s.value, [0, 0.5], [1, 0], 'clamp'),
  }));
  const backLayerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(s.value, [0.5, 1], [0, 1], 'clamp'),
  }));
  const searchIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(s.value, [0, 0.4], [1, 0], 'clamp'),
  }));
  const inputLayerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(s.value, [0.45, 1], [0, 1], 'clamp'),
  }));
  const capsuleStyle = useAnimatedStyle(() => ({
    opacity: has.value,
    transform: [{ translateX: has.value * pos.value * inactiveW }],
  }));

  return (
    <Animated.View style={[styles.wrap, wrapStyle]}>
      <View style={[styles.row, { width: rowW }]}>
        {/* ===== Pill navigasi ===== */}
        <Animated.View style={[styles.pill, pillStyle]}>
          <Animated.View
            style={[styles.tabsLayer, { width: innerW }, tabsLayerStyle, { pointerEvents: open ? 'none' : 'auto' }]}>
            {/* kapsul emas bertakik ala sobekan tiket, meluncur ke tab aktif */}
            <Animated.View style={[styles.capsule, { width: activeW }, capsuleStyle]}>
              <View style={[styles.notch, { left: -4 }]} />
              <View style={[styles.notch, { right: -4 }]} />
            </Animated.View>

            {TABS.map((tab, index) => {
              const route = routes[index];
              if (!route) return null;
              return (
                <TabItem
                  key={tab.name}
                  index={index}
                  tab={tab}
                  focused={index === activeIdx}
                  pos={pos}
                  has={has}
                  activeW={activeW}
                  inactiveW={inactiveW}
                  eqW={eqW}
                  labelSlot={labelSlot}
                  onPress={() => {
                    tick();
                    pressTab(route);
                  }}
                  onLongPress={() => longPressTab(route)}
                />
              );
            })}
          </Animated.View>

          {/* saat search terbuka, pill menciut menjadi tombol tutup */}
          <Animated.View style={[styles.fill, backLayerStyle, { pointerEvents: open ? 'auto' : 'none' }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup pencarian"
              onPress={closeSearch}
              style={styles.center}>
              <MaterialIcons name="arrow-back" size={24} color={Brand.gold} />
            </Pressable>
          </Animated.View>
        </Animated.View>

        {/* ===== Tombol search yang melebar menjadi kolom pencarian ===== */}
        <Animated.View style={[styles.search, searchStyle]}>
          <Animated.View style={[styles.fill, searchIconStyle, { pointerEvents: open ? 'none' : 'auto' }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cari event"
              onPress={openSearch}
              style={styles.center}>
              <MaterialIcons name="search" size={25} color={Brand.gold} />
            </Pressable>
          </Animated.View>

          <Animated.View style={[styles.inputLayer, inputLayerStyle, { pointerEvents: open ? 'auto' : 'none' }]}>
            <MaterialIcons name="search" size={21} color={Brand.gold} />
            <TextInput
              ref={inputRef}
              accessibilityLabel="Cari event, artis, atau lokasi"
              placeholder="Cari event, artis, lokasi"
              placeholderTextColor={MUTED}
              value={shown}
              onChangeText={changeQuery}
              onSubmitEditing={submitQuery}
              returnKeyType="search"
              autoCorrect={false}
              style={styles.input}
            />
            {shown ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hapus pencarian"
                hitSlop={8}
                onPress={() => {
                  changeQuery('');
                  inputRef.current?.focus();
                }}
                style={styles.clear}>
                <MaterialIcons name="close" size={16} color={Brand.ink} />
              </Pressable>
            ) : null}
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

function TabItem({
  index,
  tab,
  focused,
  pos,
  has,
  activeW,
  inactiveW,
  eqW,
  labelSlot,
  onPress,
  onLongPress,
}: {
  index: number;
  tab: { name: string; label: string; icon: IconName };
  focused: boolean;
  pos: SharedValue<number>;
  has: SharedValue<number>;
  activeW: number;
  inactiveW: number;
  eqW: number;
  labelSlot: number;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const jump = useSharedValue(0);

  // Ikon "melompat" kecil setiap kali tab ini menjadi aktif.
  useEffect(() => {
    if (focused) {
      jump.value = withSequence(withTiming(1, { duration: 110 }), withSpring(0, { damping: 8, stiffness: 260 }));
    }
  }, [focused, jump]);

  const itemStyle = useAnimatedStyle(() => {
    const p = Math.max(0, 1 - Math.abs(pos.value - index));
    const w = has.value * (inactiveW + (activeW - inactiveW) * p) + (1 - has.value) * eqW;
    return { width: w };
  });
  const labelStyle = useAnimatedStyle(() => {
    const p = Math.max(0, 1 - Math.abs(pos.value - index)) * has.value;
    return {
      width: p * labelSlot,
      marginLeft: p * LABEL_GAP,
      opacity: interpolate(p, [0.4, 1], [0, 1], 'clamp'),
    };
  });
  const activeIconStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(pos.value - index)) * has.value,
  }));
  const idleIconStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, 1 - Math.abs(pos.value - index)) * has.value,
  }));
  const iconBoxStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -5 * jump.value }, { scale: 1 + 0.18 * jump.value }],
  }));

  return (
    <Animated.View style={[styles.item, itemStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: focused }}
        onPress={onPress}
        onLongPress={onLongPress}
        style={styles.itemPress}>
        <Animated.View style={[styles.iconBox, iconBoxStyle]}>
          <Animated.View style={[styles.iconLayer, idleIconStyle]}>
            <MaterialIcons name={tab.icon} size={ICON} color={MUTED} />
          </Animated.View>
          <Animated.View style={[styles.iconLayer, activeIconStyle]}>
            <MaterialIcons name={tab.icon} size={ICON} color={Brand.ink} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[styles.labelBox, labelStyle]}>
          <Text numberOfLines={1} style={styles.label}>
            {tab.label}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', pointerEvents: 'box-none' },
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  pill: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: Brand.ink,
    borderWidth: BORDER,
    borderColor: GOLD_LINE,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.38,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  tabsLayer: { position: 'absolute', left: PAD, top: PAD, height: ITEM_HEIGHT, flexDirection: 'row' },
  capsule: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: ITEM_HEIGHT,
    borderRadius: ITEM_HEIGHT / 2,
    backgroundColor: Brand.gold,
  },
  notch: {
    position: 'absolute',
    top: (ITEM_HEIGHT - 8) / 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Brand.ink,
  },
  item: { height: ITEM_HEIGHT, overflow: 'hidden' },
  itemPress: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  iconBox: { width: ICON, height: ICON },
  iconLayer: { position: 'absolute', left: 0, top: 0, width: ICON, height: ICON, alignItems: 'center', justifyContent: 'center' },
  labelBox: { overflow: 'hidden' },
  label: {
    color: Brand.ink,
    fontFamily: Display.extra,
    fontSize: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  search: {
    height: BAR_HEIGHT,
    borderRadius: BAR_HEIGHT / 2,
    backgroundColor: Brand.ink,
    borderWidth: BORDER,
    borderColor: GOLD_LINE,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.38,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 14,
  },
  inputLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 18,
    paddingRight: 12,
  },
  input: { flex: 1, minWidth: 0, color: Brand.paper, fontSize: 15, paddingVertical: 0, outlineStyle: 'none' } as never,
  clear: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Brand.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
});