"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { VenueSceneApi } from "@/utils/venue3d/scene";
import type { Scene3DInput } from "@/utils/venueGenerator";

export type VenueMap3DHandle = { enterZone: (zoneId: string) => void; focusZone: (zoneId: string | null) => void; exit: () => void };

/**
 * Venue 3D otomatis (three.js). Scene-nya file yang sama dengan aplikasi mobile
 * (utils/venue3d/scene.ts); three.js dimuat lazy supaya halaman lain tidak ikut berat.
 */
export default function VenueMap3D({
  input,
  onPickZone,
  onEnterZone,
  onOverview,
  onUnsupported,
  ref,
  className = "",
}: {
  input: Scene3DInput;
  /** Zona diketuk (null = ketuk di luar zona). Belum masuk first-person. */
  onPickZone: (zoneId: string | null) => void;
  onEnterZone: (zoneId: string) => void;
  onOverview: () => void;
  /** WebGL tidak ada / scene gagal. Tidak ada fallback 2D; pemanggil menampilkan pesan. */
  onUnsupported: () => void;
  ref?: Ref<VenueMap3DHandle>;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<VenueSceneApi | null>(null);
  const inputRef = useRef(input);
  const pickRef = useRef(onPickZone);
  const enterRef = useRef(onEnterZone);
  const overviewRef = useRef(onOverview);
  const failRef = useRef(onUnsupported);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    inputRef.current = input;
    pickRef.current = onPickZone;
    enterRef.current = onEnterZone;
    overviewRef.current = onOverview;
    failRef.current = onUnsupported;
  });

  useImperativeHandle(ref, () => ({
    enterZone: (id) => apiRef.current?.enterZone(id),
    focusZone: (id) => apiRef.current?.focusZone(id),
    exit: () => apiRef.current?.exit(),
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let api: VenueSceneApi | null = null;
    import("@/utils/venue3d/scene")
      .then((m) => {
        if (cancelled) return;
        if (!m.webglAvailable()) {
          failRef.current();
          return;
        }
        try {
          api = m.createVenueScene(
            host,
            inputRef.current,
            {
              onPickZone: (id) => pickRef.current(id),
              onEnterZone: (id) => enterRef.current(id),
              onOverview: () => overviewRef.current(),
              onError: () => failRef.current(),
            },
            {},
          );
          apiRef.current = api;
          setReady(true);
        } catch {
          failRef.current();
        }
      })
      .catch(() => failRef.current());
    return () => {
      cancelled = true;
      api?.dispose();
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    apiRef.current?.update(input);
  }, [input]);

  return (
    <div className={`relative overflow-hidden rounded-2xl bg-[#1c2227] ${className}`}>
      <div
        ref={hostRef}
        className="h-[430px] w-full touch-pan-y sm:h-[520px] lg:h-[580px]"
        role="img"
        aria-label="Venue 3D otomatis. Ketuk zona untuk melihat dari sana, geser untuk memutar, gulir atau cubit untuk zoom."
      />
      {!ready && <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm text-[#fff8ea]/80">Memuat venue 3D…</div>}
    </div>
  );
}
