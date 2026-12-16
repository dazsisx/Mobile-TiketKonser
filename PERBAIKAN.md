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

# Redesain Wishlist & Pesanan (ringkas, gaya mobile)

- Hero besar (judul raksasa, stempel, 3 kotak statistik) diganti header kecil + satu baris ringkasan.
- Filter jadi chip satu baris yang menempel di atas saat scroll (Wishlist: Semua / Bisa dibeli; Pesanan: per status, ada jumlahnya). Pencarian Pesanan lebih ramping.
- Kartu tiket besar diganti kartu horizontal: poster kecil + judul 2 baris + tanggal/lokasi 1 baris + harga dan satu tombol aksi (Beli tiket / Bayar / Lihat tiket).
- Logika data, countdown bayar, refund, dan polling tidak diubah.
- File baru: `components/ui/list-kit.tsx`. Diubah: `app/(tabs)/wishlist.tsx`, `app/(tabs)/orders.tsx`, `utils/format.ts` (formatTanggalSingkat).

# Ikon kategori Beranda

- `components/home/category-chips.tsx`: ikon diganti ke MaterialCommunityIcons (microphone-variant, firework, guitar-electric, guitar-acoustic, emoticon-lol-outline, heart-multiple, drama-masks, trophy, palette, presentation, image-frame, silverware-fork-knife, shape-plus).
- Lingkaran gelap diganti kotak membulat pastel, ikon berwarna pekat dari keluarga warna tema kategori, efek pegas saat disentuh, dan prop opsional `activeSlug` untuk cincin emas kategori terpilih. "Stand-up Comedy" dipendekkan jadi "Stand-up" di label.

# Denah venue 3D: alur pilih zona disamakan dengan website

- Scene 3D (`utils/venue3d/*`) di FE dan Mobile identik; yang beda hanya alurnya. Sebelumnya mobile langsung masuk first-person.
- `scripts/venue3d/webview-entry.ts`: pesan baru `pick` (zona diketuk) dan `focus` (sorot zona dari chip). Bundel WebView dibangun ulang (`node scripts/venue3d/build.mjs`) -> `assets/venue3d/venue3d-html.ts`.
- `components/events/venue-map-3d.tsx`: prop `onPickZone`, handle `focusZone`.
- `components/events/venue-explorer.tsx`: ketuk zona di denah atau chip = zona disorot + panel kelas tiket (Pilih) + tombol "Lihat dari sini (first-person)"; "Kembali ke denah" saat first-person; tombol Tutup; chip aktif diberi cincin teal.
