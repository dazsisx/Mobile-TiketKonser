import { Redirect, Tabs } from 'expo-router';

import FloatingTabBar, { type FloatingTabBarProps } from '@/components/ui/floating-tab-bar';
import { useAuth } from '@/contexts/AuthContext';

export default function TabLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user || user.role !== 'pelanggan') return <Redirect href="/(auth)/welcome" />;

  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <FloatingTabBar {...(props as unknown as FloatingTabBarProps)} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
      <Tabs.Screen name="explore" options={{ title: 'Jelajah' }} />
      <Tabs.Screen name="orders" options={{ title: 'Pesanan' }} />
      {/* Wishlist tidak tampil di bar; dibuka lewat tombol hati di halaman Jelajahi. */}
      <Tabs.Screen name="wishlist" options={{ title: 'Wishlist' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
      {/* Jelajah = halaman Semua Kategori. Hasil pencarian lengkap ada di 'cari' (tidak ada di bar karena bar kustom hanya menampilkan 4 tab; dibuka lewat kolom cari). */}
      <Tabs.Screen name="cari" options={{ title: 'Cari' }} />
    </Tabs>
  );
}