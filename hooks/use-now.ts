import { useEffect, useState } from 'react';

import { serverNow } from '@/utils/api';

/**
 * Waktu "sekarang" (selaras jam server) yang berdetak tiap detik selama `active` true.
 * Hanya untuk tampilan hitung mundur; tidak dipakai untuk menentukan status pesanan.
 */
export function useNow(active: boolean) {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!active) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(serverNow());
    const timer = setInterval(() => setNow(serverNow()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}
