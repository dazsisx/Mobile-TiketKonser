import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PurchaseHeader from '@/components/pembelian/purchase-header';
import { BrandButton, DText, EmptyState, Perforation, SectionTitle, Skeleton } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { createOrder, fetchEventById, formatRupiah, type EventItem } from '@/utils/api';
import { sisaOf } from '@/utils/format';

const MAX_TICKETS_PER_ORDER = 5;
type IconName = ComponentProps<typeof MaterialIcons>['name'];

function Card({ title, icon, action, children }: { title: string; icon: IconName; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.cardIcon}><MaterialIcons name={icon} size={16} color={Brand.gold} /></View>
        <DText style={styles.cardTitle}>{title}</DText>
        {action}
      </View>
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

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
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 130 + insets.bottom }}>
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
                <DText style={styles.lineAmt}>{formatRupiah(total)}</DText>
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

          <View style={{ marginTop: 34 }}>
            <SectionTitle title="Detail pesanan" hint="Periksa kembali pesananmu sebelum lanjut ke pembayaran." />
          </View>

          <View style={{ marginTop: 20, gap: 16 }}>
            <Card title="Data pembeli" icon="person">
              <View style={styles.buyer}>
                <View style={styles.avatar}><DText style={{ color: Brand.gold, fontSize: 22 }}>{initials}</DText></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.buyerName}>{user?.nama}</Text>
                  <Text style={styles.buyerMail}>{user?.email}</Text>
                  <Text style={styles.buyerNote}>Pesanan dicatat atas akun yang sedang login.</Text>
                </View>
              </View>
            </Card>

            <Card
              title="Tiket dipilih"
              icon="confirmation-number"
              action={<Pressable onPress={goBack} hitSlop={10}><Text style={styles.cardLink}>Ubah</Text></Pressable>}>
              <View style={styles.chosen}>
                <View style={styles.chosenBar} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.lineName}>{tier.nama_kelas}</Text>
                  <Text style={styles.lineSub}>{formatRupiah(harga)} × {jumlah} tiket · sisa {sisa.toLocaleString('id-ID')}</Text>
                </View>
                <DText style={styles.lineAmt}>{formatRupiah(total)}</DText>
              </View>
            </Card>

            <Card title="Cara pembayaran" icon="verified-user">
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <MaterialIcons name="info-outline" size={18} color={Brand.teal} style={{ marginTop: 2 }} />
                <Text style={styles.payInfo}>
                  Setelah menekan <Text style={{ fontWeight: '800', color: Brand.ink }}>Buat Pesanan</Text>, pilih metode pembayaran
                  (QRIS, e-wallet, virtual account, atau kartu) di halaman berikutnya. E-ticket (QR) terbit otomatis setelah
                  pembayaran berhasil dikonfirmasi.
                </Text>
              </View>
            </Card>

            <Card title="Persetujuan" icon="check">
              <View style={{ gap: 10 }}>
                <Check checked={agreeTerms} onChange={setAgreeTerms}>
                  Saya setuju dengan <Link href="/legal/terms" style={styles.link}>Syarat & Ketentuan</Link> yang berlaku di DR Star.
                </Check>
                <Check checked={agreePrivacy} onChange={setAgreePrivacy}>
                  Saya menyetujui <Link href="/legal/privacy" style={styles.link}>Kebijakan Privasi & Pemrosesan Data</Link> DR Star.
                </Check>
              </View>
            </Card>
          </View>
          {submitError ? <View style={{ marginTop: 16 }}><ErrorBanner message={submitError} /></View> : null}
        </View>
      </ScrollView>

      <View style={[styles.dock, { paddingBottom: 12 + insets.bottom }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.dockLbl}>{`TOTAL ${jumlah} TIKET`}</Text>
          <DText style={styles.dockAmt}>{formatRupiah(total)}</DText>
        </View>
        <View style={{ minWidth: 170 }}>
          <BrandButton label={submitting ? 'Memproses...' : 'Buat Pesanan'} icon="arrow-forward" loading={submitting} disabled={!canPay} onPress={() => void pay()} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Brand.paper },
  body: { paddingHorizontal: 16, paddingTop: 24 },
  summary: { borderRadius: 16, backgroundColor: Brand.authPaper, borderWidth: 1.5, borderColor: Brand.line, overflow: 'visible' },
  sumTop: { padding: 18, paddingBottom: 16 },
  sumLabel: { color: Brand.authPaperMuted, fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  sumEvent: { marginTop: 6, fontSize: 30, lineHeight: 29, color: Brand.authPaperInk },
  sumBottom: { padding: 18, paddingTop: 16 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lineName: { color: Brand.ink, fontSize: 15.5, fontWeight: '700' },
  lineSub: { marginTop: 3, color: Brand.gray, fontSize: 12.5 },
  lineAmt: { fontSize: 24, lineHeight: 24 },
  total: { marginTop: 14, paddingTop: 14, borderTopWidth: 1.5, borderTopColor: Brand.authPaperLine, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  totalLbl: { color: Brand.authPaperMuted, fontSize: 11.5, fontWeight: '700', letterSpacing: 1.4 },
  totalAmt: { fontSize: 34, lineHeight: 34 },
  card: { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1.5, borderBottomColor: Brand.line },
  cardIcon: { width: 28, height: 28, borderRadius: 7, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { flex: 1, fontSize: 24, lineHeight: 26 },
  cardLink: { color: Brand.teal, fontSize: 13.5, fontWeight: '700', textDecorationLine: 'underline' },
  cardBody: { padding: 16 },
  buyer: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  buyerName: { color: Brand.ink, fontSize: 16, fontWeight: '700' },
  buyerMail: { marginTop: 2, color: Brand.gray, fontSize: 13.5 },
  buyerNote: { marginTop: 5, color: Brand.grayLight, fontSize: 12 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chosenBar: { width: 4, alignSelf: 'stretch', borderRadius: 4, backgroundColor: Brand.gold },
  payInfo: { flex: 1, color: '#4B5563', fontSize: 13.5, lineHeight: 21 },
  agree: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: Brand.line, minHeight: 56, alignItems: 'flex-start' },
  box: { width: 22, height: 22, marginTop: 1, borderRadius: 6, borderWidth: 1.5, borderColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  agreeText: { flex: 1, color: '#4B5563', fontSize: 13.5, lineHeight: 20 },
  link: { color: Brand.teal, fontWeight: '700', textDecorationLine: 'underline' },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 12, backgroundColor: Brand.ink, elevation: 16, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: -6 } },
  dockLbl: { color: 'rgba(255,255,255,0.65)', fontSize: 10.5, fontWeight: '700', letterSpacing: 1.5 },
  dockAmt: { color: '#FFFFFF', fontSize: 28, lineHeight: 28 },
});
