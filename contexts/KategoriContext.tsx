import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { fetchKategoriEvent, type KategoriEventItem } from '@/utils/api';
import { halamanKategori, keDaftarKategori, type KategoriDef, type PageDef } from '@/utils/kategori';

/**
 * Daftar kategori acara untuk seluruh aplikasi, diambil dari API (tabel kategori_event):
 * sumber yang sama dengan halaman admin Kategori dan website. Kategori yang dihapus/ditambah/diubah
 * admin ikut berubah di chip Beranda, tab Jelajah, dan layar kategori.
 *
 * Disegarkan saat aplikasi dibuka, saat aplikasi kembali ke latar depan, dan tiap 60 detik selama aktif.
 */
type Nilai = {
  /** kategori dari admin, berurutan; kosong selama belum termuat */
  kategori: KategoriDef[];
  /** "Semua" + kategori, untuk tab layar kategori */
  halaman: PageDef[];
  loading: boolean;
  /** sudah pernah berhasil memuat (membedakan "daftar kosong" dari "belum termuat") */
  siap: boolean;
  segarkan: () => Promise<void>;
};

const Konteks = createContext<Nilai | null>(null);
const INTERVAL_MS = 60_000;

export function KategoriProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<KategoriEventItem[] | null>(null);
  const [loading, setLoading] = useState(true);

  const segarkan = useCallback(async () => {
    try {
      setItems(await fetchKategoriEvent());
    } catch {
      /* server tidak terjangkau: pertahankan daftar terakhir yang berhasil dimuat */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void segarkan();
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') void segarkan();
    }, INTERVAL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void segarkan();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [segarkan]);

  const nilai = useMemo<Nilai>(() => {
    const kategori = items ? keDaftarKategori(items) : [];
    return { kategori, halaman: halamanKategori(kategori), loading, siap: items !== null, segarkan };
  }, [items, loading, segarkan]);

  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function useKategori(): Nilai {
  const ctx = useContext(Konteks);
  if (!ctx) throw new Error('useKategori harus dipakai di dalam <KategoriProvider>.');
  return ctx;
}
