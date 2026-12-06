import { useId } from 'react';
import Svg, { Circle, Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Brand } from '@/constants/theme';
import { formatRupiah, type TicketCategory } from '@/utils/api';
import { sisaOf } from '@/utils/format';
import { AUTO_KEY, buildAutoLayout, type RectDef, type VenueLayout, type ZoneDef } from '@/utils/venueLayouts';

/**
 * Denah zona, diport dari components/ui/VenueMap.tsx di website (logika pemetaan
 * kategori -> zona identik, digambar dengan react-native-svg). Label harga/sisa
 * disembunyikan seperti tampilan layar kecil di website; datanya ada di daftar kelas.
 */
type Selection = { id: number; qty: number } | null;
type Pattern_ = 'dots' | 'rows';

const GROUPS: { key: string; title: string; match: string[]; fill: string; text: string; pattern: Pattern_ }[] = [
  { key: 'lounge', title: 'LOUNGE', match: ['lounge', 'platinum'], fill: '#8B5CF6', text: '#FFFFFF', pattern: 'rows' },
  { key: 'pit', title: 'FRONT PIT', match: ['pit', 'vip', 'diamond', 'front'], fill: '#E0475B', text: '#FFFFFF', pattern: 'dots' },
  { key: 'balkon', title: 'BALKON', match: ['balkon', 'balcony', 'upper', 'cat 2', 'cat2'], fill: '#4F6FB5', text: '#FFFFFF', pattern: 'rows' },
  { key: 'sayap', title: 'TRIBUNE', match: ['sayap', 'wing', 'tribune', 'tribun', 'cat 1', 'cat1'], fill: '#F59E0B', text: '#3B2A00', pattern: 'rows' },
  { key: 'festival', title: 'FESTIVAL', match: ['festival', 'general', 'reguler', 'regular', 'umum', 'standing'], fill: '#0F766E', text: '#FFFFFF', pattern: 'dots' },
];

const INK = Brand.ink;
const MUTED = Brand.gray;

function Block({ r }: { r: RectDef }) {
  return (
    <G>
      <Rect x={r.x} y={r.y} width={r.w} height={r.h} rx={r.rx} fill={r.fill ?? INK} opacity={r.opacity} />
      {r.label ? (
        <SvgText x={r.x + r.w / 2} y={r.y + r.label.dy} textAnchor="middle" fontSize={r.label.size} fontWeight="700" letterSpacing={r.label.spacing} fill="#F9FAFB">
          {r.label.text}
        </SvgText>
      ) : null}
    </G>
  );
}

export default function VenueMap({
  layout: layoutProp,
  tiers,
  selected,
  onSelect,
  saleOpen = true,
}: {
  layout: VenueLayout;
  tiers: TicketCategory[];
  selected: Selection;
  onSelect: (tier: TicketCategory) => void;
  saleOpen?: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const isAuto = layoutProp.key === AUTO_KEY;
  const layout = isAuto ? buildAutoLayout(tiers.map((t) => ({ ...t, area: t.area }))) : layoutProp;
  const styleOf = (zone: ZoneDef) => zone.style ?? GROUPS.find((g) => g.key === zone.group)!;

  const zoneTier = new Map<string, TicketCategory>();
  const used = new Set<number>();
  const freeZone = (group?: string) => layout.zones.find((z) => !zoneTier.has(z.id) && (!group || z.group === group));
  const place = (t: TicketCategory, group?: string) => {
    const z = freeZone(group);
    if (!z) return false;
    zoneTier.set(z.id, t);
    used.add(t.id);
    return true;
  };

  if (isAuto) {
    for (const z of layout.zones) {
      const t = tiers.find((x) => x.id === z.tierId);
      if (t) { zoneTier.set(z.id, t); used.add(t.id); }
    }
  }
  for (const t of tiers) if (!isAuto && t.area) place(t, t.area);
  for (const t of tiers) {
    if (isAuto || used.has(t.id)) continue;
    const name = t.nama_kelas.toLowerCase();
    const g = GROUPS.find((x) => x.match.some((m) => name.includes(m)));
    if (g) place(t, g.key);
  }
  for (const t of tiers) {
    if (isAuto || used.has(t.id)) continue;
    let done = false;
    for (const key of layout.fallbackOrder) {
      if (place(t, key)) { done = true; break; }
    }
    if (!done) place(t);
  }
  for (const z of layout.zones) {
    if (zoneTier.has(z.id)) continue;
    const twin = layout.zones.find((o) => o.group === z.group && zoneTier.has(o.id));
    if (twin) zoneTier.set(z.id, zoneTier.get(twin.id)!);
  }
  const offMap = tiers.filter((t) => !used.has(t.id));

  return (
    <View>
      <Svg width="100%" style={{ aspectRatio: layout.width / layout.height }} viewBox={`0 0 ${layout.width} ${layout.height}`} accessibilityLabel={`Denah zona ${layout.name}`}>
        <Defs>
          <Pattern id={`${uid}dots`} width={16} height={16} patternUnits="userSpaceOnUse">
            <Circle cx={4} cy={4} r={1.4} fill="#fff" fillOpacity={0.25} />
            <Circle cx={12} cy={12} r={1.4} fill="#fff" fillOpacity={0.25} />
          </Pattern>
          <Pattern id={`${uid}rows`} width={20} height={12} patternUnits="userSpaceOnUse">
            <Line x1={0} y1={11} x2={20} y2={11} stroke="#fff" strokeOpacity={0.22} strokeWidth={2} />
          </Pattern>
          <Pattern id={`${uid}hatch`} width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <Line x1={0} y1={0} x2={0} y2={9} stroke="#6B7280" strokeOpacity={0.45} strokeWidth={2.5} />
          </Pattern>
        </Defs>

        <G pointerEvents="none">
          <Path d={layout.stage.d} fill={INK} />
          <SvgText x={layout.stage.label.x} y={layout.stage.label.y} textAnchor="middle" fontSize={layout.stage.label.size} fontWeight="700" letterSpacing={layout.stage.label.spacing} fill="#F9FAFB">
            PANGGUNG
          </SvgText>
          {layout.stage.blocks?.map((r, i) => <Block key={`stage-${i}`} r={r} />)}
        </G>

        {layout.zones.map((zone) => {
          const grp = { ...styleOf(zone), title: GROUPS.find((g) => g.key === zone.group)?.title ?? '' };
          const tier = zoneTier.get(zone.id);
          const sisa = tier ? sisaOf(tier) : 0;
          const available = saleOpen && !!tier && sisa > 0;
          const isSelected = !!tier && selected?.id === tier.id && selected.qty > 0;
          const name = (tier?.nama_kelas ?? grp.title).toUpperCase();
          const fill = tier ? grp.fill : '#E5E7EB';
          const textColor = tier ? grp.text : MUTED;
          const labels = [zone.label, ...(zone.moreLabels ?? [])];
          return (
            <G key={zone.id} onPress={() => { if (tier && available) onSelect(tier); }}>
              <Path d={zone.d} fill={fill} opacity={tier && !available ? 0.55 : 1} stroke={isSelected ? INK : 'transparent'} strokeWidth={4} strokeLinejoin="round" />
              {tier && available ? <Path d={zone.d} fill={`url(#${uid}${grp.pattern})`} pointerEvents="none" /> : null}
              {!available ? <Path d={zone.d} fill={`url(#${uid}hatch)`} pointerEvents="none" /> : null}
              {labels.map((l, li) => {
                const ns = l.maxW
                  ? Math.min(l.ns, l.maxW / (Math.max(1, name.length) * 0.78))
                  : Math.min(l.ns, (l.ns * 11) / Math.max(11, name.length));
                return (
                  <G key={li} transform={`translate(${l.x} ${l.y})${l.rot ? ` rotate(${l.rot})` : ''}`} pointerEvents="none">
                    <SvgText textAnchor="middle" fill={textColor} fontSize={ns} fontWeight="800" letterSpacing={1}>{name}</SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}

        <G pointerEvents="none">
          {layout.blocks?.map((r, i) => <Block key={`block-${i}`} r={r} />)}
        </G>
        {layout.gates.map((g) => (
          <G key={g.text} pointerEvents="none">
            <Rect x={g.x} y={g.y} width={88} height={20} rx={10} fill="#FFFFFF" stroke="#9CA3AF" strokeWidth={1.2} />
            <SvgText x={g.x + 44} y={g.y + 14} textAnchor="middle" fontSize={11} fontWeight="600" letterSpacing={1.5} fill={MUTED}>{g.text}</SvgText>
          </G>
        ))}

        {layout.zones.map((zone) => {
          const tier = zoneTier.get(zone.id);
          const qty = tier && selected?.id === tier.id ? selected.qty : 0;
          if (qty === 0) return null;
          return (
            <G key={`badge-${zone.id}`} transform={`translate(${zone.badge[0]} ${zone.badge[1]})`} pointerEvents="none">
              <Circle r={15} fill={INK} />
              <SvgText y={6} textAnchor="middle" fontSize={16} fontWeight="700" fill="#FFFFFF">{qty}</SvgText>
            </G>
          );
        })}
      </Svg>

      {offMap.length > 0 ? (
        <View style={styles.off}>
          <Text style={styles.offLabel}>Kategori lain:</Text>
          {offMap.map((t) => {
            const ok = saleOpen && sisaOf(t) > 0;
            const active = selected?.id === t.id;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                disabled={!ok}
                onPress={() => onSelect(t)}
                style={[styles.chip, active && styles.chipActive, !ok && { opacity: 0.5 }]}>
                <Text style={[styles.chipText, active && { color: Brand.teal }]}>{t.nama_kelas} · {formatRupiah(t.harga)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  off: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  offLabel: { color: Brand.gray, fontSize: 12.5 },
  chip: { minHeight: 36, paddingHorizontal: 13, justifyContent: 'center', borderRadius: 999, borderWidth: 1.5, borderColor: Brand.border, backgroundColor: '#FFFFFF' },
  chipActive: { borderColor: Brand.teal, backgroundColor: '#ECFDF5' },
  chipText: { color: Brand.ink, fontSize: 12.5, fontWeight: '700' },
});
