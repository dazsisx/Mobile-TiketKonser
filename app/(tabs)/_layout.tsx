import { Redirect, Tabs } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { HapticTab } from '@/components/haptic-tab';
import { useAuth } from '@/contexts/AuthContext';
import { Brand, Display } from '@/constants/theme';

export default function TabLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user || user.role !== 'pelanggan') return <Redirect href="/(auth)/welcome" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Bar navigasi bawah meniru "dock" gelap di website: tinta + emas.
        tabBarActiveTintColor: Brand.gold,
        tabBarInactiveTintColor: 'rgba(255,255,255,0.62)',
        tabBarButton: HapticTab as never,
        tabBarStyle: {
          backgroundColor: Brand.ink,
          borderTopWidth: 0,
          elevation: 12,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontFamily: Display.extra, fontSize: 13, letterSpacing: 0.8, textTransform: 'uppercase' },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Beranda',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="home-filled" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Jelajah',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="explore" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Pesanan',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="confirmation-number" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="wishlist"
        options={{
          title: 'Wishlist',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="favorite" size={size} color={color as string} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, size }) => <MaterialIcons name="person" size={size} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
