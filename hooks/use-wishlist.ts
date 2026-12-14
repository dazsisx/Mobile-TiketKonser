import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { addToWishlist, fetchWishlistIds, removeFromWishlist } from '@/utils/api';

/**
 * Status hati (wishlist) untuk daftar event di Beranda.
 * Sama dengan perilaku di Jelajah: id dimuat dari `GET /wishlist/ids`, lalu tombol hati
 * menambah/menghapus lewat API dan memperbarui daftar lokal setelah berhasil.
 */
export function useWishlist() {
  const [ids, setIds] = useState<number[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      setIds(await fetchWishlistIds());
    } catch {
      // Gagal memuat status hati tidak menghalangi Beranda; hati tampil kosong.
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void reload();
  }, [reload]));

  const toggle = useCallback(async (eventId: number) => {
    setBusyId(eventId);
    setError('');
    try {
      if (ids.includes(eventId)) {
        await removeFromWishlist(eventId);
        setIds((current) => current.filter((id) => id !== eventId));
      } else {
        await addToWishlist(eventId);
        setIds((current) => [...current, eventId]);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Wishlist gagal diperbarui.');
    } finally {
      setBusyId(null);
    }
  }, [ids]);

  return { ids, busyId, error, toggle, reload };
}
