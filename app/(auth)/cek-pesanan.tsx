import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AuthShell from '@/components/auth/auth-shell';
import HasilCek from '@/components/pembelian/hasil-cek';
import { BackPill, BrandButton, DText, EmptyState, Kicker } from '@/components/ui/brand';
import { ErrorBanner, Field, PrimaryButton } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import {
  ApiError,
  kirimOtpCekPesanan,
  verifikasiOtpCekPesanan,
  type CekContact,
  type CekPembelianResult,
} from '@/utils/api';

type Mode = 'email' | 'telepon';
type Step = 'kontak' | 'otp' | 'hasil';

const OTP_LENGTH = 6; // BE: utils/otp.js OTP_LENGTH
const RESEND_SECONDS = 60; // jeda tombol kirim ulang; batas sebenarnya (3x/15 mnt per kontak) ada di BE
// Aturan yang sama dengan BE (utils/cekPembelian.js) supaya salah ketik ketahuan sebelum request.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Sama dengan normalisasiTelepon BE: 0812xxx, +62812xxx, 62812xxx, 812xxx -> 0812xxx. */
function normalisasiTelepon(value: string) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('62')) digits = digits.slice(2);
  digits = digits.replace(/^0+/, '');
  return digits ? `0${digits}` : '';
}

export default function CekPesananScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('email');
  const [step, setStep] = useState<Step>('kontak');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [validMinutes, setValidMinutes] = useState(10);
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [results, setResults] = useState<CekPembelianResult[] | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  /** Kontak tervalidasi, atau null (pesan error sudah di-set). Dikirim sebagaimana diketik; BE menormalkan sendiri. */
  function readContact(): CekContact | null {
    if (mode === 'email') {
      const value = email.trim();
      if (!EMAIL_REGEX.test(value) || value.length > 150) {
        setError('Format email tidak valid.');
        return null;
      }
      return { email: value };
    }
    const value = phone.trim();
    const normalized = normalisasiTelepon(value);
    if (normalized.length < 9 || normalized.length > 15) {
      setError('Format nomor HP tidak valid.');
      return null;
    }
    return { no_telepon: value };
  }

  async function sendCode() {
    if (sending || cooldown > 0) return;
    setError('');
    setInfo('');
    const contact = readContact();
    if (!contact) return;
    setSending(true);
    try {
      const result = await kirimOtpCekPesanan(contact);
      setValidMinutes(result.berlaku_menit);
      setStep('otp');
      setCode('');
      setCooldown(RESEND_SECONDS);
      setInfo(
        mode === 'email'
          ? 'Jika ada pesanan dengan email ini, kode OTP sudah kami kirim. Cek kotak masuk atau folder spam.'
          : 'Jika ada pesanan dengan nomor ini, kode OTP dikirim ke email yang tersimpan pada pesanan. Cek kotak masuk atau folder spam.'
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Kode OTP gagal dikirim.');
    } finally {
      setSending(false);
    }
  }

  async function verify() {
    if (checking) return;
    setError('');
    if (!new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)) {
      setError(`Masukkan ${OTP_LENGTH} digit kode OTP.`);
      return;
    }
    const contact = readContact();
    if (!contact) return;
    setChecking(true);
    try {
      setResults(await verifikasiOtpCekPesanan(contact, code));
      setStep('hasil');
      setCode('');
    } catch (caught) {
      setCode('');
      if (caught instanceof ApiError && caught.status === 0) {
        setError('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.');
      } else {
        setError(caught instanceof Error ? caught.message : 'Kode OTP tidak valid.');
      }
    } finally {
      setChecking(false);
    }
  }

  function changeContact() {
    setStep('kontak');
    setCode('');
    setError('');
    setInfo('');
  }

  function startOver() {
    // Hasil berisi data pesanan dan QR: dibuang dari memori saat pengguna selesai.
    setResults(null);
    setEmail('');
    setPhone('');
    setCode('');
    setCooldown(0);
    setError('');
    setInfo('');
    setStep('kontak');
  }

  if (step === 'hasil' && results) {
    return (
      <SafeAreaView style={styles.resultPage}>
        <ScrollView contentContainerStyle={styles.resultScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.resultInner}>
            <BackPill onPress={startOver} label="Cek pesanan lain" />
            <View>
              <Kicker>Tanpa login</Kicker>
              <DText style={styles.resultTitle}>Hasil pengecekan</DText>
              <Text style={styles.resultSub}>
                {results.length ? `${results.length} pesanan ditemukan, terbaru di atas.` : 'Belum ada pesanan yang terhubung dengan kontak ini.'}
              </Text>
            </View>
            {results.length === 0 ? (
              <EmptyState dark icon="inbox" title="Belum ada pesanan" text="Pastikan email atau nomor HP sama dengan yang dipakai saat membeli tiket." />
            ) : (
              results.map((item, index) => <HasilCek key={item.kode_tiket ?? `pesanan-${index}`} data={item} />)
            )}
            <Text style={styles.resultNote}>Kode OTP hanya berlaku sekali. Untuk memuat ulang status, minta kode baru.</Text>
            <BrandButton tone="ghostDark" label="Masuk untuk riwayat lengkap" onPress={() => router.replace('/(auth)/login')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const otpStep = step === 'otp';
  const contactLabel = mode === 'email' ? email.trim() : phone.trim();

  return (
    <AuthShell
      kicker="Tanpa akun juga bisa"
      title="Cek pesanan"
      subtitle={
        otpStep
          ? <>Masukkan {OTP_LENGTH} digit kode OTP untuk <Text style={styles.strong}>{contactLabel}</Text>. Berlaku {validMinutes} menit.</>
          : 'Lihat status pesanan dan QR tiketmu tanpa masuk. Kami kirim kode OTP ke email pembeli untuk memastikan pesanan ini milikmu.'
      }
      back={{ href: '/(auth)/welcome', label: 'Kembali' }}
      footer={
        otpStep ? (
          <View style={styles.footerCol}>
            <View style={styles.resendRow}>
              <Text style={styles.footText}>Belum menerima kode? </Text>
              <Text
                accessibilityRole="button"
                onPress={() => void sendCode()}
                style={[styles.footAction, (cooldown > 0 || sending) && styles.disabled]}>
                {sending ? 'Mengirim...' : cooldown > 0 ? `Kirim ulang (${cooldown}s)` : 'Kirim ulang'}
              </Text>
            </View>
            <Text accessibilityRole="button" onPress={changeContact} style={[styles.footAction, { marginTop: 10 }]}>
              {mode === 'email' ? 'Ganti email' : 'Ganti nomor HP'}
            </Text>
          </View>
        ) : (
          <Text style={styles.footText}>
            Punya akun?{' '}
            <Text accessibilityRole="link" onPress={() => router.push('/(auth)/login')} style={styles.footAction}>Masuk</Text>
            {' '}untuk melihat seluruh riwayat.
          </Text>
        )
      }>
      {error ? <ErrorBanner message={error} /> : null}

      {!otpStep ? (
        <>
          <View style={styles.segment} accessibilityRole="tablist">
            {(['email', 'telepon'] as Mode[]).map((value) => {
              const active = mode === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => { setMode(value); setError(''); }}
                  style={[styles.segmentItem, active && styles.segmentActive]}>
                  <MaterialIcons name={value === 'email' ? 'mail-outline' : 'phone-iphone'} size={17} color={active ? Brand.paper : Brand.authPaperInk} />
                  <Text style={[styles.segmentText, active && { color: Brand.paper }]}>{value === 'email' ? 'Email' : 'Nomor HP'}</Text>
                </Pressable>
              );
            })}
          </View>
          {mode === 'email' ? (
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="Email yang dipakai saat membeli"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={() => void sendCode()}
            />
          ) : (
            <>
              <Field
                label="Nomor HP"
                value={phone}
                onChangeText={setPhone}
                placeholder="08xxxxxxxxxx"
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={20}
              />
              <Text style={styles.hint}>Kode OTP dikirim ke email yang tersimpan pada pesanan dengan nomor ini.</Text>
            </>
          )}
          <PrimaryButton label="Kirim kode OTP" onPress={() => void sendCode()} loading={sending} />
        </>
      ) : (
        <>
          {info ? <Text style={styles.hint}>{info}</Text> : null}
          <Field
            label="Kode OTP"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, OTP_LENGTH))}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={OTP_LENGTH}
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            textAlign="center"
            style={styles.otpField}
          />
          <PrimaryButton label="Cek pesanan" onPress={() => void verify()} loading={checking} />
        </>
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  strong: { color: '#FFFFFF', fontWeight: '800' },
  hint: { color: Brand.authPaperMuted, fontSize: 12.5, lineHeight: 18 },
  segment: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 999, borderWidth: 1.5, borderColor: Brand.authPaperLine },
  segmentItem: { flex: 1, minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999 },
  segmentActive: { backgroundColor: Brand.ink },
  segmentText: { color: Brand.authPaperInk, fontSize: 14, fontWeight: '700' },
  otpField: { fontSize: 26, fontWeight: '800', letterSpacing: 9, minHeight: 60 },
  footerCol: { alignItems: 'center' },
  resendRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' },
  footText: { color: Brand.authPaperMuted, fontSize: 14, textAlign: 'center', lineHeight: 21 },
  footAction: { color: Brand.teal, fontSize: 14, fontWeight: '800' },
  disabled: { color: Brand.grayLight },
  resultPage: { flex: 1, backgroundColor: Brand.authBg },
  resultScroll: { paddingBottom: 40 },
  resultInner: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 16, gap: 18 },
  resultTitle: { marginTop: 6, color: Brand.authInk, fontSize: 48, lineHeight: 46 },
  resultSub: { marginTop: 8, color: 'rgba(255,244,220,0.78)', fontSize: 14, lineHeight: 21 },
  resultNote: { color: 'rgba(255,244,220,0.7)', fontSize: 12.5, lineHeight: 18 },
});
