import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import AuthShell from '@/components/auth/auth-shell';
import { ErrorBanner, Field, PrimaryButton } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { resendResetOtp, verifyResetOtp } from '@/utils/api';
import { getResetEmail, saveResetToken } from '@/utils/session-storage';

const RESEND_SECONDS = 60;

export default function VerifyOtpScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    let active = true;
    getResetEmail()
      .then((storedEmail) => {
        if (!active) return;
        if (!storedEmail) router.replace('/(auth)/forgot-password');
        else setEmail(storedEmail);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Data pemulihan gagal dibaca.');
      });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function submit() {
    setError('');
    if (!email) {
      router.replace('/(auth)/forgot-password');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setError('Masukkan 6 digit kode OTP.');
      return;
    }
    setLoading(true);
    try {
      const result = await verifyResetOtp(email, code);
      await saveResetToken(result.resetToken);
      router.push('/(auth)/reset-password');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Kode OTP tidak valid atau kedaluwarsa.');
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    if (!email || cooldown > 0 || resending) return;
    setError('');
    setResending(true);
    try {
      await resendResetOtp(email);
      setCode('');
      setCooldown(RESEND_SECONDS);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Kode OTP gagal dikirim ulang.');
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthShell
      kicker="Verifikasi email"
      title="Kode OTP"
      subtitle={<>Masukkan kode 6 digit yang dikirim ke <Text style={styles.email}>{email || 'email kamu'}</Text>.</>}
      back={{ href: '/(auth)/forgot-password', label: 'Ganti email' }}
      footer={
        <View style={styles.resendRow}>
          <Text style={styles.resendText}>Belum menerima kode? </Text>
          <Text
            accessibilityRole="button"
            onPress={() => void resend()}
            style={[styles.resendAction, (cooldown > 0 || resending) && styles.resendDisabled]}>
            {resending ? 'Mengirim...' : cooldown > 0 ? `Kirim ulang (${cooldown}s)` : 'Kirim ulang'}
          </Text>
        </View>
      }>
      {error ? <ErrorBanner message={error} /> : null}
      <Field
        label="Kode OTP"
        value={code}
        onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
        placeholder="000000"
        keyboardType="number-pad"
        maxLength={6}
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        textAlign="center"
        style={styles.otpField}
      />
      <PrimaryButton label="Verifikasi kode" onPress={() => void submit()} loading={loading} />
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  email: { color: '#FFFFFF', fontWeight: '800' },
  otpField: { fontSize: 26, fontWeight: '800', letterSpacing: 9, minHeight: 60 },
  resendRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  resendText: { color: Brand.authPaperMuted, fontSize: 14 },
  resendAction: { color: Brand.teal, fontSize: 14, fontWeight: '800' },
  resendDisabled: { color: Brand.grayLight },
});
