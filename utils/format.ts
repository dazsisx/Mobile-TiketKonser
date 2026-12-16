import type { EventItem, TicketCategory } from '@/utils/api';

/**
 * Helper tampilan yang mengikuti utils/kategori.ts di website FE
 * (potongTanggal, formatHariTanggal, formatJamWib, rentangHarga).
 * Dihitung manual dengan offset WIB (UTC+7) supaya tidak bergantung pada Intl di perangkat.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN_3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PENDEK = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];

function wib(iso: string) {
  const date = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  return {
    day: date.getUTCDate(),
    month: date.getUTCMonth(),
    year: date.getUTCFullYear(),
    weekday: date.getUTCDay(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** { hari: "12", bulan: "DES" } */
export function potongTanggal(iso: string) {
  const d = wib(iso);
  return { hari: pad(d.day), bulan: BULAN_PENDEK[d.month] };
}

/** "Sabtu, 12 Desember 2026" */
export function formatHariTanggal(iso: string) {
  const d = wib(iso);
  return `${HARI[d.weekday]}, ${d.day} ${BULAN[d.month]} ${d.year}`;
}

/** "Sab, 12 Des 2026" (ringkas, untuk kartu daftar) */
export function formatTanggalSingkat(iso: string) {
  const d = wib(iso);
  return `${HARI_PENDEK[d.weekday]}, ${d.day} ${BULAN_3[d.month]} ${d.year}`;
}

/** "19.00 WIB"; kosong bila jam tepat 00.00 (jam belum diketahui). */
export function formatJamWib(iso: string) {
  const d = wib(iso);
  if (d.hour === 0 && d.minute === 0) return '';
  return `${pad(d.hour)}.${pad(d.minute)} WIB`;
}

export function rentangHarga(event: Pick<EventItem, 'kategori_tiket'>) {
  const harga = (event.kategori_tiket ?? []).map((k) => parseFloat(k.harga)).filter((n) => !Number.isNaN(n));
  if (!harga.length) return null;
  return { min: Math.min(...harga), max: Math.max(...harga) };
}

export const sisaOf = (tier: TicketCategory) => Math.max(0, tier.sisa_kuota ?? tier.kuota - tier.terjual);

export function totalTerjual(event: EventItem) {
  return (event.kategori_tiket ?? []).reduce((sum, k) => sum + (Number.isFinite(k.terjual) ? k.terjual : 0), 0);
}

/** Event bisa dibeli: penjualan dibuka, belum lewat, ada sisa kuota. */
export function ketersediaan(event: EventItem): { bisaBeli: boolean; label: string } {
  if (event.status === 'selesai' || new Date(event.tanggal).getTime() < Date.now()) return { bisaBeli: false, label: 'Acara selesai' };
  if (event.status === 'draft') return { bisaBeli: false, label: 'Belum dibuka' };
  if (event.status === 'ditutup') return { bisaBeli: false, label: 'Penjualan ditutup' };
  const tiers = event.kategori_tiket ?? [];
  if (!tiers.length) return { bisaBeli: false, label: 'Tiket belum tersedia' };
  if (tiers.reduce((sum, t) => sum + sisaOf(t), 0) === 0) return { bisaBeli: false, label: 'Tiket habis' };
  return { bisaBeli: true, label: 'Tiket tersedia' };
}

/**
 * Status tampilan pesanan, diturunkan dari data BE seperti utils/pesanan.ts di FE: status_bayar
 * (pending | lunas | ditolak | kadaluarsa), ada-tidaknya bukti bayar, dan dibatalkan_pada.
 * Pesanan lunas yang dibatalkan admin memakai status_bayar 'ditolak' + dibatalkan_pada terisi (BE services/refundService.js);
 * di Mobile ditampilkan sebagai kunci tersendiri "dibatalkan" agar tidak dikira pembayaran bermasalah.
 * Mobile tidak pernah menentukan sendiri bahwa pesanan lunas/kedaluwarsa, termasuk saat hitung mundur habis.
 */
export type StatusKey = 'menunggu-pembayaran' | 'menunggu-verifikasi' | 'berhasil' | 'ditolak' | 'dibatalkan' | 'kedaluwarsa';
export const STATUS_LABEL: Record<StatusKey, string> = {
  'menunggu-pembayaran': 'Menunggu Pembayaran',
  'menunggu-verifikasi': 'Menunggu Verifikasi',
  berhasil: 'Berhasil',
  ditolak: 'Ditolak',
  dibatalkan: 'Dibatalkan',
  kedaluwarsa: 'Kedaluwarsa',
};
export const STATUS_TONE: Record<StatusKey, 'wait' | 'ok' | 'bad' | 'off'> = {
  'menunggu-pembayaran': 'wait',
  'menunggu-verifikasi': 'wait',
  berhasil: 'ok',
  ditolak: 'bad',
  dibatalkan: 'bad',
  kedaluwarsa: 'off',
};

type StatusInput = {
  status_bayar: string;
  bukti_bayar: string | null;
  batas_bayar?: string | null;
  dibatalkan_pada?: string | null;
};

export function statusOf(order: StatusInput): StatusKey {
  if (order.status_bayar === 'lunas') return 'berhasil';
  if (order.status_bayar === 'ditolak') return order.dibatalkan_pada ? 'dibatalkan' : 'ditolak';
  if (order.status_bayar === 'kadaluarsa') return 'kedaluwarsa';
  return order.bukti_bayar ? 'menunggu-verifikasi' : 'menunggu-pembayaran';
}

/** Sisa waktu bayar (ms; <= 0 = batas terlewati). null bila pesanan tidak punya batas bayar aktif. */
export function sisaWaktuBayar(order: StatusInput, now: number) {
  if (order.status_bayar !== 'pending' || order.bukti_bayar || !order.batas_bayar) return null;
  const batas = new Date(order.batas_bayar).getTime();
  return Number.isNaN(batas) ? null : batas - now;
}

/** "24:59", atau "1:05:09" bila lebih dari satu jam. */
export function formatSisaWaktu(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Keterangan pengembalian dana untuk pesanan batal, dari refund_status (arti nilai: BE services/refundService.js).
 * Tidak ada janji waktu karena BE tidak menyebutkannya.
 */
export function refundInfo(order: { dibatalkan_pada?: string | null; refund_status?: string | null }): {
  label: string;
  text: string;
  tone: 'ok' | 'wait';
} | null {
  if (!order.dibatalkan_pada) return null;
  switch (order.refund_status) {
    case 'berhasil':
      return { label: 'Dana dikembalikan', text: 'Dana pesanan ini sudah dikembalikan ke pembeli. Tiketnya tidak berlaku lagi.', tone: 'ok' };
    case 'tunai':
      return { label: 'Dikembalikan tunai', text: 'Dana pesanan ini sudah dikembalikan secara tunai di loket. Tiketnya tidak berlaku lagi.', tone: 'ok' };
    case 'menunggu':
      return { label: 'Refund diproses', text: 'Pengembalian dana sedang diproses ke metode pembayaran asal. Tiketnya tidak berlaku lagi.', tone: 'wait' };
    case 'manual':
      return { label: 'Refund manual', text: 'Dana dikembalikan secara manual oleh penyelenggara. Hubungi penyelenggara bila belum diterima. Tiketnya tidak berlaku lagi.', tone: 'wait' };
    default:
      return { label: 'Dibatalkan', text: 'Pesanan ini dibatalkan dan tiketnya tidak berlaku lagi. Hubungi penyelenggara untuk informasi pengembalian dana.', tone: 'wait' };
  }
}
