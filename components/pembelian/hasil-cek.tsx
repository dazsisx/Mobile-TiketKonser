import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DText, Perforation, StatusBadge } from '@/components/ui/brand';
import { Brand } from '@/constants/theme';
import { formatJam, formatRupiah, formatTanggal, type CekPembelianResult } from '@/utils/api';

type Stage = 'bayar' | 'verifikasi' | 'lunas' | 'ditolak' | 'kadaluarsa';
type IconName = ComponentProps<typeof MaterialIcons>['name'];

function stageOf(data: CekPembelianResult): Stage {
  if (data.status_bayar === 'lunas') return 'lunas';
  if (data.status_bayar === 'ditolak') return 'ditolak';
  if (data.status_bayar === 'kadaluarsa') return 'kadaluarsa';
  return data.bukti_bayar_terunggah ? 'verifikasi' : 'bayar';
}

// Teks mengikuti website (HasilPembelian.tsx). Endpoint cek tamu tidak mengirim dibatalkan_pada / refund_status,
// jadi pesanan batal tampil sebagai "ditolak"; kalimatnya sengaja mencakup keduanya.
const STAGE: Record<Stage, { title: string; desc: string; tone: 'ok' | 'wait' | 'bad' | 'off'; icon: IconName }> = {
  bayar: {
    title: 'Menunggu pembayaran',
    desc: 'Pesanan ini belum dibayar. Masuk ke akun yang dipakai saat memesan untuk melanjutkan pembayaran.',
    tone: 'wait',
    icon: 'schedule',
  },
  verifikasi: {
    title: 'Menunggu verifikasi',
    desc: 'Bukti pembayaran sudah diterima dan sedang diperiksa admin. QR tiket muncul setelah disetujui.',
    tone: 'wait',
    icon: 'hourglass-top',
  },
  lunas: {
    title: 'Pembayaran berhasil',
    desc: 'Pembayaran terkonfirmasi. Setiap tiket punya QR sendiri, tunjukkan saat masuk venue.',
    tone: 'ok',
    icon: 'check-circle',
  },
  ditolak: {
    title: 'Ditolak atau dibatalkan',
    desc: 'Pembayaran tidak dapat diverifikasi, atau pesanan dibatalkan. Tiket tidak berlaku. Hubungi penyelenggara bila perlu.',
    tone: 'bad',
    icon: 'cancel',
  },
  kadaluarsa: {
    title: 'Pesanan kedaluwarsa',
    desc: 'Batas waktu pembayaran sudah lewat dan pesanan ditutup. Silakan pesan ulang.',
    tone: 'off',
    icon: 'timer-off',
  },
};

const TICKET_LABEL = { aktif: 'Aktif', terpakai: 'Sudah digunakan', dibatalkan: 'Dibatalkan' } as const;
const TICKET_TONE = { aktif: 'ok', terpakai: 'off', dibatalkan: 'bad' } as const;

/** Kartu satu pesanan hasil cek tamu. Semua status berasal dari backend; tidak ada yang dihitung lokal. */
export default function HasilCek({ data }: { data: CekPembelianResult }) {
  const stage = stageOf(data);
  const info = STAGE[stage];
  const event = data.event;

  const rows: [string, string][] = [
    ['Kode booking', data.kode_tiket ?? '-'],
    ['Nama pemesan', data.nama_pembeli ?? '-'],
    ['Tipe tiket', data.kategori?.nama_kelas ?? '-'],
    ['Jumlah', `${data.jumlah} tiket`],
    ['Dipesan', data.dibuat_pada ? `${formatTanggal(data.dibuat_pada)}, ${formatJam(data.dibuat_pada)}` : '-'],
  ];

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <StatusBadge tone={info.tone} label={info.title} />
        <Text style={styles.type}>{data.order_type === 'offline' ? 'Beli di loket' : 'Beli online'}</Text>
      </View>

      <View style={styles.body}>
        <DText numberOfLines={3} style={styles.event}>{event?.nama_event ?? 'Data acara tidak tersedia'}</DText>
        {event ? (
          <View style={{ gap: 6, marginTop: 8 }}>
            <View style={styles.meta}><MaterialIcons name="event" size={15} color={Brand.authPaperMuted} /><Text style={styles.metaText}>{formatTanggal(event.tanggal)}, {formatJam(event.tanggal)}</Text></View>
            <View style={styles.meta}><MaterialIcons name="place" size={15} color={Brand.authPaperMuted} /><Text style={[styles.metaText, { flex: 1 }]}>{event.lokasi}</Text></View>
          </View>
        ) : null}

        <View style={styles.note}>
          <MaterialIcons name={info.icon} size={20} color={Brand.authPaperInk} />
          <Text style={styles.noteText}>{info.desc}</Text>
        </View>
      </View>

      <Perforation hole={Brand.authBg} />

      <View style={styles.body}>
        {rows.map(([label, value], index) => (
          <View key={label} style={[styles.row, index > 0 && { borderTopWidth: 1, borderTopColor: Brand.authPaperLine }]}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text selectable style={styles.rowValue}>{value}</Text>
          </View>
        ))}
        <View style={styles.total}>
          <Text style={styles.rowLabel}>Total harga</Text>
          <DText style={styles.totalValue}>{formatRupiah(data.total_harga)}</DText>
        </View>
      </View>

      {stage === 'lunas' ? (
        <View style={styles.qrWrap}>
          <Text style={styles.qrHead}>Tunjukkan QR ini saat masuk venue</Text>
          {data.tiket.length === 0 ? (
            <Text style={styles.noteText}>Tiketmu sedang disiapkan. Cek lagi beberapa saat lagi dengan kode OTP baru.</Text>
          ) : (
            data.tiket.map((ticket) => (
              <View key={ticket.nomor_urut} style={styles.qrItem}>
                <View style={styles.qrTop}>
                  <Text style={styles.qrTitle}>Tiket {ticket.nomor_urut} dari {data.jumlah}</Text>
                  <StatusBadge tone={TICKET_TONE[ticket.status]} label={TICKET_LABEL[ticket.status]} />
                </View>
                {ticket.status === 'aktif' && ticket.qr_code ? (
                  <View style={styles.qrImgWrap}>
                    <Image
                      source={{ uri: ticket.qr_code }}
                      accessibilityLabel={`QR tiket ${ticket.nomor_urut} dari ${data.jumlah}, kode booking ${data.kode_tiket ?? ''}`}
                      contentFit="contain"
                      style={{ width: '100%', height: '100%' }}
                    />
                  </View>
                ) : (
                  <Text style={styles.noteText}>
                    {ticket.status === 'terpakai'
                      ? `Tiket ini sudah dipakai${ticket.digunakan_pada ? ` pada ${formatTanggal(ticket.digunakan_pada)}, ${formatJam(ticket.digunakan_pada)}` : ''}.`
                      : 'Tiket ini sudah dibatalkan dan tidak dapat digunakan.'}
                  </Text>
                )}
              </View>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, backgroundColor: Brand.authPaper, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', padding: 18, paddingBottom: 0 },
  type: { color: Brand.authPaperMuted, fontSize: 12, fontWeight: '700' },
  body: { padding: 18 },
  event: { fontSize: 32, lineHeight: 31, color: Brand.authPaperInk },
  meta: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  metaText: { color: Brand.authPaperMuted, fontSize: 13.5, lineHeight: 19 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 16, padding: 12, borderRadius: 12, backgroundColor: 'rgba(29,42,39,0.06)' },
  noteText: { flex: 1, color: Brand.authPaperInk, fontSize: 13.5, lineHeight: 20 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 14, paddingVertical: 10 },
  rowLabel: { color: Brand.authPaperMuted, fontSize: 13.5 },
  rowValue: { flex: 1, textAlign: 'right', color: Brand.authPaperInk, fontSize: 14, fontWeight: '600' },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 12, marginTop: 4, borderTopWidth: 1, borderTopColor: Brand.authPaperLine },
  totalValue: { fontSize: 28, lineHeight: 28, color: Brand.authPaperInk },
  qrWrap: { padding: 18, paddingTop: 0, gap: 14 },
  qrHead: { color: Brand.authPaperInk, fontSize: 14, fontWeight: '800' },
  qrItem: { gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: Brand.authPaperLine },
  qrTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
  qrTitle: { color: Brand.authPaperInk, fontSize: 14, fontWeight: '700' },
  qrImgWrap: { alignSelf: 'center', width: 220, height: 220, padding: 10, borderRadius: 12, backgroundColor: '#FFFFFF' },
});
