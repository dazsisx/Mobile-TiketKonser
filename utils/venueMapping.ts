/**
 * Pemetaan kategori tiket -> zona denah. Satu-satunya tempat logika ini hidup:
 * denah 2D (VenueMap) dan denah 3D (venue3d) sama-sama memakainya, jadi
 * hasilnya pasti identik di website dan mobile.
 *
 * File ini identik di website dan mobile. Tanpa React / tanpa import platform.
 */
import { AUTO_KEY, buildAutoLayout, roleOf, type Role, type VenueLayout, type ZoneDef } from "./venueLayouts";

export type TierLike = {
  id: number;
  nama_kelas: string;
  harga: number | string;
  kuota: number;
  terjual: number;
  sisa_kuota?: number;
  area?: string | null;
};

export type GroupDef = {
  key: string;
  title: string;
  match: string[];
  fill: string;
  text: string;
  pattern: "dots" | "rows";
};

// Urutan penting: kata kunci yang lebih spesifik lebih dulu.
export const GROUPS: GroupDef[] = [
  { key: "lounge", title: "LOUNGE", match: ["lounge", "platinum"], fill: "#8B5CF6", text: "#FFFFFF", pattern: "rows" },
  { key: "pit", title: "FRONT PIT", match: ["pit", "vip", "diamond", "front"], fill: "#E0475B", text: "#FFFFFF", pattern: "dots" },
  { key: "balkon", title: "BALKON", match: ["balkon", "balcony", "upper", "cat 2", "cat2"], fill: "#4F6FB5", text: "#FFFFFF", pattern: "rows" },
  { key: "sayap", title: "TRIBUNE", match: ["sayap", "wing", "tribune", "tribun", "cat 1", "cat1"], fill: "#F59E0B", text: "#3B2A00", pattern: "rows" },
  { key: "festival", title: "FESTIVAL", match: ["festival", "general", "reguler", "regular", "umum", "standing"], fill: "#0F766E", text: "#FFFFFF", pattern: "dots" },
];

export const sisaOfTier = (t: TierLike) => Math.max(0, t.sisa_kuota ?? t.kuota - t.terjual);

export type ZoneMapping<T extends TierLike> = {
  layout: VenueLayout;
  /** id zona -> kategori yang mengisinya */
  zoneTier: Map<string, T>;
  /** kategori yang tidak kebagian zona */
  offMap: T[];
};

export function mapTiersToZones<T extends TierLike>(layoutProp: VenueLayout, tiers: T[]): ZoneMapping<T> {
  const isAuto = layoutProp.key === AUTO_KEY;
  const layout = isAuto ? buildAutoLayout(tiers) : layoutProp;

  const zoneTier = new Map<string, T>();
  const used = new Set<number>();
  const freeZone = (group?: string) => layout.zones.find((z) => !zoneTier.has(z.id) && (!group || z.group === group));
  const place = (t: T, group?: string) => {
    const z = freeZone(group);
    if (!z) return false;
    zoneTier.set(z.id, t);
    used.add(t.id);
    return true;
  };

  if (isAuto) {
    for (const z of layout.zones) {
      const t = tiers.find((x) => x.id === z.tierId);
      if (t) {
        zoneTier.set(z.id, t);
        used.add(t.id);
      }
    }
  }
  // 0) kolom `area` dari admin mengklaim zona grup itu lebih dulu
  for (const t of tiers) if (!isAuto && t.area) place(t, t.area);
  // 1) sisanya lewat kata kunci nama kelas
  for (const t of tiers) {
    if (isAuto || used.has(t.id)) continue;
    const name = t.nama_kelas.toLowerCase();
    const g = GROUPS.find((x) => x.match.some((m) => name.includes(m)));
    if (g) place(t, g.key);
  }
  // 2) yang belum kebagian mengisi zona kosong menurut fallbackOrder
  for (const t of tiers) {
    if (isAuto || used.has(t.id)) continue;
    let done = false;
    for (const key of layout.fallbackOrder) {
      if (place(t, key)) {
        done = true;
        break;
      }
    }
    if (!done) place(t);
  }
  // 3) zona kembar menampilkan kategori yang sama
  for (const z of layout.zones) {
    if (zoneTier.has(z.id)) continue;
    const twin = layout.zones.find((o) => o.group === z.group && zoneTier.has(o.id));
    if (twin) zoneTier.set(z.id, zoneTier.get(twin.id)!);
  }
  return { layout, zoneTier, offMap: tiers.filter((t) => !used.has(t.id)) };
}

/* ------------------------------------------------------------------ */
/* Data untuk scene 3D (JSON murni, bisa dikirim lewat postMessage)    */
/* ------------------------------------------------------------------ */

export type ZoneRole = Role | "lounge";

export type Zone3DInput = {
  id: string;
  d: string;
  fill: string;
  role: ZoneRole;
  tierId: number | null;
  name: string;
  price: number;
  sisa: number;
  kuota: number;
  terjual: number;
  available: boolean;
  selected: boolean;
  qty: number;
};

export type Scene3DInput = {
  layout: {
    key: string;
    name: string;
    width: number;
    height: number;
    stage: VenueLayout["stage"];
    blocks: NonNullable<VenueLayout["blocks"]>;
    gates: VenueLayout["gates"];
  };
  zones: Zone3DInput[];
  title: string;
  saleOpen: boolean;
};

const GROUP_ROLE: Record<string, ZoneRole> = { lounge: "lounge", pit: "front", festival: "floor", sayap: "side", balkon: "back" };

function zoneRole(zone: ZoneDef, tier?: TierLike): ZoneRole {
  if (zone.group === "auto") return tier ? roleOf(tier) : "floor";
  return GROUP_ROLE[zone.group] ?? "floor";
}

export function buildScene3DInput<T extends TierLike>(
  layoutProp: VenueLayout,
  tiers: T[],
  selected: { id: number; qty: number } | null,
  saleOpen: boolean,
  title = "",
): { input: Scene3DInput; mapping: ZoneMapping<T> } {
  const mapping = mapTiersToZones(layoutProp, tiers);
  const { layout, zoneTier } = mapping;
  const zones: Zone3DInput[] = layout.zones.map((zone) => {
    const tier = zoneTier.get(zone.id);
    const grp = zone.style ?? GROUPS.find((g) => g.key === zone.group) ?? GROUPS[2];
    const sisa = tier ? sisaOfTier(tier) : 0;
    const isSel = !!tier && selected?.id === tier.id && selected.qty > 0;
    return {
      id: zone.id,
      d: zone.d,
      fill: tier ? grp.fill : "#6B7280",
      role: zoneRole(zone, tier),
      tierId: tier?.id ?? null,
      name: tier ? tier.nama_kelas : ("title" in grp ? (grp as GroupDef).title : ""),
      price: tier ? Number(tier.harga) || 0 : 0,
      sisa,
      kuota: tier?.kuota ?? 0,
      terjual: tier?.terjual ?? 0,
      available: saleOpen && !!tier && sisa > 0,
      selected: isSel,
      qty: isSel && selected ? selected.qty : 0,
    };
  });
  return {
    mapping,
    input: {
      layout: {
        key: layout.key,
        name: layout.name,
        width: layout.width,
        height: layout.height,
        stage: layout.stage,
        blocks: layout.blocks ?? [],
        gates: layout.gates,
      },
      zones,
      title,
      saleOpen,
    },
  };
}
