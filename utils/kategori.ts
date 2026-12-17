import type { EventItem, KategoriEventItem } from '@/utils/api';
import { temaKategori } from '@/utils/kategoriTema';

/**
 * Kategori acara untuk sisi user (navbar, footer, halaman /kategori/<slug>, detail acara).
 *
 * SUMBER DATA = tabel `kategori_event` lewat GET /api/event/kategori, SAMA dengan halaman admin
 * "Kategori". Tidak ada lagi daftar kategori yang ditulis di kode FE: admin menambah, mengubah, atau
 * menghapus kategori, sisi user mengikutinya (lihat contexts/KategoriContext.tsx).
 *
 * Yang masih ada di FE hanyalah tampilan: tema warna (utils/kategoriTema.ts) dan ikon
 * (utils/kategoriIcons.ts). Keduanya punya cadangan otomatis untuk kategori baru.
 */
export type KategoriSlug = string;

export type KategoriTheme = {
  /** warna halaman */
  bg: string;
  /** warna teks di atas bg */
  ink: string;
  /** teks sekunder di atas bg */
  muted: string;
  /** warna penegas: panel tirai pertama, penanda aktif, harga */
  accent: string;
  /** teks di atas accent */
  onAccent: string;
  /** warna garis tipis */
  line: string;
};

export type KategoriDef = {
  /** id baris di tabel kategori_event (0 untuk halaman "Semua") */
  id: number;
  slug: KategoriSlug;
  /** disimpan apa adanya di events.kategori_event */
  label: string;
  /** kalimat pendek di bawah judul besar */
  tagline: string;
  /** satu baris penjelasan isi kategori */
  blurb: string;
  /** nama ikon lucide (kebab-case) dari admin; dipetakan di utils/kategoriIcons.ts */
  ikon: string;
  kelompok: string;
  theme: KategoriTheme;
  /** warna penegas di atas kertas tiket (harus cukup gelap untuk teks putih-krem) */
  ticketAccent: string;
};

/** Baris dari API -> definisi tampilan lengkap dengan tema. */
export function keKategoriDef(item: KategoriEventItem): KategoriDef {
  const { theme, ticketAccent } = temaKategori(item.slug);
  return {
    id: item.id,
    slug: item.slug,
    label: item.label,
    tagline: item.tagline || item.label,
    blurb: item.deskripsi,
    ikon: item.ikon,
    kelompok: item.kelompok,
    theme,
    ticketAccent,
  };
}

/** Urutan mengikuti kolom `urutan` dari admin (API sudah mengurutkan; ini penjaga bila data datang acak). */
export function keDaftarKategori(items: KategoriEventItem[]): KategoriDef[] {
  return [...items]
    .sort((a, b) => a.urutan - b.urutan || a.id - b.id)
    .map(keKategoriDef);
}

/* ============================================================
   Halaman /kategori/semua: gabungan seluruh kategori
   ------------------------------------------------------------
   "semua" BUKAN kategori acara (tidak ada di tabel kategori_event), jadi tidak ikut daftar dari
   API; halamanKategori() menyisipkannya di depan hanya untuk tab di halaman kategori.
   ============================================================ */

export const SEMUA_SLUG = "semua" as const;
export type PageSlug = string;
export type PageDef = KategoriDef;

export const SEMUA: PageDef = {
  id: 0,
  slug: SEMUA_SLUG,
  label: "Semua",
  tagline: "Semua panggung, satu tempat.",
  blurb: "Seluruh acara dari semua kategori. Urutkan dari yang terdekat, termurah, atau terlaris.",
  ikon: "layout-grid",
  kelompok: "semua",
  theme: {
    bg: "#1F2937",
    ink: "#FFFBF5",
    muted: "rgba(255,251,245,0.72)",
    accent: "#F59E0B",
    onAccent: "#1F2937",
    line: "rgba(255,251,245,0.22)",
  },
  ticketAccent: "#0F766E",
};

/** Urutan tab di halaman kategori: Semua dulu, lalu tiap kategori dari admin. */
export function halamanKategori(daftar: KategoriDef[]): PageDef[] {
  return [SEMUA, ...daftar];
}

/** Definisi halaman untuk sebuah slug ("semua" atau kategori yang ada); null bila slug tidak dikenal. */
export function cariHalaman(daftar: KategoriDef[], slug: string): PageDef | null {
  return slug === SEMUA_SLUG ? SEMUA : (daftar.find((k) => k.slug === slug) ?? null);
}

/** Terima slug atau label ("Musik Live") dan kembalikan kategori yang cocok, atau null. */
export function cariKategori(daftar: KategoriDef[], value?: string | null): KategoriDef | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  return daftar.find((k) => k.slug === v || k.label.toLowerCase() === v) ?? null;
}

/**
 * Kategori sebuah event, sesuai kolom events.kategori_event (diisi admin), sama dengan website.
 * null = belum dikategorikan atau kategorinya sudah dihapus admin; acara itu hanya tampil di "Semua".
 */
export function kategoriOf(event: EventItem, daftar: KategoriDef[]): KategoriDef | null {
  return cariKategori(daftar, event.kategori_event);
}

/** Label kategori event untuk tampilan (langsung dari kolom kategori_event; tidak bergantung daftar). */
export function kategoriLabel(event: EventItem) {
  return event.kategori_event || 'Acara';
}

/** Hanya acara yang tampil publik (aktif atau ditutup), sama seperti website. */
export function tampilPublik(event: EventItem) {
  return event.status === 'aktif' || event.status === 'ditutup';
}
