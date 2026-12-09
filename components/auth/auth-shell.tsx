import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { DText, Kicker, Perforation } from '@/components/ui/brand';
import { BrandLogo } from '@/components/ui/mobile-ui';
import { Body, Brand } from '@/constants/theme';

/**
 * Kerangka halaman masuk/daftar seperti website: latar hijau tua, kicker emas,
 * judul condensed krem, lalu formulir di atas "tiket" krem bersobekan.
 */
export default function AuthShell({
  kicker,
  title,
  subtitle,
  back,
  children,
  footer,
}: {
  kicker: string;
  title: string;
  subtitle?: ReactNode;
  back?: { href: Href; label: string };
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.page}>
      <Image source={require('@/assets/images/ballonbaru1.png')} contentFit="contain" style={styles.balloon} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}>
          <View style={styles.inner}>
            <View style={styles.topRow}>
              {back ? (
                <Link href={back.href} asChild>
                  <Pressable accessibilityRole="button" hitSlop={8} style={styles.back}>
                    <MaterialIcons name="arrow-back" size={16} color={Brand.authInk} />
                    <Text style={styles.backText}>{back.label}</Text>
                  </Pressable>
                </Link>
              ) : <View />}
              <View style={styles.logo}><BrandLogo variant="mark" size={32} /></View>
            </View>

            <Animated.View entering={FadeInDown.springify().damping(18).stiffness(110)}>
              <Kicker>{kicker}</Kicker>
              <DText style={styles.title}>{title}</DText>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(110).springify().damping(18).stiffness(110)} style={styles.ticket}>
              <View style={styles.form}>{children}</View>
              {footer ? (
                <>
                  <Perforation hole={Brand.authBg} />
                  <View style={styles.footer}>{footer}</View>
                </>
              ) : null}
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Brand.authBg },
  balloon: { position: 'absolute', right: -40, top: 40, width: 200, height: 200, opacity: 0.14 },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  inner: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 20, gap: 22 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingLeft: 10, paddingRight: 15, borderRadius: 999, borderWidth: 1.5, borderColor: 'rgba(255,244,220,0.3)' },
  backText: { color: Brand.authInk, fontSize: 13.5, fontWeight: '600', fontFamily: Body.semi },
  logo: { width: 44, height: 44, borderRadius: 22, backgroundColor: Brand.authPaper, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 8, color: Brand.authInk, fontSize: 56, lineHeight: 52 },
  subtitle: { marginTop: 12, color: 'rgba(255,244,220,0.78)', fontSize: 14.5, lineHeight: 22, fontFamily: Body.regular },
  ticket: { borderRadius: 18, backgroundColor: Brand.authPaper, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 14 }, elevation: 8 },
  form: { padding: 20, gap: 16 },
  footer: { padding: 20, paddingTop: 18, alignItems: 'center' },
});
