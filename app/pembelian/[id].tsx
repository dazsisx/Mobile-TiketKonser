import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as MediaLibrary from 'expo-media-library/legacy';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState, type ComponentProps } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ETicketCard, { type ETicketData } from '@/components/pembelian/eticket-card';
import PurchaseHeader from '@/components/pembelian/purchase-header';
import SnapEmbed from '@/components/pembelian/snap-embed';
import { BrandButton, DText, EmptyState, Skeleton, StatusBadge } from '@/components/ui/brand';
import { ErrorBanner } from '@/components/ui/mobile-ui';
import { Brand } from '@/constants/theme';
import { STATUS_LABEL, STATUS_TONE, formatHariTanggal, formatJamWib, formatSisaWaktu, refundInfo, statusOf } from '@/utils/format';
import Grain from '@/components/ui/grain';
import { fetchEventById, fetchMyOrder, serverNow, uploadPaymentProof, formatJam, formatRupiah, formatTanggal, getImageUrl, type EventItem, type Order } from '@/utils/api';

const POLL_INTERVAL_MS = 5000;
type Stage = 'bayar' | 'verifikasi' | 'lunas' | 'ditolak' | 'dibatalkan' | 'kadaluarsa';
type IconName = ComponentProps<typeof MaterialIcons>['name'];

const STAGE: Record<Stage, { title: string; desc: string; tone: 'gold' | 'teal' | 'red'; icon: IconName }> = {
  bayar: {
    title: 'Pesanan Dibuat',
    desc: 'Selesaikan pembayaran sebelum batas waktu. E-ticket terbit otomatis setelah pembayaran berhasil.',
    tone: 'gold',
    icon: 'schedule',
  },
  verifikasi: {
    title: 'Menunggu Verifikasi',
    desc: 'Pembayaranmu sedang diperiksa. QR tiket akan muncul di halaman ini setelah disetujui.',
    tone: 'gold',
    icon: 'hourglass-top',
  },
  lunas: {
    title: 'Pembayaran Berhasil!',
    desc: 'Terima kasih! Pembayaranmu sudah diverifikasi. Setiap tiket punya QR sendiri, tunjukkan QR-nya saat masuk venue.',
    tone: 'teal',
    icon: 'check-circle',
  },
  ditolak: {
    title: 'Pembayaran Ditolak',
    desc: 'Pembayaranmu tidak dapat diverifikasi. Silakan buat pesanan baru atau hubungi kami.',
    tone: 'red',
    icon: 'cancel',
  },
  dibatalkan: {
    title: 'Pesanan Dibatalkan',
    desc: 'Pesanan ini dibatalkan dan tiketnya tidak berlaku lagi. Informasi pengembalian dana ada di bawah.',
    tone: 'red',
    icon: 'event-busy',
  },
  kadaluarsa: {
    title: 'Pesanan Kedaluwarsa',
    desc: 'Batas waktu pembayaran sudah lewat. Silakan buat pesanan baru.',
    tone: 'red',
    icon: 'timer-off',
  },
};
const TONE_COLOR = { gold: Brand.gold, teal: Brand.mint, red: '#F87171' } as const;

function stageOf(order: Order): Stage {
  if (order.status_bayar === 'lunas') return 'lunas';
  if (order.status_bayar === 'ditolak') return order.dibatalkan_pada ? 'dibatalkan' : 'ditolak';
  if (order.status_bayar === 'kadaluarsa') return 'kadaluarsa';
  return order.bukti_bayar ? 'verifikasi' : 'bayar';
}

function qrSource(value: string) {
  return /^(data:|https?:)/i.test(value) ? value : (getImageUrl(value) ?? value);
}

export default function OrderStatusScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, bayar } = useLocalSearchParams<{ id: string; bayar?: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => serverNow());
  const autoOpened = useRef(false);
  const [proof, setProof] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const { width: screenW } = useWindowDimensions();
  const ticketRefs = useRef<(React.ComponentRef<typeof View> | null)[]>([]);
  const [slide, setSlide] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<{ ok: boolean; text: string } | null>(null);

  const poll = useCallback(async () => {
    try {
      setOrder(await fetchMyOrder(id));
      setError('');
    } catch {
      /* polling gagal: coba lagi pada putaran berikutnya */
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    fetchMyOrder(id)
      .then(async (data) => {
        if (cancelled) return;
        setOrder(data);
        const detail = await fetchEventById(data.event_id).catch(() => null);
        if (!cancelled) setEvent(detail);
      })
      .catch((caught) => { if (!cancelled) setError(caught instanceof Error ? caught.message : 'Pesanan gagal dimuat.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  const waiting = order?.status_bayar === 'pending' && !order.bukti_bayar && Boolean(order.payment_url);

  // Selama menunggu pembayaran, cek status berkala; begitu lunas halaman berubah sendiri.
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [waiting, poll]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const openPayment = useCallback(async () => {
    const url = order?.payment_url;
    if (!url) return;
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      setError('Halaman pembayaran tidak dapat dibuka.');
    }
    // Setelah kembali dari halaman pembayaran, periksa status terbaru.
    void poll();
  }, [order?.payment_url, poll]);

  // Hanya di web (tidak ada WebView): datang dari checkout, buka halaman pembayaran satu kali.
  // Di aplikasi, metode pembayaran tampil langsung di halaman ini (SnapEmbed).
  useEffect(() => {
    if (Platform.OS === 'web' && bayar === '1' && waiting && !autoOpened.current) {
      autoOpened.current = true;
      void openPayment();
    }
  }, [bayar, waiting, openPayment]);

  async function pickProof() {
    setUploadError('');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setUploadError('Izinkan akses galeri untuk memilih bukti pembayaran.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (result.canceled) return;
      const asset = result.assets[0];
      const mime = asset.mimeType ?? 'image/jpeg';
      if (!/^image\/(png|jpe?g|webp|gif)$/i.test(mime)) {
        setUploadError('File harus berupa gambar (JPG, PNG, WEBP, atau GIF).');
        return;
      }
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        setUploadError('Ukuran file maksimal 5 MB.');
        return;
      }
      setProof(asset);
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : 'Gambar gagal dipilih.');
    }
  }

  async function submitProof() {
    if (!proof || !order || uploading) return;
    setUploading(true);
    setUploadError('');
    try {
      const updated = await uploadPaymentProof(order.id, proof.uri, proof.fileName ?? `bukti-${Date.now()}.jpg`, proof.mimeType ?? 'image/jpeg');
      setOrder(updated);
      setProof(null);
      void poll();
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : 'Bukti pembayaran gagal diunggah.');
    } finally {
      setUploading(false);
    }
  }

  function goBack() {
    router.replace('/(tabs)/orders');
  }

  /** Simpan kartu e-ticket (lengkap dengan QR) sebagai gambar ke galeri. */
  async function saveTickets(indexes: number[]) {
    if (saving || indexes.length === 0) return;
    setSaving(true);
    setSaveNote(null);
    try {
      if (Platform.OS !== 'web') {
        const permission = await MediaLibrary.requestPermissionsAsync(true);
        if (!permission.granted) {
          setSaveNote({ ok: false, text: 'Izinkan akses galeri agar e-ticket bisa disimpan.' });
          return;
        }
      }
      let saved = 0;
      for (const index of indexes) {
        const node = ticketRefs.current[index];
        if (!node) continue;
        if (Platform.OS === 'web') {
          const dataUri = await captureRef(node as never, { format: 'png', quality: 1, result: 'data-uri' });
          const link = document.createElement('a');
          link.href = dataUri;
          link.download = `e-ticket-${order?.kode_tiket ?? order?.id}-${index + 1}.png`;
          link.click();
        } else {
          const uri = await captureRef(node as never, { format: 'png', quality: 1, result: 'tmpfile' });
          await MediaLibrary.saveToLibraryAsync(uri);
        }
        saved += 1;
      }
      setSaveNote({ ok: true, text: saved > 1 ? `${saved} e-ticket tersimpan di galeri.` : 'E-ticket tersimpan di galeri.' });
    } catch (caught) {
      setSaveNote({ ok: false, text: caught instanceof Error ? caught.message : 'E-ticket gagal disimpan.' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.page}>
        <PurchaseHeader event={null} step={3} onBack={goBack} />
        <View style={{ padding: 16, gap: 14 }}>
          <Skeleton height={120} />
          <Skeleton height={160} />
        </View>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.page}>
        <PurchaseHeader event={null} step={3} onBack={goBack} />
        <View style={{ padding: 16 }}>
          <EmptyState
            icon="error-outline"
            title="Pesanan tidak ditemukan"
            text={error || 'Pesanan tidak tersedia atau bukan milik akunmu.'}
            action={<BrandButton label="Ke daftar pesanan" tone="ink" onPress={goBack} />}
          />
        </View>
      </View>
    );
  }

  const stage = stageOf(order);
  const info = STAGE[stage];
  const sisa = waiting && order.batas_bayar ? new Date(order.batas_bayar).getTime() - now : null;
  const created = order.createdAt ?? order.created_at;
  const eventName = event?.nama_event ?? order.event?.nama_event ?? 'Event';
  const tickets = order.tiket ?? [];
  const bookingCode = order.kode_tiket ?? `#${order.id}`;

  const rows: [string, string][] = [
    ['Event', eventName],
    ['Kelas tiket', order.kategori_tiket?.nama_kelas ?? 'Tiket'],
    ['Jumlah', `${order.jumlah} tiket`],
    ['Total', formatRupiah(order.total_harga)],
    ...(created ? ([['Dipesan', `${formatTanggal(created)}, ${formatJam(created)}`]] as [string, string][]) : []),
    ...(stage === 'bayar' && order.batas_bayar
      ? ([['Batas pembayaran', `${formatTanggal(order.batas_bayar)}, ${formatJam(order.batas_bayar)}`]] as [string, string][])
      : []),
  ];

  return (
    <View style={styles.page}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}>
        <PurchaseHeader event={event} step={3} onBack={goBack} />

        {/* ===== status ===== */}
        <View style={styles.statusBlock}>
          <Grain />
          <View style={styles.statusRow}>
            <View style={[styles.statusIcon, { backgroundColor: TONE_COLOR[info.tone] }]}>
              <MaterialIcons name={info.icon} size={26} color={Brand.ink} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <DText style={styles.statusTitle}>{info.title}</DText>
              <Text style={styles.statusDesc}>{stage === 'lunas' ? 'Geser untuk melihat semua e-ticket.' : info.desc}</Text>
            </View>
          </View>
        </View>

        <View style={styles.body}>
          {error ? <ErrorBanner message={error} /> : null}

          {/* ===== pembayaran ===== */}
          {stage === 'bayar' ? (
            <View style={styles.card}>
              <View style={styles.cardPad}>
                <Text style={styles.label}>PEMBAYARAN</Text>
                <DText style={styles.amount}>{formatRupiah(order.total_harga)}</DText>
                {sisa !== null && sisa > 0 ? (
                  <View style={[styles.timer, sisa < 5 * 60000 && { backgroundColor: '#FDE2E0' }]} accessibilityRole="timer">
                    <MaterialIcons name="schedule" size={14} color={sisa < 5 * 60000 ? '#9B1C1C' : '#6B4300'} />
                    <Text style={[styles.timerText, sisa < 5 * 60000 && { color: '#9B1C1C' }]}>Bayar dalam {formatSisaWaktu(sisa)}</Text>
                  </View>
                ) : null}
                {sisa !== null && sisa <= 0 ? (
                  <View style={styles.expiring} accessibilityRole="alert">
                    <MaterialIcons name="hourglass-top" size={16} color="#6B4300" />
                    <Text style={styles.expiringText}>Batas waktu pembayaran habis. Menunggu konfirmasi status dari server…</Text>
                  </View>
                ) : null}
                <View style={{ marginTop: 16 }}>
                  {sisa !== null && sisa <= 0 ? null : order.payment_url ? (
                    Platform.OS === 'web' ? (
                      <BrandButton label="Pilih metode pembayaran" icon="arrow-forward" onPress={() => void openPayment()} />
                    ) : (
                      <View style={{ gap: 10 }}>
                        <Text style={styles.methodTitle}>Pilih metode pembayaran</Text>
                        <SnapEmbed uri={order.payment_url} onReturn={() => void poll()} />
                        <Pressable accessibilityRole="link" onPress={() => void openPayment()} hitSlop={8}>
                          <Text style={styles.browserLink}>Ada kendala? Buka di browser</Text>
                        </Pressable>
                      </View>
                    )
                  ) : (
                    <View style={{ gap: 12 }}>
                      <Text style={styles.muted}>
                        Lakukan pembayaran sebesar <Text style={{ fontWeight: '800', color: Brand.ink }}>{formatRupiah(order.total_harga)}</Text> sesuai
                        instruksi dari penyelenggara, lalu unggah foto bukti pembayarannya.
                      </Text>
                      <Pressable accessibilityRole="button" onPress={() => void pickProof()} style={styles.drop}>
                        <View style={styles.dropIcon}><MaterialIcons name="upload-file" size={20} color={Brand.gold} /></View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.dropTitle}>Bukti pembayaran</Text>
                          <Text numberOfLines={1} style={styles.muted}>{proof?.fileName ?? 'JPG, PNG, WEBP, GIF hingga 5 MB'}</Text>
                        </View>
                      </Pressable>
                      {uploadError ? <ErrorBanner message={uploadError} /> : null}
                      <BrandButton label="Unggah Bukti Pembayaran" icon="arrow-forward" loading={uploading} disabled={!proof} onPress={() => void submitProof()} />
                    </View>
                  )}
                </View>
                <BrandButton tone="ghost" label="Periksa status pembayaran" icon="refresh" trailing={false} compact onPress={() => void poll()} style={{ marginTop: 10 }} />
                <Text style={[styles.muted, { marginTop: 12 }]}>
                  Status diperbarui otomatis. Setelah bayar, QR tiket akan muncul di halaman ini.
                </Text>
              </View>
            </View>
          ) : null}

          {/* ===== e-ticket ===== */}
          {stage === 'lunas' ? (
            tickets.length === 0 ? (
              <EmptyState icon="qr-code-2" title="Tiket disiapkan" text="Tiketmu sedang disiapkan. Tarik ke atas atau periksa status lagi." action={<BrandButton label="Periksa lagi" tone="ink" compact onPress={() => void poll()} />} />
            ) : (
              <View style={{ gap: 12 }}>
                <ScrollView
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  style={{ marginHorizontal: -16 }}
                  onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / screenW))}>
                  {tickets.map((ticket, index) => {
                    const data: ETicketData = {
                      eventName,
                      dateText: event?.tanggal ? formatHariTanggal(event.tanggal) : order.event?.tanggal ? formatHariTanggal(order.event.tanggal) : '',
                      timeText: event?.tanggal ? formatJamWib(event.tanggal) : order.event?.tanggal ? formatJamWib(order.event.tanggal) : '',
                      venue: event?.lokasi ?? order.event?.lokasi ?? '',
                      className: order.kategori_tiket?.nama_kelas ?? 'Tiket',
                      nomor: ticket.nomor_urut,
                      total: order.jumlah,
                      bookingCode,
                      qrUri: ticket.qr_code ? qrSource(ticket.qr_code) : null,
                      status: ticket.status === 'aktif' ? 'aktif' : ticket.status === 'terpakai' ? 'terpakai' : 'batal',
                    };
                    return (
                      <View key={ticket.nomor_urut} style={{ width: screenW, alignItems: 'center' }}>
                        <ETicketCard data={data} width={Math.min(screenW, 460)} captureRef={(node) => { ticketRefs.current[index] = node; }} />
                      </View>
                    );
                  })}
                </ScrollView>

                {tickets.length > 1 ? (
                  <View style={styles.dots} accessibilityLabel={`Tiket ${slide + 1} dari ${tickets.length}`}>
                    {tickets.map((ticket, index) => (
                      <View key={ticket.nomor_urut} style={[styles.dot, index === slide && styles.dotOn]} />
                    ))}
                  </View>
                ) : null}

                <BrandButton
                  label={tickets.length > 1 ? `Simpan tiket ${slide + 1} ke galeri` : 'Simpan e-ticket ke galeri'}
                  icon="file-download"
                  loading={saving}
                  disabled={tickets[slide]?.status !== 'aktif'}
                  onPress={() => void saveTickets([slide])}
                />
                {tickets.filter((t) => t.status === 'aktif').length > 1 ? (
                  <BrandButton
                    tone="ghost"
                    label="Simpan semua tiket"
                    trailing={false}
                    disabled={saving}
                    onPress={() => void saveTickets(tickets.map((t, i) => (t.status === 'aktif' ? i : -1)).filter((i) => i >= 0))}
                  />
                ) : null}
                {saveNote ? (
                  saveNote.ok ? (
                    <View style={styles.saveOk} accessibilityLiveRegion="polite">
                      <MaterialIcons name="check-circle" size={16} color={Brand.teal} />
                      <Text style={styles.saveOkText}>{saveNote.text}</Text>
                    </View>
                  ) : (
                    <ErrorBanner message={saveNote.text} />
                  )
                ) : null}
              </View>
            )
          ) : null}

          {/* ===== pembatalan & refund ===== */}
          {stage === 'dibatalkan' ? <CancelCard order={order} /> : null}

          {/* ===== kode booking ===== */}
          <View style={styles.booking}>
            <Text style={[styles.label, { color: 'rgba(255,244,220,0.7)' }]}>KODE BOOKING</Text>
            <DText selectable style={styles.code}>{bookingCode}</DText>
            <Text style={styles.bookingNote}>Simpan kode ini untuk bantuan terkait pesananmu.</Text>
          </View>

          {/* ===== detail ===== */}
          <View style={styles.card}>
            <View style={[styles.cardPad, { gap: 0 }]}>
              <View style={{ marginBottom: 10 }}><StatusBadge tone={STATUS_TONE[statusOf(order)]} label={STATUS_LABEL[statusOf(order)]} /></View>
              <DText style={styles.detailTitle}>Detail pemesanan</DText>
              {rows.map(([label, value], index) => (
                <View key={label} style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: Brand.line }]}>
                  <Text style={styles.rowLabel}>{label}</Text>
                  <Text style={styles.rowValue}>{value}</Text>
                </View>
              ))}
            </View>
          </View>

          <BrandButton tone="ink" label="Lihat semua pesanan" onPress={goBack} />
          {stage === 'ditolak' || stage === 'dibatalkan' || stage === 'kadaluarsa' ? (
            <BrandButton
              tone="ghost"
              label="Pesan ulang"
              onPress={() => router.replace({ pathname: '/pembelian/tiket/[id]', params: { id: String(order.event_id) } })}
            />
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function CancelCard({ order }: { order: Order }) {
  const refund = refundInfo(order);
  if (!refund) return null;
  const rows: [string, string][] = [];
  if (order.dibatalkan_pada) rows.push(['Dibatalkan', `${formatTanggal(order.dibatalkan_pada)}, ${formatJam(order.dibatalkan_pada)}`]);
  if (order.refund_jumlah) rows.push(['Jumlah refund', formatRupiah(order.refund_jumlah)]);
  if (order.refund_pada) rows.push(['Dana dikembalikan', `${formatTanggal(order.refund_pada)}, ${formatJam(order.refund_pada)}`]);
  return (
    <View style={styles.card}>
      <View style={styles.cardPad}>
        <Text style={styles.label}>PENGEMBALIAN DANA</Text>
        <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><StatusBadge tone={refund.tone} label={refund.label} /></View>
        <Text style={[styles.muted, { marginTop: 10 }]}>{refund.text}</Text>
        {rows.map(([label, value], index) => (
          <View key={label} style={[styles.row, { borderTopWidth: 1, borderTopColor: Brand.line, marginTop: index === 0 ? 10 : 0 }]}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={styles.rowValue}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  expiring: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: '#FBE6B8' },
  expiringText: { flex: 1, color: '#6B4300', fontSize: 13, lineHeight: 19, fontWeight: '600' },
  page: { flex: 1, backgroundColor: Brand.paper },
  statusBlock: { backgroundColor: Brand.ink, paddingHorizontal: 16, paddingBottom: 38 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  statusIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  statusTitle: { color: '#FFFFFF', fontSize: 30, lineHeight: 30 },
  statusDesc: { marginTop: 4, color: 'rgba(255,255,255,0.78)', fontSize: 13.5, lineHeight: 19 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(31,41,55,0.2)' },
  dotOn: { width: 18, backgroundColor: Brand.gold },
  saveOk: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  saveOkText: { color: Brand.teal, fontSize: 13, fontWeight: '700' },
  body: { padding: 16, paddingTop: 20, gap: 18 },
  card: { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: Brand.line, overflow: 'hidden' },
  cardPad: { padding: 18 },
  label: { color: Brand.gray, fontSize: 11, fontWeight: '700', letterSpacing: 1.8 },
  amount: { marginTop: 4, fontSize: 44, lineHeight: 44 },
  timer: { alignSelf: 'flex-start', marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 11, borderRadius: 999, backgroundColor: '#FBE6B8' },
  timerText: { color: '#6B4300', fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'] },
  drop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 13, borderWidth: 1.5, borderStyle: 'dashed', borderColor: Brand.ink, backgroundColor: Brand.paper },
  dropIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: Brand.ink, alignItems: 'center', justifyContent: 'center' },
  dropTitle: { color: Brand.ink, fontSize: 14.5, fontWeight: '700' },
  muted: { color: Brand.gray, fontSize: 13, lineHeight: 19 },
  methodTitle: { color: Brand.ink, fontSize: 15, fontWeight: '800' },
  browserLink: { color: Brand.teal, fontSize: 13, fontWeight: '700', textAlign: 'center', paddingVertical: 4 },
  booking: { borderRadius: 16, backgroundColor: Brand.authBg, padding: 18 },
  code: { marginTop: 4, color: Brand.authInk, fontSize: 38, lineHeight: 40, letterSpacing: 1 },
  bookingNote: { marginTop: 6, color: 'rgba(255,244,220,0.7)', fontSize: 12.5 },
  detailTitle: { fontSize: 28, lineHeight: 28, marginBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 11 },
  rowLabel: { color: Brand.gray, fontSize: 13.5 },
  rowValue: { flex: 1, textAlign: 'right', color: Brand.ink, fontSize: 14, fontWeight: '600' },
});
