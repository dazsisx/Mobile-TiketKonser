"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import VenueMap3D, { type VenueMap3DHandle } from "@/components/ui/VenueMap3D";
import { formatRupiah, type KategoriTiket } from "@/utils/api";
import { buildSceneInput, generateVenue } from "@/utils/venueGenerator";

type Selection = { id: number; qty: number } | null;

/**
 * Venue 3D otomatis dari kategori tiket. Tidak ada denah 2D: kalau WebGL tidak
 * tersedia, pembeli memilih lewat daftar kelas di bawah.
 */
export default function VenueExplorer({
  tiers,
  selected,
  saleOpen = true,
  title = "",
  onSelect,
}: {
  tiers: KategoriTiket[];
  selected: Selection;
  saleOpen?: boolean;
  title?: string;
  onSelect: (tier: KategoriTiket) => void;
}) {
  const mapRef = useRef<VenueMap3DHandle>(null);
  const [active, setActive] = useState<string | null>(null);
  const [fpv, setFpv] = useState(false);
  const [failed, setFailed] = useState(false);

  const layout = useMemo(() => generateVenue(tiers), [tiers]);
  const input = useMemo(() => buildSceneInput(layout, tiers, selected, saleOpen, title), [layout, tiers, selected, saleOpen, title]);

  // ketuk zona = sorot + tampilkan pilihan; first-person hanya lewat tombol "Lihat dari sini"
  const onPick = useCallback((id: string | null) => setActive(id), []);
  const onEnter = useCallback((id: string) => {
    setActive(id);
    setFpv(true);
  }, []);
  const onOverview = useCallback(() => setFpv(false), []);
  const pickChip = (id: string) => {
    setActive(id);
    mapRef.current?.focusZone(id);
  };
  const closeZone = () => {
    setActive(null);
    mapRef.current?.focusZone(null);
  };
  const unsupported = useCallback(() => setFailed(true), []);

  if (failed) {
    return (
      <div className="rounded-2xl bg-[#F3F4F6] p-4">
        <p className="text-sm font-bold text-[#1F2937]">Tampilan 3D tidak tersedia di perangkat ini</p>
        <p className="text-sm text-[#6B7280]">Pilih kelas tiket dari daftar di bawah.</p>
      </div>
    );
  }

  const zoneInfo = (ids: number[]) => {
    const ts = tiers.filter((t) => ids.includes(t.id));
    const sisa = ts.reduce((a, t) => a + Math.max(0, t.sisa_kuota ?? t.kuota - t.terjual), 0);
    const min = Math.min(...ts.map((t) => Number(t.harga) || 0));
    return sisa > 0 && saleOpen ? `${ts.length > 1 ? "mulai " : ""}${formatRupiah(min)} · sisa ${sisa}` : saleOpen ? "habis" : "ditutup";
  };
  const zone = layout.zones.find((z) => z.id === active);
  const zoneTiers = zone ? tiers.filter((t) => zone.tierIds.includes(t.id)) : [];

  return (
    <div className="space-y-3">
      <VenueMap3D ref={mapRef} input={input} onPickZone={onPick} onEnterZone={onEnter} onOverview={onOverview} onUnsupported={unsupported} />

      {zone ? (
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: zone.fill }} />
            <h3 className="flex-1 text-base font-extrabold text-[#1F2937]">{zone.label}</h3>
            {fpv ? (
              <button type="button" onClick={() => mapRef.current?.exit()} className="text-xs font-bold text-[#0F766E] hover:underline">
                Kembali ke denah
              </button>
            ) : (
              <button type="button" onClick={closeZone} className="text-xs font-bold text-[#0F766E] hover:underline">
                Tutup
              </button>
            )}
          </div>
          {!fpv && (
            <button type="button" onClick={() => mapRef.current?.enterZone(zone.id)} className="mt-3 min-h-10 w-full rounded-xl bg-[#1F2937] text-[13px] font-extrabold text-white hover:bg-[#111827]">
              Lihat dari sini (first-person)
            </button>
          )}
          {zoneTiers.map((t) => {
            const sisa = Math.max(0, t.sisa_kuota ?? t.kuota - t.terjual);
            const ok = saleOpen && sisa > 0;
            const isSel = selected?.id === t.id;
            return (
              <div key={t.id} className="mt-3 flex items-center gap-3 border-t border-[#F3F4F6] pt-3">
                <div className="flex-1">
                  <p className="text-sm font-bold text-[#1F2937]">{t.nama_kelas}</p>
                  <p className="text-xs text-[#6B7280]">
                    {formatRupiah(t.harga)} · {ok ? `sisa ${sisa}` : saleOpen ? "habis" : "ditutup"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!ok || isSel}
                  onClick={() => onSelect(t)}
                  className={`min-h-9 rounded-full border-[1.5px] px-4 text-[13px] font-extrabold disabled:opacity-40 ${isSel ? "border-[#0F766E] bg-[#ECFDF5] text-[#0F766E]" : "border-[#1F2937] text-[#1F2937]"}`}
                >
                  {isSel ? `Dipilih ×${selected?.qty}` : "Pilih"}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {!fpv && (
        <div className="flex flex-wrap gap-2">
          {layout.zones.map((z) => (
            <button
              key={z.id}
              type="button"
              aria-label={`Pilih zona ${z.label}`}
              onClick={() => pickChip(z.id)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-2xl px-3.5 py-1 text-[13px] font-bold text-[#1F2937] ${active === z.id ? "bg-[#ECFDF5] ring-2 ring-[#0F766E]" : "bg-[#F3F4F6] hover:bg-[#E5E7EB]"}`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: z.fill }} />
              <span className="text-left leading-tight">
                {z.label}
                <span className="block text-[11px] font-medium text-[#6B7280]">{zoneInfo(z.tierIds)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
