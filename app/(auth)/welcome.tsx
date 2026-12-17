import { Image } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';

import PosterMarquee from '@/components/auth/poster-marquee';
import { BrandButton, DText, Kicker, Ribbon } from '@/components/ui/brand';
import { BrandLogo } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useKategori } from '@/contexts/KategoriContext';

export default function WelcomeScreen() {
  const router = useRouter();
  const { kategori } = useKategori();
  return (
    <SafeAreaView style={styles.safeArea}>
      <PosterMarquee />
      <Image source={require('@/assets/images/ballonbaru1.png')} contentFit="contain" style={styles.balloon} />
      <View style={styles.content}>
        <View style={styles.logo}><BrandLogo variant="mark" size={36} /></View>

        <Animated.View entering={FadeInDown.springify().damping(16).stiffness(95)} style={styles.hero}>
          <Kicker>Temukan acara favoritmu</Kicker>
          <DText style={styles.title}>Semua keseruan,{'\n'}di satu <Text style={{ color: Brand.gold }}>panggung.</Text></DText>
          <Text style={styles.subtitle}>
            Temukan konser dan acara pilihan, pesan tiket, lalu simpan semuanya dalam satu akun.
          </Text>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(140).springify().damping(16).stiffness(100)} style={styles.actions}>
          <BrandButton label="Masuk ke akun" icon="arrow-forward" onPress={() => router.push('/(auth)/login')} />
          <BrandButton label="Buat akun baru" tone="ghostDark" onPress={() => router.push('/(auth)/register')} />
          <Text accessibilityRole="link" onPress={() => router.push('/(auth)/cek-pesanan')} style={styles.cekLink}>
            Cek pesanan tanpa login
          </Text>
          <Text style={styles.legal}>
            Dengan melanjutkan, kamu menyetujui{' '}
            <Link href="/legal/terms" style={styles.link}>Syarat & Ketentuan</Link> dan{' '}
            <Link href="/legal/privacy" style={styles.link}>Kebijakan Privasi</Link>.
          </Text>
        </Animated.View>
      </View>
      <Ribbon words={kategori.map((k) => k.label)} bg={Brand.gold} color={Brand.ink} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Brand.authBg },
  balloon: { position: 'absolute', right: -50, top: 90, width: 280, height: 280, opacity: 0.2 },
  content: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', justifyContent: 'space-between', paddingHorizontal: 22, paddingTop: 20, paddingBottom: 22 },
  logo: { width: 52, height: 52, borderRadius: 26, backgroundColor: Brand.authPaper, alignItems: 'center', justifyContent: 'center' },
  hero: { flex: 1, justifyContent: 'center' },
  title: { marginTop: 10, color: Brand.authInk, fontSize: 70, lineHeight: 64 },
  subtitle: { marginTop: 18, color: 'rgba(255,244,220,0.8)', fontSize: 15.5, lineHeight: 24, maxWidth: 360 },
  actions: { gap: 12 },
  legal: { color: 'rgba(255,244,220,0.65)', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 6 },
  cekLink: { color: Brand.gold, fontSize: 14, fontWeight: '800', textAlign: 'center', paddingVertical: 6 },
  link: { color: Brand.gold, fontWeight: '700' },
});
