import type { EventItem, TicketCategory } from '@/utils/api';

/**
 * Helper tampilan yang mengikuti utils/kategori.ts di website FE
 * (potongTanggal, formatHariTanggal, formatJamWib, rentangHarga).
 * Dihitung manual dengan offset WIB (UTC+7) supaya tidak bergantung pada Intl di perangkat.
 */
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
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

/** Status tampilan pesanan, sama dengan utils/pesanan.ts di FE. */
export type StatusKey = 'menunggu-pembayaran' | 'menunggu-verifikasi' | 'berhasil' | 'ditolak' | 'kedaluwarsa';
export const STATUS_LABEL: Record<StatusKey, string> = {
  'menunggu-pembayaran': 'Menunggu Pembayaran',
  'menunggu-verifikasi': 'Menunggu Verifikasi',
  berhasil: 'Berhasil',
  ditolak: 'Ditolak',
  kedaluwarsa: 'Kedaluwarsa',
};
export const STATUS_TONE: Record<StatusKey, 'wait' | 'ok' | 'bad' | 'off'> = {
  'menunggu-pembayaran': 'wait',
  'menunggu-verifikasi': 'wait',
  berhasil: 'ok',
  ditolak: 'bad',
  kedaluwarsa: 'off',
};
export function statusOf(order: { status_bayar: string; bukti_bayar: string | null }): StatusKey {
  if (order.status_bayar === 'lunas') return 'berhasil';
  if (order.status_bayar === 'ditolak') return 'ditolak';
  if (order.status_bayar === 'kadaluarsa') return 'kedaluwarsa';
  return order.bukti_bayar ? 'menunggu-verifikasi' : 'menunggu-pembayaran';
}
