# Perbaikan 16 Des 2026

- `utils/api.ts` ditulis ulang khusus pelanggan (versi web/admin yang tertimpa dibuang). Isinya: event, auth, profil, lupa sandi, pesanan, cek pesanan tamu (OTP), wishlist.
  - Alamat backend: web -> `EXPO_PUBLIC_WEB_API_URL`, HP -> `EXPO_PUBLIC_API_URL` (fallback: host laptop dari Expo, port 5000).
  - Sesi lewat `utils/session-storage.ts` (SecureStore di HP, localStorage di web).
  - `formatRupiah/formatTanggal/formatJam` dihitung manual (tanpa Intl) supaya sama di web, iOS, Android.
  - ASUMSI yang perlu dites: `updateProfile` memakai `PUT /auth/profile` (nama, no_telepon).
- Dihapus (file web yang nyasar): `components/auth/login.tsx`, `components/profile/ProfileContent.tsx`, `components/ui/VenueExplorer.tsx`, `components/ui/VenueMap3D.tsx`.
- `session-storage.ts`: role tidak lagi memuat nilai admin.
- `utils/avatars.ts`, `app/(tabs)/profile.tsx`: perbaikan tipe. `category-curtain.tsx`: import tak terpakai.
- `.env`: spasi di URL dihapus; IP disamakan dengan `.env.example` (192.168.1.11, ganti sesuai IP laptop).
- Hasil: `tsc --noEmit` 0 error, `expo lint` 0 error/0 warning, `expo export --platform web` berhasil.
