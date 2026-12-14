import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { hasSeenOnboarding } from '@/utils/session-storage';

export default function IndexScreen() {
  const { user, isLoading, isSplashVisible } = useAuth();
  // null = belum dicek. Onboarding hanya untuk pengguna belum masuk yang belum pernah melihatnya.
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void hasSeenOnboarding().then((value) => {
      if (active) setSeen(value);
    });
    return () => {
      active = false;
    };
  }, []);

  // Tunggu sampai inisialisasi dan splash selesai
  if (isLoading || isSplashVisible || seen === null) {
    return null;
  }

  if (user) return <Redirect href="/(tabs)" />;
  return <Redirect href={seen ? '/(auth)/welcome' : '/onboarding'} />;
}
