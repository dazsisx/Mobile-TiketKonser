import type { EventItem } from '@/utils/api';

/** Label kategori yang sama dengan KATEGORI di website FE (utils/kategori.ts). */
export const KATEGORI_LABEL = [
  'Konser',
  'Festival',
  'Musik Live',
  'Akustik',
  'Stand-up Comedy',
  'Fan Meeting',
  'Teater',
  'Olahraga',
  'Workshop',
  'Seminar',
  'Pameran',
  'Kuliner',
];

/** Hanya acara yang tampil publik (aktif atau ditutup), sama seperti website. */
export function tampilPublik(event: EventItem) {
  return event.status === 'aktif' || event.status === 'ditutup';
}

/** Label kategori event: kolom kategori_event bila ada, selain itu tebakan seperti kategoriOf() di FE. */
export function kategoriLabel(event: EventItem) {
  const explicit = KATEGORI_LABEL.find((label) => label.toLowerCase() === (event.kategori_event ?? '').trim().toLowerCase());
  if (explicit) return explicit;
  const text = `${event.nama_event} ${event.artis?.genre ?? ''}`.toLowerCase();
  if (/akustik|acoustic|unplugged/.test(text)) return 'Akustik';
  const kelas = (event.kategori_tiket ?? []).map((k) => k.nama_kelas.toLowerCase());
  if (/festival|fest\b|day pass|\d-day/.test(event.nama_event.toLowerCase()) || kelas.some((n) => /\b(day|daily) pass\b|\d-day pass/.test(n))) {
    return 'Festival';
  }
  return 'Konser';
}
