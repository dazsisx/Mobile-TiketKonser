import { useRouter } from 'expo-router';
import { useState } from 'react';

import AuthShell from '@/components/auth/auth-shell';
import { ErrorBanner, Field, PrimaryButton } from '@/components/ui/mobile-ui';
import { forgotPassword } from '@/utils/api';
import { saveResetEmail } from '@/utils/session-storage';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setError('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    setLoading(true);
    try {
      await forgotPassword(normalizedEmail);
      await saveResetEmail(normalizedEmail);
      router.push('/(auth)/verify-otp');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Kode OTP gagal dikirim.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      kicker="Lupa kata sandi"
      title="Atur ulang"
      subtitle="Masukkan email terdaftar. Kami akan mengirim kode OTP untuk mengatur ulang kata sandimu."
      back={{ href: '/(auth)/login', label: 'Kembali ke masuk' }}>
      {error ? <ErrorBanner message={error} /> : null}
      <Field
        label="Alamat email"
        value={email}
        onChangeText={setEmail}
        placeholder="kamu@contoh.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <PrimaryButton label="Kirim kode OTP" onPress={() => void submit()} loading={loading} />
    </AuthShell>
  );
}

