import type { KategoriTheme } from '@/utils/kategori';

/**
 * Tema (warna halaman) tiap kategori.
 *
 * - 12 kategori awal punya desain tulisan tangan di TEMA_BAWAAN (dicari lewat slug).
 * - Kategori yang ditambahkan admin belakangan tidak ada di sana, jadi temanya DIBUAT OTOMATIS
 *   dari slug-nya (temaDariSlug): slug yang sama selalu menghasilkan warna yang sama,
 *   slug yang berbeda menghasilkan warna yang berbeda. Tidak perlu mengubah kode FE
 *   setiap kali admin menambah kategori.
 */
export type TemaKategori = { theme: KategoriTheme; ticketAccent: string };

export const TEMA_BAWAAN: Record<string, TemaKategori> = {
  "konser": {
    theme: {
      bg: "#0F3D38",
      ink: "#FFF4DC",
      muted: "rgba(255,244,220,0.72)",
      accent: "#F6B93B",
      onAccent: "#1B2A27",
      line: "rgba(255,244,220,0.22)",
    },
    ticketAccent: "#0F766E",
  },
  "festival": {
    theme: {
      bg: "#C42E16",
      ink: "#FFF1E0",
      muted: "rgba(255,241,224,0.8)",
      accent: "#FFD23F",
      onAccent: "#3A1208",
      line: "rgba(255,241,224,0.3)",
    },
    ticketAccent: "#C42E16",
  },
  "musik-live": {
    theme: {
      bg: "#111418",
      ink: "#F4F1EA",
      muted: "rgba(244,241,234,0.7)",
      accent: "#6EE7B7",
      onAccent: "#07211A",
      line: "rgba(244,241,234,0.2)",
    },
    ticketAccent: "#0B7A5A",
  },
  "akustik": {
    theme: {
      bg: "#E9DCC3",
      ink: "#2B1D12",
      muted: "rgba(43,29,18,0.72)",
      accent: "#B4501E",
      onAccent: "#FFF6E6",
      line: "rgba(43,29,18,0.24)",
    },
    ticketAccent: "#B4501E",
  },
  "stand-up-comedy": {
    theme: {
      bg: "#FFC83D",
      ink: "#241A05",
      muted: "rgba(36,26,5,0.72)",
      accent: "#241A05",
      onAccent: "#FFC83D",
      line: "rgba(36,26,5,0.24)",
    },
    ticketAccent: "#8A5A00",
  },
  "fan-meeting": {
    theme: {
      bg: "#F7B5CD",
      ink: "#3B0B22",
      muted: "rgba(59,11,34,0.72)",
      accent: "#C2185B",
      onAccent: "#FFF0F6",
      line: "rgba(59,11,34,0.24)",
    },
    ticketAccent: "#C2185B",
  },
  "teater": {
    theme: {
      bg: "#3B1260",
      ink: "#F7EBFF",
      muted: "rgba(247,235,255,0.72)",
      accent: "#F2C94C",
      onAccent: "#2A0B45",
      line: "rgba(247,235,255,0.24)",
    },
    ticketAccent: "#5B21B6",
  },
  "olahraga": {
    theme: {
      bg: "#0B4F9C",
      ink: "#F2F8FF",
      muted: "rgba(242,248,255,0.72)",
      accent: "#C6F135",
      onAccent: "#0A2A52",
      line: "rgba(242,248,255,0.24)",
    },
    ticketAccent: "#0B4F9C",
  },
  "workshop": {
    theme: {
      bg: "#CFE3C0",
      ink: "#16301A",
      muted: "rgba(22,48,26,0.72)",
      accent: "#2F7A3A",
      onAccent: "#F2FBEA",
      line: "rgba(22,48,26,0.24)",
    },
    ticketAccent: "#2F7A3A",
  },
  "seminar": {
    theme: {
      bg: "#2B2D42",
      ink: "#EDF2F4",
      muted: "rgba(237,242,244,0.72)",
      accent: "#FF9F1C",
      onAccent: "#2B2D42",
      line: "rgba(237,242,244,0.24)",
    },
    ticketAccent: "#C2570C",
  },
  "pameran": {
    theme: {
      bg: "#EDEAE4",
      ink: "#161616",
      muted: "rgba(22,22,22,0.72)",
      accent: "#E63946",
      onAccent: "#FFF5F5",
      line: "rgba(22,22,22,0.24)",
    },
    ticketAccent: "#C62828",
  },
  "kuliner": {
    theme: {
      bg: "#F4A259",
      ink: "#2D1606",
      muted: "rgba(45,22,6,0.72)",
      accent: "#8B1E1E",
      onAccent: "#FFF3E0",
      line: "rgba(45,22,6,0.24)",
    },
    ticketAccent: "#8B1E1E",
  },
};

/** Hash FNV-1a 32-bit; stabil antar-render dan antar-server/klien. */
function hash(teks: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < teks.length; i++) {
    h ^= teks.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // pengacak akhir: bit rendah FNV lemah, tanpa ini slug mirip mudah mendapat hue yang sama
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

function hslKeRgb(h: number, s: number, l: number): [number, number, number] {
  const sat = s / 100;
  const lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => lig - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const hex = ([r, g, b]: [number, number, number]) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}`;

function luminansi([r, g, b]: [number, number, number]): number {
  const [x, y, z] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * x + 0.7152 * y + 0.0722 * z;
}

function kontras(a: [number, number, number], b: [number, number, number]): number {
  const [terang, gelap] = [luminansi(a), luminansi(b)].sort((m, n) => n - m);
  return (terang + 0.05) / (gelap + 0.05);
}

/** Geser lightness langkah demi langkah sampai warna cukup kontras terhadap `lawan` (maks. 40 langkah). */
function sesuaikan(hue: number, sat: number, mulai: number, arah: 1 | -1, lawan: [number, number, number], minimal: number) {
  let l = mulai;
  for (let i = 0; i < 40 && kontras(hslKeRgb(hue, sat, l), lawan) < minimal; i++) l += arah * 1.5;
  return hslKeRgb(hue, sat, Math.max(4, Math.min(96, l)));
}

/**
 * Tema otomatis. Setengah kategori dapat halaman gelap, setengahnya terang (ditentukan hash),
 * dengan warna penegas yang bergeser dari warna halaman. Lightness warna penegas dan warna kertas
 * tiket disesuaikan lewat hitungan kontras WCAG, jadi teks selalu terbaca apa pun hue-nya
 * (kuning-hijau yang "terang" ditangani sama seperti biru yang "gelap").
 */
export function temaDariSlug(slug: string): TemaKategori {
  const h = hash(slug);
  const hue = h % 360;
  const hueAksen = (hue + 140 + ((h >>> 9) % 80)) % 360;
  const gelap = ((h >>> 5) & 1) === 0;

  const bg = gelap ? hslKeRgb(hue, 52, 17) : hslKeRgb(hue, 50, 82);
  const ink = gelap ? hslKeRgb(hue, 70, 95) : hslKeRgb(hue, 55, 9);
  // penegas harus terbaca di atas warna halaman (>= 3.5), mis. untuk harga dan penanda aktif
  const accent = gelap ? sesuaikan(hueAksen, 88, 62, 1, bg, 3.5) : sesuaikan(hue, 72, 33, -1, bg, 4.5);
  // teks di atas penegas: pilih yang paling kontras antara hampir-hitam dan hampir-putih
  const gelapTeks = hslKeRgb(hue, 60, 9);
  const terangTeks = hslKeRgb(hue, 80, 96);
  const onAccent = kontras(accent, gelapTeks) >= kontras(accent, terangTeks) ? gelapTeks : terangTeks;
  // kertas tiket berteks krem (#FFF8EA) -> warna dasar tiket harus gelap
  const ticket = sesuaikan(hue, 68, 36, -1, [255, 248, 234], 5);

  const [ir, ig, ib] = ink;
  return {
    theme: {
      bg: hex(bg),
      ink: hex(ink),
      muted: `rgba(${ir},${ig},${ib},0.72)`,
      accent: hex(accent),
      onAccent: hex(onAccent),
      line: `rgba(${ir},${ig},${ib},0.24)`,
    },
    ticketAccent: hex(ticket),
  };
}

export function temaKategori(slug: string): TemaKategori {
  return TEMA_BAWAAN[slug] ?? temaDariSlug(slug);
}
