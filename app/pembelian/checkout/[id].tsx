import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PurchaseHeader from '@/components/pembelian/purchase-header';
import PurchaseDock, { DOCK_SPACE } from '@/components/pembelian/purchase-dock';
import { BrandButton, DText, EmptyState, Perforation, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { createOrder, fetchEventById, formatRupiah, type EventItem } from '@/utils/api';
import { sisaOf } from '@/utils/format';

const MAX_TICKETS_PER_ORDER = 5;

function Check({ checked, onChange, children }: { checked: boolean; onChange: (value: boolean) => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={[styles.agree, checked && { borderColor: Brand.ink }]}>
      <View style={[styles.box, checked && { backgroundColor: Brand.ink }]}>
        {checked ? <MaterialIcons name="check" size={15} color={Brand.gold} /> : null}
      </View>
      <Text style={styles.agreeText}>{children}</Text>
    </Pressable>
  );
}

export default function CheckoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { id, kategori, jumlah: jumlahParam } = useLocalSearchParams<{ id: string; kategori?: string; jumlah?: string }>();
  const kategoriId = Number(kategori);
  const jumlah = Number(jumlahParam);

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchEventById(id)
      .then((data) => { if (!cancelled) setEvent(data); })
      .catch((caught) => { if (!cancelled) setLoadError(caught instanceof Error ? caught.message : 'Event gagal dimuat.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/pembelian/tiket/[id]', params: { id: String(id) } });
  }

  const tier = event?.kategori_tiket?.find((item) => item.id === kategoriId);
  const paramsValid = Number.isInteger(kategoriId) && Number.isInteger(jumlah) && jumlah >= 1 && jumlah <= MAX_TICKETS_PER_ORDER;

  function notice(title: string, text: string) {
    return (
      <View style={styles.page}>
        <PurchaseHeader event={event} step={2} onBack={goBack} />
        <View style={{ padding: 16 }}>
          <EmptyState icon="info-outline" title={title} text={text} action={<BrandButton label="Kembali" tone="ink" onPress={goBack} />} />
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.page}>
        <PurchaseHeader event={null} step={2} onBack={goBack} />
        <View style={{ padding: 16, gap: 14 }}>
          <Skeleton height={150} />
          <Skeleton height={110} />
          <Skeleton height={110} />
        </View>
      </View>
    );
  }
  if (loadError || !event) return notice('Event tidak ditemukan', loadError || 'Event tidak tersedia.');
  if (!paramsValid || !tier) return notice('Pilihan tiket tidak valid', 'Silakan pilih kategori dan jumlah tiket terlebih dahulu.');
  if (event.status !== 'aktif') return notice('Penjualan ditutup', 'Penjualan tiket untuk event ini sedang tidak dibuka.');

  const sisa = sisaOf(tier);
  const harga = parseFloat(tier.harga);
  const total = harga * jumlah;
  const kuotaCukup = jumlah <= sisa;
  const canPay = agreeTerms && agreePrivacy && kuotaCukup && !submitting;
  const initials = (user?.nama ?? '?').trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase() || '?';

  async function pay() {
    if (!canPay || !event || !tier) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const order = await createOrder({ event_id: event.id, kategori_tiket_id: tier.id, jumlah });
      if (!order.payment_url) throw new Error('Sesi pembayaran belum tersedia. Silakan coba lagi.');
      // submitting sengaja dibiarkan true agar pesanan tidak dibuat dua kali saat berpindah halaman.
      router.replace({ pathname: '/pembelian/[id]', params: { id: String(order.id), bayar: '1' } });
    } catch (caught) {
      setSubmitError(caught instanceof Error ? caught.message : 'Pesanan gagal dibuat.');
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.page}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: DOCK_SPACE + insets.bottom }}>
        <PurchaseHeader event={event} step={2} onBack={goBack} />

        <View style={styles.body}>
          {/* ringkasan pesanan = tiket sobek */}
          <View style={styles.summary}>
            <View style={styles.sumTop}>
              <Text style={styles.sumLabel}>RINGKASAN PESANAN</Text>
              <DText style={styles.sumEvent} numberOfLines={2}>{event.nama_event}</DText>
            </View>
            <Perforation hole={Brand.paper} />
            <View style={styles.sumBottom}>
              <View style={styles.line}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.lineName}>{tier.nama_kelas}</Text>
                  <Text style={styles.lineSub}>{jumlah} × {formatRupiah(harga)}</Text>
                </View>
                <Pressable accessibilityRole="button" onPress={goBack} hitSlop={10} style={styles.edit}>
                  <MaterialIcons name="edit" size={14} color={Brand.teal} />
                  <Text style={styles.cardLink}>Ubah</Text>
                </Pressable>
              </View>
              <View style={styles.total}>
                <Text style={styles.totalLbl}>{`TOTAL ${jumlah} TIKET`}</Text>
                <DText style={styles.totalAmt}>{formatRupiah(total)}</DText>
              </View>
              {!kuotaCukup ? (
                <View style={{ marginTop: 12 }}>
                  <ErrorBanner message={`Sisa kuota kategori ini hanya ${sisa} tiket. Kembali dan kurangi jumlahnya.`} />
                </View>
              ) : null}
            </View>
          </View>

          <Text style={styles.label}>PEMESAN</Text>
          <View style={styles.buyerCard}>
            <View style={styles.avatar}><DText style={{ color: Brand.gold, fontSize: 17 }}>{initials}</DText></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={styles.buyerName}>{user?.nama}</Text>
              <Text numberOfLines={1} style={styles.buyerMail}>{user?.email}</Text>
            </View>
            <MaterialIcons name="verified-user" size={20} color={Brand.teal} />
          </View>

          <View style={styles.payInfoBox}>
            <MaterialIcons name="info-outline" size={18} color={Brand.teal} style={{ marginTop: 1 }} />
            <Text style={styles.payInfo}>
              Metode pembayaran (QRIS, e-wallet, virtual account, kartu) dipilih di langkah berikutnya. E-ticket terbit otomatis setelah pembayaran terkonfirmasi.
            </Text>
          </View>

          <Text style={styles.label}>PERSETUJUAN</Text>
          <View style={{ gap: 8 }}>
            <Check checked={agreeTerms} onChange={setAgreeTerms}>
              Saya setuju dengan <Link href="/legal/terms" style={styles.link}>Syarat & Ketentuan</Link> Lok-in.
            </Check>
            <Check checked={agreePrivacy} onChange={setAgreePrivacy}>
              Saya menyetujui <Link href="/legal/privacy" style={styles.link}>Kebijakan Privasi</Link> Lok-in.
            </Check>
          </View>
          {submitError ? <View style={{ marginTop: 16 }}><ErrorBanner message={submitError} /></View> : null}
        </View>
      </ScrollView>

      <PurchaseDock label={`TOTAL ${jumlah} TIKET`} amount={formatRupiah(total)}>
        <BrandButton label={submitting ? 'Memproses...' : 'Buat Pesanan'} icon="arrow-forward" loading={submitting} disabled={!canPay} onPress={() => void pay()} />
      </PurchaseDock>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Brand.paper },
  body: { paddingHorizontal: 16, paddingTop: 18 },
  summary: { borderRadius: 16, backgroundColor: Brand.authPaper, borderWidth: 1.5, borderColor: Brand.line, overflow: 'visible' },
  sumTop: { padding: 16, paddingBottom: 14 },
  sumLabel: { color: Brand.authPaperMuted, fontSize: 10.5, fontWeight: '700', letterSpacing: 1.6 },
  sumEvent: { marginTop: 5, fontSize: 21, lineHeight: 22, color: Brand.authPaperInk },
  sumBottom: { padding: 16, paddingTop: 14 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lineName: { color: Brand.ink, fontSize: 15, fontWeight: '700' },
  lineSub: { marginTop: 2, color: Brand.gray, fontSize: 12.5 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 10, borderRadius: 999, backgroundColor: 'rgba(15,118,110,0.1)' },
  cardLink: { color: Brand.teal, fontSize: 13, fontWeight: '700' },
  total: { marginTop: 12, paddingTop: 12, borderTopWidth: 1.5, borderTopColor: Brand.authPaperLine, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  totalLbl: { color: Brand.authPaperMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.3 },
  totalAmt: { fontSize: 28, lineHeight: 29 },
  label: { marginTop: 20, marginBottom: 8, color: Brand.gray, fontSize: 11, fontWeight: '700', letterSpacing: 1.6 },
  buyerCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  buyerName: { color: Brand.ink, fontSize: 15, fontWeight: '700' },
  buyerMail: { marginTop: 1, color: Brand.gray, fontSize: 12.5 },
  payInfoBox: { flexDirection: 'row', gap: 10, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: 'rgba(15,118,110,0.08)' },
  payInfo: { flex: 1, color: '#4B5563', fontSize: 12.5, lineHeight: 18 },
  agree: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: Brand.line, backgroundColor: '#FFFFFF', minHeight: 50, alignItems: 'flex-start' },
  box: { width: 22, height: 22, marginTop: 0, borderRadius: 6, borderWidth: 1.5, borderColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  agreeText: { flex: 1, color: '#4B5563', fontSize: 13, lineHeight: 19 },
  link: { color: Brand.teal, fontWeight: '700', textDecorationLine: 'underline' },
});
