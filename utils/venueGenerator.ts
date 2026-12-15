/**
 * Generator venue 3D otomatis.
 *
 * Admin hanya mengisi kategori tiket. Dari daftar kategori itu, fungsi murni
 * `generateVenue` menghasilkan seluruh layout venue (panggung, lantai berdiri,
 * tribun bertingkat, zona, subzona, gerbang, posisi kamera). Tidak ada editor
 * denah, tidak ada koordinat yang diisi manual.
 *
 * Aturan:
 *  - Deterministik: kategori yang sama -> layout yang sama (tanpa acak/waktu).
 *  - Urutan yang dimasukkan admin (id naik) adalah prioritas utama: makin awal,
 *    makin dekat ke panggung. Harga TIDAK dipakai untuk menentukan posisi.
 *  - Kategori dan zona fisik dipisah. Kategori yang jelas satu area
 *    (mis. "VIP Presale 1", "VIP Presale 2", "VIP Normal") berbagi satu zona.
 *    Kalau tidak ada petunjuk, kategori tidak digabung.
 *  - Kapasitas (kuota) mengatur ukuran zona bila ada; kalau tidak, ukuran default.
 *  - Tidak ada nomor kursi / klaim numbered seating.
 *
 * File ini identik di website dan mobile. Tanpa React dan tanpa import platform.
 */

export type GenTier = {
  id: number;
  nama_kelas: string;
  harga: number | string;
  kuota: number;
  terjual: number;
  sisa_kuota?: number;
  area?: string | null;
};

export type RectPart = { type: "rect"; x0: number; x1: number; z0: number; z1: number; y: number };
/** Potongan cincin tribun: sudut t0..t1 (rad, 0 = tengah belakang), radius skala s0..s1. */
export type ArcPart = { type: "arc"; t0: number; t1: number; s0: number; s1: number; base: number; rise: number; rows: number };
export type GenPart = RectPart | ArcPart;

export type GenZone = {
  id: string;
  index: number;
  kind: "floor" | "stand";
  level: "floor" | "lower" | "upper";
  /** Nama zona fisik untuk label. */
  label: string;
  tierIds: number[];
  fill: string;
  parts: GenPart[];
  kuota: number;
  terjual: number;
};

export type Ring = { cx: number; cz: number; a: number; b: number; n: number; tMax: number };

export type GenLayout = {
  version: 1;
  signature: string;
  tierCount: number;
  stage: { x0: number; x1: number; z0: number; z1: number; h: number };
  floor: { x0: number; x1: number; z0: number; z1: number; zoned: boolean };
  ring: Ring;
  zones: GenZone[];
  gates: { id: string; label: string; x: number; z: number; w: number }[];
  /** Titik yang dilihat pengunjung (tengah panggung). */
  look: { x: number; y: number; z: number };
  bounds: { x0: number; x1: number; z0: number; z1: number };
};

/* ------------------------------------------------------------------ */
/* Geometri cincin tribun                                              */
/* ------------------------------------------------------------------ */

const sgnPow = (v: number, p: number) => Math.sign(v) * Math.pow(Math.abs(v), p);

/** Titik pada cincin: t sudut (0 = tengah belakang), s skala radius. */
export function arcPoint(r: Ring, t: number, s: number): [number, number] {
  const e = 2 / r.n;
  return [r.cx + r.a * s * sgnPow(Math.sin(t), e), r.cz + r.b * s * sgnPow(Math.cos(t), e)];
}

export function arcRowHeight(p: ArcPart, row: number) {
  return p.base + (p.rows <= 1 ? 0 : (p.rise * row) / (p.rows - 1));
}

export function arcRowAt(p: ArcPart, s: number) {
  const k = Math.floor(((s - p.s0) / (p.s1 - p.s0)) * p.rows);
  return Math.max(0, Math.min(p.rows - 1, k));
}

/** Titik pandang awal (x, y mata, z) untuk zona; dipakai bila tidak ada titik ketukan. */
export function seatPoint(layout: GenLayout, zone: GenZone): [number, number, number] {
  const p = zone.parts[0];
  if (p.type === "rect") return [(p.x0 + p.x1) / 2, p.y + 1.62, (p.z0 + p.z1) / 2];
  const tm = (p.t0 + p.t1) / 2;
  const sm = (p.s0 + p.s1) / 2;
  const [x, z] = arcPoint(layout.ring, tm, sm);
  return [x, arcRowHeight(p, arcRowAt(p, sm)) + 1.62, z];
}

/* ------------------------------------------------------------------ */
/* Pengelompokan kategori -> zona fisik                                */
/* ------------------------------------------------------------------ */

// Kata fase penjualan (bukan lokasi fisik). Nomor hanya ikut dibuang bila langsung mengikuti kata fase.
const PHASE_SRC = "\\b(?:pre[\\s-]?sale|early[\\s-]?bird|normal|ots|on the spot|fase|phase|tahap|batch|gelombang)(?:\\s+(?:\\d+|[ivx]{1,4})(?![a-z0-9]))?";

/** Nama dasar tanpa kata fase penjualan. Tanpa kata fase / hasil kosong: nama asli (tidak digabung). */
function baseName(name: string): { key: string; label: string } {
  const orig = name.trim();
  const own = { key: orig.toLowerCase(), label: orig };
  if (!new RegExp(PHASE_SRC, "i").test(orig)) return own;
  const s = orig
    .replace(new RegExp(PHASE_SRC, "gi"), " ")
    .replace(/[-–—_/()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || /^\d+$/.test(s)) return own;
  return { key: s.toLowerCase(), label: s };
}

type Kind = "floor" | "stand" | null;

const FLOOR_WORDS = ["festival", "general", "standing", "pit", "golden circle", "front row", "vip", "vvip", "diamond", "platinum"];
const STAND_WORDS = ["tribun", "tribune", "balkon", "balcony", "upper", "lower", "seat", "kursi", "sayap", "wing", "tier", "sektor", "sector", "level", "lounge", "box", "suite"];

function kindHint(name: string, area?: string | null): Kind {
  const n = name.toLowerCase();
  if (/\bcat(?:egory|egori)?\.?\s*\d/.test(n)) return "stand";
  if (STAND_WORDS.some((w) => n.includes(w))) return "stand";
  if (FLOOR_WORDS.some((w) => n.includes(w))) return "floor";
  if (area === "pit" || area === "festival") return "floor";
  if (area === "balkon" || area === "sayap" || area === "lounge") return "stand";
  return null;
}

type Group = { key: string; label: string; tiers: GenTier[]; hint: Kind };

function groupTiers(tiers: GenTier[]): Group[] {
  const groups: Group[] = [];
  for (const t of tiers) {
    const b = baseName(t.nama_kelas);
    let g = groups.find((x) => x.key === b.key);
    if (!g) {
      g = { key: b.key, label: b.label, tiers: [], hint: null };
      groups.push(g);
    }
    g.tiers.push(t);
    g.hint = g.hint ?? kindHint(t.nama_kelas, t.area);
  }
  return groups;
}

/* ------------------------------------------------------------------ */
/* Generator                                                           */
/* ------------------------------------------------------------------ */

const PALETTE = ["#F59E0B", "#0F766E", "#E0475B", "#8B5CF6", "#4F6FB5", "#22A06B", "#D946A8", "#0891B2", "#EA580C", "#64748B"];

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const round = (v: number, d = 3) => Math.round(v * 10 ** d) / 10 ** d;

/** Bobot ukuran dari kapasitas; 1 bila kapasitas tidak ada. Dibatasi supaya tidak ekstrem. */
function weights(gs: { kuota: number }[]): number[] {
  const mean = gs.reduce((a, g) => a + g.kuota, 0) / (gs.length || 1);
  return gs.map((g) => (mean > 0 && g.kuota > 0 ? clamp(g.kuota / mean, 0.7, 1.5) : 1));
}

function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16).padStart(8, "0");
}

const STAGE = { x0: -18, x1: 18, z0: 0, z1: 12, h: 2.2 };
const FLOOR_Z0 = 16.5;
const LOWER = { s0: 1.0, s1: 1.36, base: 0.9, rise: 3.4, rows: 7 };
const UPPER = { s0: 1.5, s1: 1.9, base: 6.0, rise: 4.0, rows: 8 };
const T_MAX = 2.2;
const GAP = 0.02;

export function generateVenue(input: GenTier[]): GenLayout {
  // prioritas posisi: harga tertinggi paling dekat panggung; harga sama -> urutan input admin (id naik)
  const tiers = [...input].sort((a, b) => (Number(b.harga) || 0) - (Number(a.harga) || 0) || a.id - b.id);
  const groups = groupTiers(tiers);
  const N = groups.length;

  // jenis tiap zona: petunjuk nama dulu, sisanya menurut urutan
  const target = clamp(Math.round(N / 3), 1, 3);
  const kinds: Kind[] = groups.map((g) => g.hint);
  let floors = kinds.filter((k) => k === "floor").length;
  for (let i = 0; i < N && floors < target; i++) {
    if (kinds[i] === null) {
      kinds[i] = "floor";
      floors++;
    }
  }
  const final: ("floor" | "stand")[] = kinds.map((k) => (k === "floor" ? "floor" : "stand"));

  const mk = (g: Group, index: number, kind: "floor" | "stand", level: GenZone["level"]): GenZone => ({
    id: `z${index}`,
    index,
    kind,
    level,
    label: g.label,
    tierIds: g.tiers.map((t) => t.id),
    fill: PALETTE[index % PALETTE.length],
    parts: [],
    kuota: g.tiers.reduce((a, t) => a + (t.kuota || 0), 0),
    terjual: g.tiers.reduce((a, t) => a + (t.terjual || 0), 0),
  });
  const zones: GenZone[] = groups.map((g, i) => mk(g, i, final[i], final[i] === "floor" ? "floor" : "lower"));
  const floorZones = zones.filter((z) => z.kind === "floor");
  const standZones = zones.filter((z) => z.kind === "stand");

  // lantai berdiri
  const zoned = floorZones.length > 0;
  const W = !zoned ? 34 : N === 1 ? 56 : 46;
  const D = !zoned ? 16 : N === 1 ? 36 : 24 + 6 * Math.min(3, floorZones.length);
  const fx0 = -W / 2;
  const fx1 = W / 2;
  const fz0 = FLOOR_Z0;
  const fz1 = FLOOR_Z0 + D;
  if (zoned) {
    const w = weights(floorZones);
    const total = w.reduce((a, b) => a + b, 0);
    let z = fz0;
    floorZones.forEach((zone, i) => {
      const depth = (D * w[i]) / total;
      zone.parts.push({ type: "rect", x0: round(fx0), x1: round(fx1), z0: round(z + (i > 0 ? 0.3 : 0)), z1: round(z + depth - (i < floorZones.length - 1 ? 0.3 : 0)), y: 0.35 });
      z += depth;
    });
  }

  // tribun: separuh pertama (pembulatan ke atas) di tingkat bawah, sisanya di atas
  const ring: Ring = { cx: 0, cz: (fz0 + fz1) / 2, a: W / 2 + 5, b: D / 2 + 7, n: 3.2, tMax: T_MAX };
  const nLower = Math.ceil(standZones.length / 2);
  const lowerZones = standZones.slice(0, nLower);
  const upperZones = standZones.slice(nLower);
  for (const zone of upperZones) zone.level = "upper";

  const lay = (list: GenZone[], lv: typeof LOWER) => {
    if (!list.length) return;
    const mk2 = (t0: number, t1: number): ArcPart => ({ type: "arc", t0: round(t0), t1: round(t1), s0: lv.s0, s1: lv.s1, base: lv.base, rise: lv.rise, rows: lv.rows });
    if (list.length === 1) {
      list[0].parts.push(mk2(-ring.tMax, ring.tMax));
      return;
    }
    const w = weights(list);
    // zona terakhir ada di tengah (satu bagian, dua sisi): bobotnya dihitung setengah per sisi
    const half = w.map((x, i) => (i === list.length - 1 ? x / 2 : x));
    const unit = ring.tMax / half.reduce((a, b) => a + b, 0);
    let edge = ring.tMax;
    list.forEach((zone, i) => {
      const last = i === list.length - 1;
      const width = half[i] * unit;
      const hi = edge - (i > 0 ? GAP : 0);
      const lo = last ? 0 : edge - width + GAP;
      if (last) {
        zone.parts.push(mk2(-hi, hi));
      } else {
        zone.parts.push(mk2(-hi, -lo), mk2(lo, hi));
      }
      edge -= width;
    });
  };
  lay(lowerZones, LOWER);
  lay(upperZones, UPPER);

  // gerbang di lorong antara lantai dan tribun
  const gates: GenLayout["gates"] = [
    { id: "gA", label: "GATE A", x: round(fx0 - 2.5), z: round(fz1 - 5), w: 4.2 },
    { id: "gB", label: "GATE B", x: round(fx1 + 2.5), z: round(fz1 - 5), w: 4.2 },
    { id: "gC", label: "GATE C", x: 0, z: round(fz1 + 3.5), w: 5 },
  ];

  const outer = (standZones.length ? (upperZones.length ? UPPER.s1 : LOWER.s1) : 1) + 0.08;
  const bx = Math.max(Math.abs(STAGE.x0) + 14, ring.a * outer + 4, W / 2 + 12);
  const bz1 = Math.max(fz1 + 12, ring.cz + ring.b * outer + 4);
  const layout: GenLayout = {
    version: 1,
    signature: "",
    tierCount: tiers.length,
    stage: { ...STAGE },
    floor: { x0: round(fx0), x1: round(fx1), z0: round(fz0), z1: round(fz1), zoned },
    ring,
    zones,
    gates,
    look: { x: 0, y: STAGE.h + 4.5, z: 6 },
    bounds: { x0: round(-bx), x1: round(bx), z0: -6, z1: round(bz1) },
  };
  // tanda tangan hanya dari bentuk layout; jumlah tiket terjual tidak boleh memengaruhinya (crowd dekoratif)
  layout.signature = hash(JSON.stringify({ ...layout, signature: "", zones: layout.zones.map((z) => ({ ...z, terjual: 0 })) }));
  return layout;
}

/* ------------------------------------------------------------------ */
/* Data untuk scene (JSON murni, aman dikirim lewat postMessage)       */
/* ------------------------------------------------------------------ */

export type ZoneState = {
  id: string;
  /** Ada tiket tersisa dan penjualan dibuka. */
  available: boolean;
  selected: boolean;
  qty: number;
  sisa: number;
  kuota: number;
  terjual: number;
  tierCount: number;
  minPrice: number;
  maxPrice: number;
};

export type Scene3DInput = {
  layout: GenLayout;
  states: ZoneState[];
  title: string;
  saleOpen: boolean;
};

const sisaOf = (t: GenTier) => Math.max(0, t.sisa_kuota ?? t.kuota - t.terjual);

export function buildSceneInput(layout: GenLayout, tiers: GenTier[], selected: { id: number; qty: number } | null, saleOpen: boolean, title = ""): Scene3DInput {
  const states: ZoneState[] = layout.zones.map((zone) => {
    const ts = tiers.filter((t) => zone.tierIds.includes(t.id));
    const prices = ts.map((t) => Number(t.harga) || 0);
    const sisa = ts.reduce((a, t) => a + sisaOf(t), 0);
    const isSel = !!selected && selected.qty > 0 && zone.tierIds.includes(selected.id);
    return {
      id: zone.id,
      available: saleOpen && sisa > 0,
      selected: isSel,
      qty: isSel && selected ? selected.qty : 0,
      sisa,
      kuota: ts.reduce((a, t) => a + (t.kuota || 0), 0),
      terjual: ts.reduce((a, t) => a + (t.terjual || 0), 0),
      tierCount: ts.length,
      minPrice: prices.length ? Math.min(...prices) : 0,
      maxPrice: prices.length ? Math.max(...prices) : 0,
    };
  });
  return { layout, states, title, saleOpen };
}

export function zoneOfTier(layout: GenLayout, tierId: number): GenZone | undefined {
  return layout.zones.find((z) => z.tierIds.includes(tierId));
}
