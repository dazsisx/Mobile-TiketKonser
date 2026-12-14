import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ComponentProps } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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

// Wishlist dan hasil pencarian tetap ada sebagai halaman (dibuka dari Beranda), tapi tidak tampil di bar.
const TABS: { name: string; label: string; icon: IconName }[] = [
  { name: 'index', label: 'Beranda', icon: 'home-filled' },
  { name: 'explore', label: 'Jelajah', icon: 'explore' },
  { name: 'orders', label: 'Pesanan', icon: 'confirmation-number' },
  { name: 'profile', label: 'Profil', icon: 'person' },
];

const BAR_HEIGHT = 62; // tinggi pill
const PAD = 4; // jarak kapsul ke tepi pill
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
  const { width } = useWindowDimensions();

  const pillW = Math.min(width - 24, 440);
  const innerW = pillW - BORDER * 2 - PAD * 2;
  const count = TABS.length;
  const activeW = Math.min(136, Math.max(104, innerW * 0.36));
  const inactiveW = (innerW - activeW) / (count - 1);
  const eqW = innerW / count;
  const labelSlot = activeW - ICON - LABEL_GAP - 24;

  const currentKey = state.routes[state.index]?.key;
  const routes = TABS.map((tab) => state.routes.find((route) => route.name === tab.name));
  // Halaman hasil pencarian ('cari') adalah bagian dari Jelajah, jadi tab Jelajah tetap menyala di sana.
  const currentName = state.routes[state.index]?.name ?? '';
  const activeName = currentName === 'cari' ? 'explore' : currentName;
  const activeIdx = TABS.findIndex((tab) => tab.name === activeName);

  // pos = posisi kapsul (pecahan saat meluncur), has = 1 bila salah satu tab di bar sedang aktif.
  const pos = useSharedValue(Math.max(activeIdx, 0));
  const has = useSharedValue(activeIdx >= 0 ? 1 : 0);
  useEffect(() => {
    if (activeIdx >= 0) pos.value = withSpring(activeIdx, SPRING);
    has.value = withTiming(activeIdx >= 0 ? 1 : 0, { duration: 220 });
  }, [activeIdx, pos, has]);

  // Bar disembunyikan selagi keyboard terbuka (mis. mengetik di kolom cari), supaya tidak melayang di atas keyboard.
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, () => setKeyboardOpen(true));
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  function tick() {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
  }

  function pressTab(route: RouteLike) {
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (route.key !== currentKey && !event.defaultPrevented) navigateToTab(route.key);
  }

  function longPressTab(route: RouteLike) {
    emitter.emit({ type: 'tabLongPress', target: route.key });
  }

  const capsuleStyle = useAnimatedStyle(() => ({
    opacity: has.value,
    transform: [{ translateX: has.value * pos.value * inactiveW }],
  }));

  if (keyboardOpen) return null;

  return (
    <View style={[styles.wrap, { bottom: insets.bottom + BOTTOM_GAP }]}>
      <View style={[styles.pill, { width: pillW }]}>
        <View style={[styles.tabsLayer, { width: innerW }]}>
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
        </View>
      </View>
    </View>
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
});