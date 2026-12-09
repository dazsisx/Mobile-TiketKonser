import type { EventItem } from '@/utils/api';
import { cocokKota, kotaOf } from '@/utils/kota';
import { rentangHarga, totalTerjual } from '@/utils/format';

/**
 * Filter + urutan halaman Jelajah. Sama seperti website (KategoriExplorer.tsx), penyaringan dilakukan di klien
 * dari daftar GET /event yang sudah dimuat, tanpa permintaan tambahan. Filter tanggal dan harga tidak ada di
 * website; keduanya dihitung dari field `tanggal` event dan `harga` kelas tiket.
 */

export type SortKey = 'terdekat' | 'termurah' | 'terlaris' | 'terbaru';
export const SORT_KEYS: SortKey[] = ['terdekat', 'terbaru', 'terlaris', 'termurah'];
export const SORT_LABEL: Record<SortKey, string> = {
  terdekat: 'Terdekat',
  terbaru: 'Terbaru',
  terlaris: 'Terpopuler',
  termurah: 'Harga terendah',
};

/** 'semua' | 'hari-ini' | 'pekan-ini' | '30-hari' | 'YYYY-MM' (bulan tertentu, menurut WIB). */
export type DateKey = string;
export type JelajahFilters = {
  genre: string;
  kota: string | null;
  tanggal: DateKey;
  hargaMin: number | null;
  hargaMax: number | null;
  sort: SortKey;
};

export const DEFAULT_FILTERS: JelajahFilters = {
  genre: 'Semua',
  kota: null,
  tanggal: 'semua',
  hargaMin: null,
  hargaMax: null,
  sort: 'terdekat',
};

const DAY = 24 * 3600 * 1000;
const WIB_OFFSET = 7 * 3600 * 1000;
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/** Awal hari (00.00 WIB) dari sebuah waktu, dalam ms UTC. */
function awalHariWib(ms: number) {
  return Math.floor((ms + WIB_OFFSET) / DAY) * DAY - WIB_OFFSET;
}

function monthKey(ms: number) {
  const d = new Date(ms + WIB_OFFSET);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const DATE_PRESETS: { key: DateKey; label: string }[] = [
  { key: 'semua', label: 'Semua tanggal' },
  { key: 'hari-ini', label: 'Hari ini' },
  { key: 'pekan-ini', label: '7 hari ke depan' },
  { key: '30-hari', label: '30 hari ke depan' },
];

/** Enam bulan ke depan (mulai bulan ini), untuk chip filter bulan. */
export function monthOptions(now = Date.now()): { key: DateKey; label: string }[] {
  const base = new Date(now + WIB_OFFSET);
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + i, 1));
    return {
      key: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
      label: `${BULAN[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
    };
  });
}

export function dateLabel(key: DateKey) {
  const preset = DATE_PRESETS.find((p) => p.key === key);
  if (preset) return preset.label;
  const [year, month] = key.split('-').map(Number);
  return BULAN[(month ?? 1) - 1] ? `${BULAN[month - 1]} ${year}` : key;
}

export function cocokTanggal(event: Pick<EventItem, 'tanggal'>, key: DateKey, now = Date.now()) {
  if (key === 'semua') return true;
  const t = new Date(event.tanggal).getTime();
  if (Number.isNaN(t)) return false;
  const start = awalHariWib(now);
  if (key === 'hari-ini') return t >= start && t < start + DAY;
  if (key === 'pekan-ini') return t >= start && t < start + 7 * DAY;
  if (key === '30-hari') return t >= start && t < start + 30 * DAY;
  return monthKey(t) === key;
}

/** Cocok bila ada kelas tiket yang harganya masuk rentang. Event tanpa kelas tiket tidak lolos filter harga. */
export function cocokHarga(event: Pick<EventItem, 'kategori_tiket'>, min: number | null, max: number | null) {
  if (min === null && max === null) return true;
  const harga = (event.kategori_tiket ?? []).map((k) => parseFloat(k.harga)).filter((n) => !Number.isNaN(n));
  return harga.some((h) => (min === null || h >= min) && (max === null || h <= max));
}

export function cocokKata(event: EventItem, q: string) {
  const kata = q.trim().toLocaleLowerCase('id-ID');
  if (!kata) return true;
  return [event.nama_event, event.lokasi, event.artis?.nama, event.artis?.genre, kotaOf(event)]
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase('id-ID')
    .includes(kata);
}

export function urutkan(rows: EventItem[], sort: SortKey) {
  const out = [...rows];
  const byDate = (a: EventItem, b: EventItem) => new Date(a.tanggal).getTime() - new Date(b.tanggal).getTime();
  if (sort === 'termurah') out.sort((a, b) => (rentangHarga(a)?.min ?? Infinity) - (rentangHarga(b)?.min ?? Infinity) || byDate(a, b));
  // sama dengan FE: tidak ada tanggal dibuat, id terbesar = terakhir ditambahkan
  else if (sort === 'terbaru') out.sort((a, b) => b.id - a.id);
  else if (sort === 'terlaris') out.sort((a, b) => totalTerjual(b) - totalTerjual(a) || byDate(a, b));
  else out.sort(byDate);
  return out;
}

export function terapkanFilter(events: EventItem[], f: JelajahFilters, q: string, now = Date.now()) {
  const rows = events.filter((event) => {
    const genre = event.artis?.genre?.trim() || 'Lainnya';
    return (
      (f.genre === 'Semua' || genre === f.genre) &&
      cocokKota(event, f.kota) &&
      cocokTanggal(event, f.tanggal, now) &&
      cocokHarga(event, f.hargaMin, f.hargaMax) &&
      cocokKata(event, q)
    );
  });
  return urutkan(rows, f.sort);
}

/** Jumlah filter di sheet yang aktif (kota, tanggal, harga; urutan dihitung bila bukan bawaan). */
export function jumlahFilterAktif(f: JelajahFilters) {
  return (
    (f.kota ? 1 : 0) +
    (f.tanggal !== 'semua' ? 1 : 0) +
    (f.hargaMin !== null || f.hargaMax !== null ? 1 : 0) +
    (f.sort !== 'terdekat' ? 1 : 0)
  );
}

export function adaFilterApapun(f: JelajahFilters, q: string) {
  return jumlahFilterAktif(f) > 0 || f.genre !== 'Semua' || q.trim() !== '';
}
