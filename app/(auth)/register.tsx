import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import AuthShell from '@/components/auth/auth-shell';
import { ErrorBanner, Field, PrimaryButton } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { registerUser } from '@/utils/api';

export default function RegisterScreen() {
  const router = useRouter();
  const { showSplash, hideSplash } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Nama, email, dan kata sandi wajib diisi.');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    if (!agreed) {
      setError('Setujui syarat dan kebijakan privasi terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      await registerUser({
        nama: name.trim(),
        email: email.trim(),
        password,
        ...(phone.trim() ? { no_telepon: phone.trim() } : {}),
      });
      showSplash('Akun berhasil dibuat. Mengalihkan...');
      await new Promise((resolve) => setTimeout(resolve, 800));
      router.replace('/(auth)/login');
      setTimeout(() => hideSplash(), 400);
    } catch (caught) {
      hideSplash();
      setError(caught instanceof Error ? caught.message : 'Pendaftaran gagal. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      kicker="Bergabung bersama DR Star"
      title="Buat akun"
      subtitle="Daftar untuk mulai memesan event favoritmu."
      back={{ href: '/(auth)/welcome', label: 'Kembali' }}
      footer={
        <View style={styles.loginLine}>
          <Text style={styles.muted}>Sudah punya akun? </Text>
          <Link href="/(auth)/login" style={styles.inlineLink}>Masuk</Link>
        </View>
      }>
      {error ? <ErrorBanner message={error} /> : null}
      <Field label="Nama lengkap" value={name} onChangeText={setName} placeholder="Nama sesuai identitas" autoComplete="name" />
      <Field label="Alamat email" value={email} onChangeText={setEmail} placeholder="kamu@contoh.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <Field label="Nomor telepon (opsional)" value={phone} onChangeText={setPhone} placeholder="08xxxxxxxxxx" keyboardType="phone-pad" autoComplete="tel" />
      <Field label="Kata sandi" value={password} onChangeText={setPassword} placeholder="Minimal 6 karakter" secureTextEntry autoComplete="new-password" />
      <Field label="Konfirmasi kata sandi" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Ulangi kata sandi" secureTextEntry autoComplete="new-password" />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        onPress={() => setAgreed((value) => !value)}
        style={styles.agreement}>
        <View style={[styles.checkbox, agreed && styles.checkboxSelected]}>
          {agreed ? <MaterialIcons name="check" size={15} color={Brand.gold} /> : null}
        </View>
        <Text style={styles.agreementText}>
          Saya menyetujui <Link href="/legal/terms" style={styles.inlineLink}>Syarat & Ketentuan</Link> dan <Link href="/legal/privacy" style={styles.inlineLink}>Kebijakan Privasi</Link>.
        </Text>
      </Pressable>
      <PrimaryButton label="Buat akun" onPress={() => void submit()} loading={loading} />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  agreement: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingVertical: 2, minHeight: 44 },
  checkbox: { width: 22, height: 22, marginTop: 1, borderWidth: 1.5, borderColor: Brand.ink, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: Brand.ink },
  agreementText: { flex: 1, color: Brand.authPaperMuted, fontSize: 13.5, lineHeight: 20 },
  inlineLink: { color: Brand.teal, fontWeight: '800' },
  loginLine: { flexDirection: 'row', justifyContent: 'center' },
  muted: { color: Brand.authPaperMuted, fontSize: 14 },
});
