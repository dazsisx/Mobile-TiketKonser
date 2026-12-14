# Progres Pengembangan Mobile DR Star / Lokin

Status: **Tahap 0-5 selesai.** Audit profil artis selesai (tidak ada fitur pelanggan di FE, tidak dibuat).
Backend dan FE tidak diubah; keduanya hanya dipakai sebagai referensi kontrak.

## Tahap 0 - Baseline (sebelumnya)
TypeScript dan lint diperbaiki; `components/ui/floating-tab-bar.tsx` diperbaiki.

## Tahap 1 - Wishlist (sebelumnya)
`fetchWishlist()` dinormalisasi, `fetchWishlistIds()` ditambahkan (`GET /wishlist/ids`), status hati di Jelajah dan detail event memakainya.
Tidak diubah ulang di sesi ini.

## Tahap 2 - Filter dan urutan Jelajah
**Temuan FE:** FE hanya memfilter kota (`utils/kota.ts`, `FilterMenus.tsx`) dan mengurutkan (terdekat/termurah/terlaris/terbaru) **di klien** dari hasil `GET /event`. FE tidak punya filter tanggal atau harga. Maka Mobile juga memfilter di klien dari daftar event yang sudah dimuat (tanpa request tambahan); filter tanggal dan harga dihitung dari `event.tanggal` dan `kategori_tiket[].harga`.

Fitur: bottom sheet "Filter & urutkan" (urutan, kota, tanggal: preset + 6 bulan ke depan, rentang harga: preset + input Min/Maks), tombol Terapkan/Reset, lencana jumlah filter aktif, chip filter aktif yang bisa dihapus satu per satu, reset semua, empty state yang tahu ada filter. Pencarian (`?q=` dari bilah bawah) dan genre berjalan bersama filter.

Aturan: kota = `event.kota` (kolom BE) dengan tebakan dari `lokasi` seperti FE; tanggal menurut WIB; harga cocok bila ada kelas tiket dalam rentang; "Terbaru" = id terbesar (sama dengan FE, tidak ada tanggal dibuat di data event); "Terpopuler" = total `terjual`; "Harga terendah" = harga kelas termurah.

File: baru `utils/jelajah.ts`, `utils/kota.ts` (port FE), `components/events/filter-sheet.tsx`; diubah `app/(tabs)/explore.tsx`, `utils/api.ts` (`EventItem.kota`).
Endpoint: `GET /event`, `GET /wishlist/ids`.

## Tahap 3 - Halaman kategori
Rute baru `app/kategori/[slug].tsx` (terdaftar di `app/_layout.tsx`). Daftar 12 kategori + "Semua", slug, label, tagline, tema warna, dan aturan `kategoriOf()` diport dari FE `utils/kategori.ts` (`utils/kategori.ts`). Fitur: tab kategori dengan jumlah, hero bertema dengan statistik (acara, kelas tiket, harga mulai), pencarian, filter kota, urutan, kartu event dengan kelas tiket, loading/error/empty, pull-to-refresh. Parameter `kota` dan `q` didukung seperti FE. Hanya event publik (aktif/ditutup).
Pintu masuk: bagian "Kategori" di Beranda dan tombol "Telusuri kategori" di Jelajah.
Endpoint: `GET /event`.

## Tahap 4 - Cek pesanan tamu (OTP)
**Kontrak BE terverifikasi** (`routes/pesananRoutes.js`, `controllers/pesananController.js`, `utils/otp.js`, `middleware/pembelianRateLimit.js`):
- `POST /pesanan/cek/kirim-otp` body `{ email }` **atau** `{ no_telepon }` (tepat salah satu). Balasan selalu sama (tidak membocorkan kontak terdaftar): `data: { otp_length: 6, berlaku_menit: 10 }`. OTP dikirim ke email; bila lewat nomor HP, ke email yang tersimpan pada pesanan.
- `POST /pesanan/cek/verifikasi` body `{ email|no_telepon, otp }` -> `data: [pesanan...]` (maks. 20, terbaru dulu).
- OTP 6 digit, berlaku 10 menit, sekali pakai, maks. 5 percobaan per kode (setelah itu 429 "minta kode baru").
- Rate limit: kirim OTP 5x/15 mnt per IP dan 3x/15 mnt per kontak; verifikasi gagal 10x/15 mnt per IP. Pesan error BE ditampilkan apa adanya.
- Validasi: email regex dan <=150 karakter; nomor HP dinormalkan (0812/62812/+62812/812) dan 9-15 digit. Validasi yang sama dijalankan di klien sebelum request.
**Catatan:** komponen FE `components/pembelian/email` dan `nomor` memakai kontrak lama (kode booking, fungsi `cekPembelian` yang sudah tidak ada); yang aktif di FE adalah `guest-lookup.tsx`. Mobile mengikuti BE.

Keamanan: OTP hanya di state layar (tidak disimpan ke storage/log), dikosongkan setelah dipakai atau gagal; hasil pesanan hanya tampil setelah verifikasi sukses dan dibuang dari memori saat "Cek pesanan lain". Tidak ada OTP buatan klien.
Fitur: toggle Email/Nomor HP, kirim ulang dengan jeda 60 dtk, ganti kontak, loading, pesan error, kartu hasil (status, rincian, QR per tiket untuk pesanan lunas).
Keterbatasan BE: respons cek tamu tidak memuat `dibatalkan_pada`/`refund_status`, sehingga pesanan batal tampil sebagai "Ditolak atau dibatalkan" di jalur tamu (info refund lengkap ada di jalur login).
File: baru `app/(auth)/cek-pesanan.tsx`, `components/pembelian/hasil-cek.tsx`; diubah `utils/api.ts`, `app/(auth)/welcome.tsx` (tautan "Cek pesanan tanpa login").

## Tahap 5 - Countdown, pembatalan, refund
**Kontrak BE terverifikasi:**
- `batas_bayar`: ISO, `createdAt + ONLINE_PAYMENT_EXPIRY_MINUTES` (default 30 mnt); hanya ada untuk pesanan online, `pending`, tanpa bukti bayar, punya `payment_url` (Midtrans); selain itu `null`. Dikirim di `GET /pesanan/riwayat` dan `GET /pesanan/:id` bersama `server_time`.
- Kedaluwarsa: BE menutup pesanan (status `kadaluarsa`) saat dibaca setelah batas + toleransi 1 menit, dan lewat sweeper tiap menit.
- `status_bayar`: `pending | lunas | ditolak | kadaluarsa`. Pesanan lunas yang dibatalkan: `status_bayar = 'ditolak'` + `dibatalkan_pada` terisi (konvensi `services/refundService.js`).
- `refund_status`: `tunai` (tunai di loket), `menunggu` (diminta ke gateway, belum terkonfirmasi), `manual` (admin mengembalikan dana lewat cara lain), `berhasil` (dana kembali). `refund_jumlah` dan `refund_pada` ikut dikirim ke pelanggan; catatan/ref internal dibuang BE.
Implementasi: hitung mundur dari `batas_bayar` memakai jam server (offset dari `server_time`) hanya untuk tampilan; saat nol, status **tidak** diubah lokal: tampil "memeriksa status", tombol bayar disembunyikan, dan polling dipercepat (5 dtk) sampai BE melaporkan status baru. Status "Dibatalkan" ditampilkan sebagai kunci tersendiri (berbeda dari FE yang menggabungkannya dengan "Ditolak" agar filter jelas); kartu refund memakai teks per `refund_status` tanpa janji waktu. Status di riwayat dan detail memakai fungsi yang sama (`statusOf`).
File: diubah `utils/format.ts`, `utils/api.ts`, `app/(tabs)/orders.tsx`, `app/pembelian/[id].tsx`; baru `hooks/use-now.ts`.
Endpoint: `GET /pesanan/riwayat`, `GET /pesanan/:id`.

## Audit profil artis
FE tidak punya halaman/bagian profil artis untuk pelanggan: tidak ada rute `app/artis`; artis hanya muncul di admin (`app/admin/artists`) dan sebagai bio singkat di detail event. Backend memang punya `GET /artis` dan `GET /artis/:id`, tetapi tidak dipakai pelanggan di FE. Sesuai instruksi, fitur ini tidak dibuat.

## Hasil pengujian
Dijalankan sungguhan pada akhir pekerjaan, dari ZIP yang diekstrak ke folder terpisah:
- `npm ci`: berhasil (841 paket).
- `npx tsc --noEmit`: lulus, 0 error.
- `npx expo lint`: lulus, 0 error/peringatan.
Hal yang tidak dijalankan: aplikasi di emulator/perangkat dan terhadap backend nyata (lihat bagian di bawah).

## Belum diuji manual (butuh backend aktif / perangkat)
- Seluruh alur terhadap backend nyata: filter/sort, kategori, kirim & verifikasi OTP (butuh SMTP BE), hitung mundur dan penutupan otomatis, tampilan refund.
- Tampilan pada perangkat fisik/emulator iOS & Android (hanya diperiksa lewat tsc dan lint).
- Rendering bottom sheet (Modal) dan keyboard pada perangkat.
- `npx expo install --check` (butuh jaringan ke registry Expo); tidak ada dependency baru ditambahkan.

## Tahap berikutnya (usulan)
Uji manual end to end dengan backend; bila diinginkan, BE dapat mengirim `dibatalkan_pada`/`refund_status` di respons cek tamu (tidak diubah sesuai batasan).

## Pembaruan: logo Lok-in dan pesan error jaringan
- Logo diganti ke logo Lok-in dari FE (`public/logo-lok-in-transparent.svg`), dirender ke PNG: `assets/images/logo-lok-in.png` (penuh) dan `logo-mark.png` (hanya pin, untuk badge bulat). `BrandLogo` punya `variant="full" | "mark"`. Ikon aplikasi, ikon adaptif Android, favicon, dan splash (`app.json`) ikut diperbarui; `logobaru.png` dihapus. Teks merek "DR Star" menjadi "Lok-in" (sesuai FE).
- Error "Failed to fetch" saat login berarti backend tidak terjangkau (di web: `http://localhost:5000/api` menolak koneksi). Pesannya kini jelas dan menyebut alamat yang dipakai. Penyebab aslinya: backend belum dijalankan / alamat `.env` salah, bukan bug aplikasi.

## Pembaruan: latar poster bergerak di layar Welcome
`components/auth/poster-marquee.tsx`: poster event asli dari `GET /event` (tanpa login) bergulir miring (-9 derajat), baris bergantian kiri/kanan, loop tanpa sambungan (Reanimated, UI thread), dengan overlay hijau tua agar teks terbaca. Berhenti saat layar tidak fokus. Tanpa poster dari server/gagal muat, komponen tidak menampilkan apa pun (latar hijau + balon seperti sebelumnya). Diperiksa visual pada build web (data uji hanya di skrip pengecekan, bukan di aplikasi); belum diuji di perangkat Android/iOS.

## Pembaruan: tab bar menutupi konten, tab Jelajah
- `hooks/use-tab-bar-space.ts` + `TAB_BAR_FOOTPRINT` (floating-tab-bar): padding bawah layar tab = inset bawah + tinggi tab bar + 24, dipakai di Beranda, Jelajah, Pesanan, Wishlist, dan Profil, sehingga tombol Keluar dan konten terbawah tidak tertutup.
- Tab "Jelajah" kini membuka halaman Semua Kategori (`/kategori/semua`). Hasil pencarian/filter lengkap (`explore`) tetap dibuka lewat kolom cari di bar, genre di Beranda, dan tombol "Lihat semua".

## Pembaruan: redesain Beranda (pola aplikasi mobile)
Beranda (`app/(tabs)/index.tsx`) disusun ulang agar konten event terlihat tanpa banyak scroll. Urutan: header (logo, wishlist, avatar, sapaan satu baris, kolom cari pill) -> chip kategori -> carousel promo -> Event Teratas (rail, bernomor) -> Event Terbaru (daftar vertikal) -> Minggu Ini (acara aktif 7 hari ke depan) -> Cari per Kota -> Untuk Kamu (rail).
- Kolom cari mengirim `?q=` ke `/(tabs)/cari`; chip kategori membuka `/kategori/[slug]`; chip kota membuka `/kategori/semua?kota=<slug>`.
- Tombol hati di kartu memakai hook baru `hooks/use-wishlist.ts` (`GET /wishlist/ids`, `POST /wishlist`, `DELETE /wishlist/:id`), sama dengan perilaku di Jelajah.
- Baru: `components/home/` (`home-header`, `category-chips`, `section-header`, `event-tiles` [RailCard, ListRow], `city-chips`). Diubah: `components/events/home-banner.tsx` (kini carousel kartu pendek dengan titik indikator; prop baru `contentWidth`).
- `PosterCard`, `SectionTitle`, `Ribbon` tidak diubah (masih dipakai layar lain). Logika data (fetch, urutan Teratas/Terbaru, refresh, error) tetap.
- Diperiksa: tsc dan lint tanpa error/peringatan pada file baru; tampilan diperiksa pada build web dengan data contoh (lebar 360 dan 390). Belum diuji di perangkat/emulator dan backend nyata.

## Pembaruan: Jelajah (desain asli, disesuaikan untuk ponsel) dan tab bar tanpa search
- `components/ui/floating-tab-bar.tsx`: tombol dan kolom cari dihapus; bar hanya 4 tab (Beranda, Jelajah, Pesanan, Profil) dan disembunyikan selagi keyboard terbuka.
- `app/(tabs)/explore.tsx` tetap memakai desain asli (latar bertema per kategori, hero, kartu tiket, transisi tirai) dengan penyesuaian ponsel: tab kategori jadi satu baris ringkas (nama + jumlah) dan menempel di atas saat menggulir; hero lebih kecil (tanpa paragraf blurb, statistik lebih kecil); dua baris pill urutan diganti tombol "Urutkan" yang membuka bottom sheet; kartu acara lebih kompak; tombol hati wishlist di poster (`hooks/use-wishlist.ts`).
- Beranda membuka Jelajah lewat `router.navigate('/(tabs)/explore', { slug, kota, q, ts })`: chip kategori (`slug`), chip kota (`kota`), kolom cari (`q`), dan "Lihat semua". `ts` memaksa Jelajah mengganti filter lama; pindah kategori dari Beranda memutar tirai.
- Tidak lagi dipakai (file dibiarkan): `app/(tabs)/cari.tsx` (hasil cari kini di Jelajah) dan rute `kategori/[slug]` lama.
