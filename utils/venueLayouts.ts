/**
 * Denah venue. Tiap event memilih satu preset lewat `venue_layout` (dari BE).
 * Kalau kosong (atau "auto"), denah dibangun otomatis dari kategori tiket
 * yang ada (lihat buildAutoLayout), jadi berapa pun jumlah kategorinya
 * semuanya punya zona di denah.
 *
 * Semua koordinat dalam ruang viewBox `width x height` milik layout masing-masing.
 * Untuk menambah venue baru: salin satu preset, ubah path zona, lalu daftarkan
 * di LAYOUTS. Field `group` harus salah satu key di GROUPS (VenueMap.tsx):
 * lounge | pit | balkon | sayap | festival.
 *
 * Tiap zona = satu slot yang bisa diisi satu kategori tiket. `group` hanya
 * menentukan warna & kata kunci. Dua zona dengan group sama (mis. sayap kiri
 * & kanan) bisa diisi dua kategori berbeda; kalau kategorinya kurang, zona
 * kembar menampilkan kategori yang sama. Makin banyak zona di layout, makin
 * banyak kategori yang punya posisi di denah.
 */

export type LabelDef = {
  type: "line2" | "stack";
  x: number;
  y: number;
  rot?: number;
  ns: number; // ukuran nama
  py: number; // posisi y baris harga
  ps: number; // ukuran harga
  sy?: number; // posisi y baris sisa (stack)
  ss?: number; // ukuran sisa (stack)
  /** Lebar tersedia (unit viewBox). Kalau ada, ukuran nama dikecilkan agar muat. */
  maxW?: number;
};

export type ZoneDef = {
  id: string;
  group: string;
  d: string;
  badge: [number, number];
  label: LabelDef;
  /** Label tambahan untuk zona yang terdiri dari dua bentuk (mis. sayap kiri + kanan). */
  moreLabels?: LabelDef[];
  /** Hanya untuk denah otomatis: zona ini milik kategori dengan id ini. */
  tierId?: number;
  /** Hanya untuk denah otomatis: warna & pola zona (preset memakai GROUPS). */
  style?: { fill: string; text: string; pattern: "dots" | "rows" };
};

export type RectDef = {
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
  fill?: string;
  opacity?: number;
  label?: { text: string; size: number; spacing?: number; dy: number };
};

export type VenueLayout = {
  key: string;
  name: string;
  width: number;
  height: number;
  stage: {
    d: string;
    label: { x: number; y: number; size: number; spacing: number };
    blocks?: RectDef[];
  };
  /** Digambar DI ATAS zona (runway, FOH, dll). */
  blocks?: RectDef[];
  gates: { x: number; y: number; text: string }[];
  zones: ZoneDef[];
  /** Urutan zona yang diisi kategori yang namanya tidak cocok kata kunci. */
  fallbackOrder: string[];
};

/* ------------------------------------------------------------------ */
/* 1. ARENA — panggung dengan runway, pit depan, tribun sayap & balkon */
/* ------------------------------------------------------------------ */
const arena: VenueLayout = {
  key: "arena",
  name: "Arena",
  width: 900,
  height: 650,
  stage: {
    d: "M300,22 L600,22 L648,94 L252,94 Z",
    label: { x: 450, y: 60, size: 24, spacing: 7 },
    blocks: [
      { x: 214, y: 28, w: 18, h: 62, rx: 2, opacity: 0.9 },
      { x: 668, y: 28, w: 18, h: 62, rx: 2, opacity: 0.9 },
      { x: 330, y: 76, w: 240, h: 3, fill: "#F9FAFB", opacity: 0.5 },
    ],
  },
  blocks: [
    { x: 438, y: 94, w: 24, h: 104 },
    { x: 408, y: 198, w: 84, h: 22, rx: 3 },
    { x: 410, y: 394, w: 80, h: 28, rx: 3, label: { text: "FOH", size: 15, spacing: 1.5, dy: 19 } },
  ],
  gates: [
    { x: 118, y: 444, text: "GATE A" },
    { x: 694, y: 444, text: "GATE B" },
    { x: 406, y: 498, text: "GATE C" },
  ],
  zones: [
    { id: "pit", group: "pit", d: "M300,104 L600,104 L640,270 L260,270 Z", badge: [582, 142],
      label: { type: "line2", x: 450, y: 248, ns: 20, py: 17, ps: 12 } },
    { id: "festival", group: "festival", d: "M258,278 L642,278 L678,430 L222,430 Z", badge: [622, 312],
      label: { type: "stack", x: 450, y: 338, ns: 36, py: 28, ps: 18, sy: 50, ss: 14 } },
    { id: "sayap-kiri", group: "sayap", d: "M286,120 L212,430 L102,430 L176,120 Z", badge: [221, 165],
      label: { type: "stack", x: 194, y: 290, rot: -76.6, ns: 24, py: 22, ps: 14, sy: 41, ss: 13 } },
    { id: "sayap-kanan", group: "sayap", d: "M614,120 L688,430 L798,430 L724,120 Z", badge: [679, 165],
      label: { type: "stack", x: 706, y: 290, rot: 76.6, ns: 24, py: 22, ps: 14, sy: 41, ss: 13 } },
    { id: "lounge", group: "lounge", d: "M222,438 L678,438 L689,484 L211,484 Z", badge: [650, 461],
      label: { type: "line2", x: 450, y: 457, ns: 18, py: 16, ps: 12 } },
    { id: "balkon-kiri", group: "balkon", d: "M130,514 Q290,535 447,535 L447,623 Q279,623 108,598 Z", badge: [418, 556],
      label: { type: "stack", x: 280, y: 570, ns: 20, py: 20, ps: 14, sy: 36, ss: 12 } },
    { id: "balkon-kanan", group: "balkon", d: "M453,535 Q610,535 770,514 L792,598 Q621,623 453,623 Z", badge: [482, 556],
      label: { type: "stack", x: 620, y: 570, ns: 20, py: 20, ps: 14, sy: 36, ss: 12 } },
  ],
  fallbackOrder: ["festival", "pit", "sayap", "balkon", "lounge"],
};

/* ------------------------------------------------------------------ */
/* 2. STADION — lapangan luas, tribun mengelilingi                      */
/* ------------------------------------------------------------------ */
const stadium: VenueLayout = {
  key: "stadium",
  name: "Stadion",
  width: 900,
  height: 650,
  stage: {
    d: "M320,20 L580,20 L612,84 L288,84 Z",
    label: { x: 450, y: 58, size: 22, spacing: 6 },
    blocks: [
      { x: 232, y: 26, w: 16, h: 56, rx: 2, opacity: 0.9 },
      { x: 652, y: 26, w: 16, h: 56, rx: 2, opacity: 0.9 },
    ],
  },
  blocks: [
    { x: 410, y: 390, w: 80, h: 26, rx: 3, label: { text: "FOH", size: 14, spacing: 1.5, dy: 18 } },
  ],
  gates: [
    { x: 60, y: 452, text: "GATE A" },
    { x: 752, y: 452, text: "GATE B" },
    { x: 406, y: 610, text: "GATE C" },
  ],
  zones: [
    { id: "pit", group: "pit", d: "M290,94 L610,94 L630,186 L270,186 Z", badge: [598, 118],
      label: { type: "line2", x: 450, y: 138, ns: 20, py: 17, ps: 12 } },
    { id: "festival", group: "festival", d: "M198,194 L702,194 L702,420 L198,420 Z", badge: [676, 222],
      label: { type: "stack", x: 450, y: 292, ns: 40, py: 30, ps: 18, sy: 52, ss: 14 } },
    { id: "tribun-kiri", group: "sayap", d: "M52,100 L186,100 L186,420 L52,420 Z", badge: [168, 124],
      label: { type: "stack", x: 112, y: 260, rot: -90, ns: 24, py: 22, ps: 14, sy: 39, ss: 13 } },
    { id: "tribun-kanan", group: "sayap", d: "M714,100 L848,100 L848,420 L714,420 Z", badge: [732, 124],
      label: { type: "stack", x: 788, y: 260, rot: 90, ns: 24, py: 22, ps: 14, sy: 39, ss: 13 } },
    { id: "lounge", group: "lounge", d: "M198,430 L702,430 L702,490 L198,490 Z", badge: [682, 452],
      label: { type: "line2", x: 450, y: 455, ns: 18, py: 16, ps: 12 } },
    { id: "balkon-kiri", group: "balkon", d: "M52,500 L446,500 L446,598 L52,598 Z", badge: [420, 524],
      label: { type: "stack", x: 249, y: 546, ns: 22, py: 22, ps: 14, sy: 39, ss: 13 } },
    { id: "balkon-kanan", group: "balkon", d: "M454,500 L848,500 L848,598 L454,598 Z", badge: [820, 524],
      label: { type: "stack", x: 651, y: 546, ns: 22, py: 22, ps: 14, sy: 39, ss: 13 } },
  ],
  fallbackOrder: ["festival", "pit", "sayap", "balkon", "lounge"],
};

/* ------------------------------------------------------------------ */
/* 3. TEATER / GEDUNG PERTUNJUKAN — baris melengkung, box samping, balkon */
/* ------------------------------------------------------------------ */
const theater: VenueLayout = {
  key: "theater",
  name: "Teater",
  width: 900,
  height: 520,
  stage: {
    d: "M240,24 L660,24 L690,92 L210,92 Z",
    label: { x: 450, y: 66, size: 24, spacing: 7 },
  },
  gates: [
    { x: 106, y: 470, text: "PINTU A" },
    { x: 706, y: 470, text: "PINTU B" },
  ],
  zones: [
    { id: "orkestra", group: "pit", d: "M250,108 Q450,134 650,108 L672,190 Q450,218 228,190 Z", badge: [628, 128],
      label: { type: "line2", x: 450, y: 158, ns: 20, py: 18, ps: 12 } },
    { id: "tengah", group: "festival", d: "M224,200 Q450,228 676,200 L702,300 Q450,332 198,300 Z", badge: [672, 230],
      label: { type: "stack", x: 450, y: 250, ns: 28, py: 24, ps: 15, sy: 42, ss: 13 } },
    { id: "box-kiri", group: "sayap", d: "M120,110 L220,110 L190,300 L90,300 Z", badge: [196, 140],
      label: { type: "stack", x: 140, y: 205, rot: -81, ns: 22, py: 20, ps: 13, sy: 37, ss: 12 } },
    { id: "box-kanan", group: "sayap", d: "M780,110 L680,110 L710,300 L810,300 Z", badge: [704, 140],
      label: { type: "stack", x: 752, y: 205, rot: 81, ns: 22, py: 20, ps: 13, sy: 37, ss: 12 } },
    { id: "balkon-kiri", group: "balkon", d: "M110,330 Q280,351 447,351 L447,470 Q265,470 80,440 Z", badge: [420, 376],
      label: { type: "stack", x: 270, y: 398, ns: 22, py: 22, ps: 14, sy: 39, ss: 13 } },
    { id: "balkon-kanan", group: "balkon", d: "M453,351 Q620,351 790,330 L820,440 Q635,470 453,470 Z", badge: [480, 376],
      label: { type: "stack", x: 630, y: 398, ns: 22, py: 22, ps: 14, sy: 39, ss: 13 } },
  ],
  fallbackOrder: ["festival", "pit", "sayap", "balkon"],
};

/* ------------------------------------------------------------------ */
/* 4. CLUB / LIVE HOUSE — lantai standing, panggung kecil, bar VIP       */
/* ------------------------------------------------------------------ */
const club: VenueLayout = {
  key: "club",
  name: "Club / Live House",
  width: 900,
  height: 500,
  stage: {
    d: "M300,24 L600,24 L630,88 L270,88 Z",
    label: { x: 450, y: 62, size: 22, spacing: 6 },
  },
  blocks: [
    { x: 412, y: 340, w: 76, h: 24, rx: 3, label: { text: "FOH", size: 13, spacing: 1.5, dy: 16 } },
  ],
  gates: [
    { x: 86, y: 398, text: "PINTU A" },
    { x: 726, y: 398, text: "PINTU B" },
    { x: 406, y: 462, text: "PINTU C" },
  ],
  zones: [
    { id: "pit", group: "pit", d: "M290,98 L610,98 L632,176 L268,176 Z", badge: [594, 124],
      label: { type: "line2", x: 450, y: 136, ns: 18, py: 16, ps: 11 } },
    { id: "festival", group: "festival", d: "M262,184 L638,184 L668,380 L232,380 Z", badge: [624, 218],
      label: { type: "stack", x: 450, y: 268, ns: 34, py: 28, ps: 18, sy: 48, ss: 14 } },
    { id: "sayap-kiri", group: "sayap", d: "M126,104 L254,104 L222,380 L94,380 Z", badge: [232, 128],
      label: { type: "stack", x: 166, y: 242, rot: -83, ns: 22, py: 20, ps: 13, sy: 37, ss: 12 } },
    { id: "sayap-kanan", group: "sayap", d: "M774,104 L646,104 L678,380 L806,380 Z", badge: [668, 128],
      label: { type: "stack", x: 734, y: 242, rot: 83, ns: 22, py: 20, ps: 13, sy: 37, ss: 12 } },
    { id: "lounge-kiri", group: "lounge", d: "M232,392 L446,392 L446,452 L210,452 Z", badge: [424, 412],
      label: { type: "line2", x: 332, y: 418, ns: 15, py: 15, ps: 10 } },
    { id: "lounge-kanan", group: "lounge", d: "M454,392 L668,392 L690,452 L454,452 Z", badge: [476, 412],
      label: { type: "line2", x: 568, y: 418, ns: 15, py: 15, ps: 10 } },
  ],
  fallbackOrder: ["festival", "pit", "sayap", "lounge"],
};

/* ------------------------------------------------------------------ */
/* 5. OTOMATIS — bentuk denah dibangun dari daftar kategori tiket        */
/* ------------------------------------------------------------------ */
export const AUTO_KEY = "auto";

/** Placeholder; zona aslinya dibuat oleh buildAutoLayout(tiers). */
const auto: VenueLayout = {
  key: AUTO_KEY,
  name: "Otomatis (mengikuti kategori)",
  width: 900,
  height: 0,
  stage: { d: "", label: { x: 0, y: 0, size: 0, spacing: 0 } },
  gates: [],
  zones: [],
  fallbackOrder: [],
};

const AUTO_STYLES: { fill: string; text: string; pattern: "dots" | "rows" }[] = [
  { fill: "#E0475B", text: "#FFFFFF", pattern: "dots" },
  { fill: "#8B5CF6", text: "#FFFFFF", pattern: "rows" },
  { fill: "#0F766E", text: "#FFFFFF", pattern: "dots" },
  { fill: "#F59E0B", text: "#3B2A00", pattern: "rows" },
  { fill: "#4F6FB5", text: "#FFFFFF", pattern: "rows" },
  { fill: "#DB2777", text: "#FFFFFF", pattern: "dots" },
  { fill: "#0891B2", text: "#FFFFFF", pattern: "rows" },
  { fill: "#65A30D", text: "#1A2E05", pattern: "dots" },
  { fill: "#EA580C", text: "#FFFFFF", pattern: "rows" },
  { fill: "#7C3AED", text: "#FFFFFF", pattern: "dots" },
  { fill: "#475569", text: "#FFFFFF", pattern: "rows" },
  { fill: "#B45309", text: "#FFFFFF", pattern: "dots" },
];

type AutoTier = { id: number; harga: number | string; nama_kelas?: string; area?: string | null };

/** Peran kategori di denah otomatis. */
export type Role = "front" | "floor" | "side" | "back";

const ROLE_WORDS: [Role, string[]][] = [
  ["side", ["sayap", "wing", "tribune", "tribun", "cat 1", "cat1"]],
  ["back", ["balkon", "balcony", "upper", "cat 2", "cat2", "cat 3", "cat3"]],
  ["front", ["pit", "vip", "diamond", "front", "platinum", "lounge"]],
];
// Kolom `area` dari admin (kalau diisi) menang atas tebakan dari nama kelas.
const AREA_ROLE: Record<string, Role> = { pit: "front", lounge: "front", festival: "floor", sayap: "side", balkon: "back" };
const ROLE_RANK: Record<Role, number> = { front: 0, floor: 1, side: 1, back: 2 };

export function roleOf(t: AutoTier): Role {
  if (t.area && AREA_ROLE[t.area]) return AREA_ROLE[t.area];
  const n = (t.nama_kelas ?? "").toLowerCase();
  for (const [role, words] of ROLE_WORDS) if (words.some((w) => n.includes(w))) return role;
  return "floor";
}

const byFrontToBack = (a: AutoTier, b: AutoTier) =>
  ROLE_RANK[roleOf(a)] - ROLE_RANK[roleOf(b)] || Number(b.harga) - Number(a.harga) || a.id - b.id;
const byPrice = (a: AutoTier, b: AutoTier) => Number(b.harga) - Number(a.harga) || a.id - b.id;

const CX = 450;
const TOP = 112;
const GAP = 6;

function frame(bottom: number, zones: ZoneDef[]): VenueLayout {
  return {
    key: AUTO_KEY,
    name: auto.name,
    width: 900,
    height: bottom + 70,
    stage: {
      d: "M300,22 L600,22 L648,94 L252,94 Z",
      label: { x: 450, y: 60, size: 24, spacing: 7 },
      blocks: [
        { x: 214, y: 28, w: 18, h: 62, rx: 2, opacity: 0.9 },
        { x: 668, y: 28, w: 18, h: 62, rx: 2, opacity: 0.9 },
      ],
    },
    gates: [
      { x: 118, y: bottom + 30, text: "GATE A" },
      { x: 694, y: bottom + 30, text: "GATE B" },
    ],
    zones,
    fallbackOrder: [],
  };
}

function rowLabel(x: number, ym: number, rowH: number, maxW: number): LabelDef {
  return rowH >= 78
    ? { type: "stack", x, y: ym - 12, ns: 22, py: 22, ps: 15, sy: 40, ss: 13, maxW }
    : { type: "line2", x, y: ym - 4, ns: 18, py: 17, ps: 12, maxW };
}

/** Bentuk 1 — KIPAS: satu baris per kategori, melebar dari panggung ke belakang. */
function buildFan(tiers: AutoTier[]): VenueLayout {
  const sorted = [...tiers].sort(byFrontToBack);
  const n = Math.max(1, sorted.length);
  const rowH = n <= 4 ? 96 : n <= 6 ? 78 : n <= 9 ? 62 : 50;
  const bottom = TOP + n * rowH + (n - 1) * GAP;
  const hwAt = (y: number) => 190 + ((y - TOP) / Math.max(1, bottom - TOP)) * 230;

  const zones: ZoneDef[] = sorted.map((t, i) => {
    const y0 = TOP + i * (rowH + GAP);
    const y1 = y0 + rowH;
    const a = hwAt(y0);
    const b = hwAt(y1);
    return {
      id: `auto-${t.id}`,
      group: "auto",
      tierId: t.id,
      style: AUTO_STYLES[i % AUTO_STYLES.length],
      d: `M${CX - a},${y0} L${CX + a},${y0} L${CX + b},${y1} L${CX - b},${y1} Z`,
      badge: [CX + hwAt(y0 + 20) - 26, y0 + 22],
      label: rowLabel(CX, (y0 + y1) / 2, rowH, 2 * a - 40),
    };
  });
  return frame(bottom, zones);
}

/**
 * Bentuk 2 — SAYAP: kategori bertipe sayap/tribune jadi dua tribun di kiri-kanan
 * (satu kategori = kedua sisi), kategori depan/lantai jadi baris di tengah,
 * kategori balkon jadi baris lebar di belakang.
 */
function buildWings(center: AutoTier[], side: AutoTier[]): VenueLayout {
  const main = center.filter((t) => roleOf(t) !== "back").sort(byFrontToBack);
  const back = center.filter((t) => roleOf(t) === "back").sort(byPrice);
  const sides = [...side].sort(byPrice);
  const k = sides.length;
  const n = main.length;

  const rowH = Math.max(n <= 3 ? 100 : n <= 5 ? 80 : 64, Math.ceil((120 * k + GAP * (k - 1)) / n));
  const wingBottom = TOP + n * rowH + (n - 1) * GAP;
  const hwAt = (y: number) => 190 + ((y - TOP) / Math.max(1, wingBottom - TOP)) * 40;
  const zones: ZoneDef[] = [];
  let si = 0;

  main.forEach((t, i) => {
    const y0 = TOP + i * (rowH + GAP);
    const y1 = y0 + rowH;
    const a = hwAt(y0);
    const b = hwAt(y1);
    zones.push({
      id: `auto-${t.id}`,
      group: "auto",
      tierId: t.id,
      style: AUTO_STYLES[si++ % AUTO_STYLES.length],
      d: `M${CX - a},${y0} L${CX + a},${y0} L${CX + b},${y1} L${CX - b},${y1} Z`,
      badge: [CX + a - 26, y0 + 22],
      label: rowLabel(CX, (y0 + y1) / 2, rowH, 2 * a - 40),
    });
  });

  const secH = (wingBottom - TOP - GAP * (k - 1)) / k;
  const OUT = 60;
  const inner = (y: number) => CX - hwAt(y) - 8;
  sides.forEach((t, j) => {
    const y0 = TOP + j * (secH + GAP);
    const y1 = y0 + secH;
    const left = `M${OUT},${y0} L${inner(y0)},${y0} L${inner(y1)},${y1} L${OUT},${y1} Z`;
    const right = `M${900 - OUT},${y0} L${900 - inner(y0)},${y0} L${900 - inner(y1)},${y1} L${900 - OUT},${y1} Z`;
    const ym = (y0 + y1) / 2;
    const xc = (OUT + inner(ym)) / 2;
    const mk = (x: number, rot: number): LabelDef => ({ type: "line2", x, y: ym, rot, ns: 20, py: 17, ps: 12, maxW: secH - 28 });
    zones.push({
      id: `auto-${t.id}`,
      group: "auto",
      tierId: t.id,
      style: AUTO_STYLES[si++ % AUTO_STYLES.length],
      d: `${left} ${right}`,
      badge: [inner(y0) - 24, y0 + 24],
      label: mk(xc - 4, -90),
      moreLabels: [mk(900 - xc + 4, 90)],
    });
  });

  const backH = back.length <= 2 ? 60 : 48;
  let y = wingBottom + GAP;
  back.forEach((t) => {
    zones.push({
      id: `auto-${t.id}`,
      group: "auto",
      tierId: t.id,
      style: AUTO_STYLES[si++ % AUTO_STYLES.length],
      d: `M${OUT},${y} L${900 - OUT},${y} L${900 - OUT},${y + backH} L${OUT},${y + backH} Z`,
      badge: [900 - OUT - 24, y + 22],
      label: { type: "line2", x: CX, y: y + backH / 2 - 4, ns: 20, py: 17, ps: 12, maxW: 900 - 2 * OUT - 40 },
    });
    y += backH + GAP;
  });
  const bottom = back.length ? y - GAP : wingBottom;
  return frame(bottom, zones);
}

/**
 * Bentuk 3 — RING: kategori depan/lantai jadi baris di tengah, kategori balkon
 * (2–4) melingkar seperti huruf U mengelilingi lantai. Balkon termahal paling dalam.
 */
function buildRing(center: AutoTier[]): VenueLayout {
  const main = center.filter((t) => roleOf(t) !== "back").sort(byFrontToBack);
  const rings = center.filter((t) => roleOf(t) === "back").sort(byPrice);
  const n = main.length;
  const m = rings.length;

  const rowH = n <= 3 ? 84 : n <= 5 ? 68 : 54;
  const floorBottom = TOP + n * rowH + (n - 1) * GAP;
  const HW = 200; // setengah lebar lantai
  const zones: ZoneDef[] = [];
  let si = 0;

  main.forEach((t, i) => {
    const y0 = TOP + i * (rowH + GAP);
    const y1 = y0 + rowH;
    zones.push({
      id: `auto-${t.id}`,
      group: "auto",
      tierId: t.id,
      style: AUTO_STYLES[si++ % AUTO_STYLES.length],
      d: `M${CX - HW},${y0} L${CX + HW},${y0} L${CX + HW},${y1} L${CX - HW},${y1} Z`,
      badge: [CX + HW - 26, y0 + 22],
      label: rowLabel(CX, (y0 + y1) / 2, rowH, 2 * HW - 40),
    });
  });

  const w = Math.min(64, Math.floor((200 - GAP * m) / m));
  let bottom = floorBottom;
  rings.forEach((t, j) => {
    const lxi = CX - HW - GAP - j * (w + GAP); // tepi dalam kiri
    const rxi = CX + HW + GAP + j * (w + GAP);
    const lxo = lxi - w;
    const rxo = rxi + w;
    const byi = floorBottom + GAP + j * (w + GAP); // tepi dalam bawah
    const byo = byi + w;
    bottom = byo;
    const ns = Math.min(18, Math.round(w * 0.38));
    zones.push({
      id: `auto-${t.id}`,
      group: "auto",
      tierId: t.id,
      style: AUTO_STYLES[si++ % AUTO_STYLES.length],
      d: `M${lxo},${TOP} L${lxo},${byo} L${rxo},${byo} L${rxo},${TOP} L${rxi},${TOP} L${rxi},${byi} L${lxi},${byi} L${lxi},${TOP} Z`,
      badge: [rxo - w / 2, byo - w / 2],
      label: { type: "line2", x: CX, y: (byi + byo) / 2 - 2, ns, py: ns, ps: 11, maxW: rxi - lxi - 40 },
    });
  });
  return frame(bottom, zones);
}

/**
 * Denah mengikuti kategori. Bentuknya dipilih dari jenis kategori:
 * - ada kategori sayap/tribune (1–3) + kategori lain di tengah → SAYAP
 * - tanpa sayap, ada 2–4 kategori balkon + kategori lain di tengah → RING
 * - selain itu → KIPAS
 * Kategori termahal selalu paling dekat panggung.
 */
export function buildAutoLayout(tiers: AutoTier[]): VenueLayout {
  const side = tiers.filter((t) => roleOf(t) === "side");
  const center = tiers.filter((t) => roleOf(t) !== "side");
  const back = center.filter((t) => roleOf(t) === "back");
  const hasMain = center.some((t) => roleOf(t) !== "back");
  if (hasMain && side.length >= 1 && side.length <= 3) return buildWings(center, side);
  if (hasMain && side.length === 0 && back.length >= 2 && back.length <= 4) return buildRing(center);
  return buildFan(tiers);
}

/* ------------------------------------------------------------------ */

export const LAYOUTS: Record<string, VenueLayout> = {
  arena,
  stadium,
  theater,
  club,
  [AUTO_KEY]: auto,
};

/** Untuk dropdown di form admin (preset tetap saja; "otomatis" adalah pilihan kosong). */
export const LAYOUT_OPTIONS = Object.values(LAYOUTS)
  .filter((l) => l.key !== AUTO_KEY)
  .map((l) => ({ value: l.key, label: l.name }));

export function resolveLayout(
  event?: { venue_layout?: string | null; lokasi?: string | null } | null,
): VenueLayout {
  const key = event?.venue_layout?.trim().toLowerCase();
  if (key && LAYOUTS[key]) return LAYOUTS[key];
  // Kosong = denah otomatis yang mengikuti jumlah kategori tiket.
  return LAYOUTS[AUTO_KEY];
}
