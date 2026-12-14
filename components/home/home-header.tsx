import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { BrandLogo } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';

/**
 * Header beranda ala aplikasi mobile: logo + aksi cepat (wishlist, profil),
 * satu baris sapaan kecil, lalu kolom cari berbentuk pill.
 * Tekan Enter di kolom cari memanggil `onSearch` (hasil tampil di Beranda); `onClear` dipanggil saat kata kunci dihapus.
 */
export default function HomeHeader({
  nama,
  avatarUrl,
  onSearch,
  onClear,
  onWishlist,
  onProfile,
}: {
  nama?: string;
  avatarUrl?: string | null;
  onSearch: (query: string) => void;
  onClear: () => void;
  onWishlist: () => void;
  onProfile: () => void;
}) {
  const [query, setQuery] = useState('');

  function submit() {
    onSearch(query.trim());
  }

  function clear() {
    setQuery('');
    onClear();
  }

  const initials = nama?.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'DR';
  const firstName = nama?.split(' ')[0];

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <BrandLogo size={30} />
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Buka wishlist" onPress={onWishlist} hitSlop={4} style={styles.iconButton}>
            <MaterialIcons name="favorite-border" size={20} color={Brand.ink} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Buka profil" onPress={onProfile} hitSlop={4} style={styles.avatar}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} contentFit="cover" style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </Pressable>
        </View>
      </View>

      <Text numberOfLines={1} style={styles.greeting}>
        {firstName ? <>Halo, <Text style={styles.greetingName}>{firstName}</Text>. </> : null}
        Mau nonton apa hari ini?
      </Text>

      <View style={styles.search}>
        <MaterialIcons name="search" size={22} color={Brand.gray} />
        <TextInput
          accessibilityLabel="Cari acara"
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            if (!text) onClear();
          }}
          onSubmitEditing={submit}
          returnKeyType="search"
          placeholder="Cari konser, artis, atau kota"
          placeholderTextColor={Brand.grayLight}
          style={styles.input}
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Hapus kata kunci" onPress={clear} hitSlop={8}>
            <MaterialIcons name="cancel" size={18} color={Brand.grayLight} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 6 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: Brand.border, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: Brand.gold, fontSize: 13, fontWeight: '900' },
  greeting: { marginTop: 14, fontSize: 14, color: Brand.gray },
  greetingName: { color: Brand.ink, fontWeight: '800' },
  search: {
    marginTop: 10,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Brand.border,
    shadowColor: '#1F2937',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  input: { flex: 1, height: '100%', fontSize: 14.5, color: Brand.ink, paddingVertical: 0 },
});
