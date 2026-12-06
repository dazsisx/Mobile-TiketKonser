import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import AuthShell from '@/components/auth/auth-shell';
import { ErrorBanner, Field, PrimaryButton } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { loginUser } from '@/utils/api';

export default function LoginScreen() {
  const router = useRouter();
  const { login, showSplash, hideSplash } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      const data = await loginUser({ email: email.trim(), password });
      if (data.role !== 'pelanggan') {
        throw new Error('Aplikasi ini hanya untuk akun pelanggan.');
      }
      // Tampilkan splash loading screen sesudah login
      showSplash('Menyiapkan akun kamu...');
      await login(data);
      await new Promise((resolve) => setTimeout(resolve, 800));
      router.replace('/(tabs)');
      setTimeout(() => hideSplash(), 400);
    } catch (caught) {
      hideSplash();
      setError(caught instanceof Error ? caught.message : 'Gagal masuk. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      kicker="Selamat datang kembali"
      title="Masuk"
      subtitle="Masuk untuk menemukan dan memesan event favoritmu."
      back={{ href: '/(auth)/welcome', label: 'Kembali' }}
      footer={
        <View style={styles.line}>
          <Text style={styles.muted}>Belum punya akun? </Text>
          <Link href="/(auth)/register" style={styles.link}>Daftar sekarang</Link>
        </View>
      }>
      {error ? <ErrorBanner message={error} /> : null}
      <Field
        label="Alamat email"
        value={email}
        onChangeText={setEmail}
        placeholder="kamu@contoh.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="next"
      />
      <View>
        <Field
          label="Kata sandi"
          value={password}
          onChangeText={setPassword}
          placeholder="Masukkan kata sandi"
          secureTextEntry={!showPassword}
          autoComplete="password"
          textContentType="password"
          onSubmitEditing={() => void submit()}
        />
        <Pressable
          accessibilityLabel={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          onPress={() => setShowPassword((value) => !value)}
          hitSlop={6}
          style={styles.showPassword}>
          <MaterialIcons name={showPassword ? 'visibility-off' : 'visibility'} size={20} color={Brand.gray} />
        </Pressable>
      </View>
      <Link href="/(auth)/forgot-password" style={styles.forgot}>Lupa kata sandi?</Link>
      <PrimaryButton label="Masuk" onPress={() => void submit()} loading={loading} />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  showPassword: { position: 'absolute', right: 8, bottom: 4, padding: 10 },
  forgot: { color: Brand.teal, fontSize: 13.5, fontWeight: '700', alignSelf: 'flex-end', marginTop: -6 },
  line: { flexDirection: 'row', justifyContent: 'center' },
  muted: { color: Brand.authPaperMuted, fontSize: 14 },
  link: { color: Brand.teal, fontSize: 14, fontWeight: '800' },
});
