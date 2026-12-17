/**
 * Klien API Lok-in Mobile (khusus pelanggan).
 * ------------------------------------------------------------
 * Alamat backend dibaca dari .env (hanya variabel EXPO_PUBLIC_*):
 *   EXPO_PUBLIC_API_URL      -> HP fisik / emulator (IP LAN laptop atau URL HTTPS), berakhiran /api
 *   EXPO_PUBLIC_WEB_API_URL  -> build web (mis. http://localhost:5000/api)
 * Tidak ada endpoint admin/petugas di sini; aplikasi ini hanya untuk akun pelanggan.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { clearSession, getStoredToken, saveSession } from '@/utils/session-storage';

// ===== Alamat backend =====

function cleanUrl(value?: string | null) {
  const trimmed = (value ?? '').replace(/\s+/g, '').replace(/\/+$/, '');
  return trimmed || null;
}

/** Saat `expo start`, host laptop sudah diketahui Expo; dipakai bila EXPO_PUBLIC_API_URL kosong. */
function devHostUrl() {
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(':')[0];
  return host ? `http://${host}:5000/api` : null;
}

// Akses `process.env.EXPO_PUBLIC_*` harus ditulis langsung agar Expo bisa menanamnya saat build.
const RAW_API_URL =
  Platform.OS === 'web'
    ? (cleanUrl(process.env.EXPO_PUBLIC_WEB_API_URL) ?? 'http://localhost:5000/api')
    : (cleanUrl(process.env.EXPO_PUBLIC_API_URL) ?? devHostUrl() ?? 'http://localhost:5000/api');

export const API_BASE_URL = /\/api$/.test(RAW_API_URL) ? RAW_API_URL : `${RAW_API_URL}/api`;
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

// ===== Tipe data =====

export type Artis = {
  id: number;
  nama: string;
  bio: string | null;
  foto: string | null;
  genre: string | null;
};

export type KategoriTiket = {
  id: number;
  event_id: number;
  nama_kelas: string;
  harga: string; // DECIMAL dari Sequelize dikirim sebagai string
  kuota: number;
  terjual: number;
  sisa_kuota?: number; // hanya ada di GET /event/:id
  /** Zona pada denah venue: lounge | pit | balkon | sayap | festival. Kosong = ditebak dari nama_kelas. */
  area?: string | null;
};
export type TicketCategory = KategoriTiket;

export type EventItem = {
  id: number;
  nama_event: string;
  deskripsi: string | null;
  tanggal: string; // ISO
  lokasi: string;
  /** Kolom events.kota. Kosong pada event lama: ditebak dari `lokasi` (utils/kota.ts). */
  kota?: string | null;
  poster: string | null;
  /** Kolom gambar alternatif yang kadang dikirim BE pada data event mentah. */
  image_url?: string | null;
  banner?: string | null;
  artis_id: number;
  status: 'draft' | 'aktif' | 'ditutup' | 'selesai';
  /** Label kategori dari tabel kategori_event (dikelola admin). Kosong = belum dikategorikan. */
  kategori_event?: string | null;
  /** Kunci denah venue (arena | stadium | theater | club). Kosong = ditebak dari lokasi. */
  venue_layout?: string | null;
  artis?: Artis;
  kategori_tiket?: KategoriTiket[];
};

export type RefundStatus = 'tunai' | 'menunggu' | 'manual' | 'berhasil';
export type StatusBayar = 'pending' | 'lunas' | 'ditolak' | 'kadaluarsa';

/** Satu lembar tiket. QR hanya ada selama tiket masih "aktif". */
export type TiketPesanan = {
  nomor_urut: number;
  kode?: string;
  status: 'aktif' | 'terpakai' | 'dibatalkan';
  digunakan_pada: string | null;
  qr_code: string | null; // data URL PNG
};

/** Pesanan milik pelanggan (POST /pesanan, GET /pesanan/:id, GET /pesanan/riwayat). */
export type Order = {
  id: number;
  user_id: number;
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
  total_harga: string;
  status_bayar: StatusBayar;
  bukti_bayar: string | null;
  payment_url?: string | null;
  payment_status?: string | null;
  kode_tiket: string | null;
  order_type?: 'online' | 'offline';
  /** Satu QR unik per tiket, terisi setelah lunas (hanya di detail pesanan). */
  tiket?: TiketPesanan[];
  /** ISO batas pembayaran; null bila pesanan tidak (lagi) menunggu pembayaran. */
  batas_bayar?: string | null;
  /** Pesanan lunas yang dibatalkan: status_bayar 'ditolak' + dibatalkan_pada terisi. */
  dibatalkan_pada?: string | null;
  refund_status?: RefundStatus | null;
  refund_jumlah?: string | null;
  refund_pada?: string | null;
  createdAt?: string;
  created_at?: string;
  event?: {
    id: number;
    nama_event: string;
    tanggal: string;
    lokasi: string;
    poster?: string | null;
    image_url?: string | null;
    banner?: string | null;
    status?: EventItem['status'];
    artis?: { nama: string } | null;
  } | null;
  kategori_tiket?: { id?: number; nama_kelas: string; harga: string; area?: string | null } | null;
};
/** Nama lama, tetap diekspor demi kompatibilitas. */
export type PesananRiwayat = Order;

export type AuthUser = {
  id: number;
  nama: string;
  email: string;
  /** Aplikasi ini hanya menerima 'pelanggan'; role lain ditolak di AuthContext. */
  role: string;
  avatar_url?: string | null;
  no_telepon?: string | null;
};
export type AuthData = AuthUser & { token: string };

/** Kontak untuk cek pesanan tamu: tepat salah satu. */
export type CekContact = { email: string } | { no_telepon: string };

/** Satu pesanan hasil cek tamu (POST /pesanan/cek/verifikasi). */
export type CekPembelianResult = {
  id?: number;
  kode_tiket: string | null;
  nama_pembeli: string | null;
  jumlah: number;
  total_harga: string | number;
  status_bayar: StatusBayar;
  bukti_bayar_terunggah?: boolean;
  order_type?: 'online' | 'offline';
  dibuat_pada?: string | null;
  event: { nama_event: string; tanggal: string; lokasi: string } | null;
  kategori: { nama_kelas: string } | null;
  tiket: TiketPesanan[];
};

export type WishlistItem = {
  id: number;
  event_id: number;
  ditambahkan_pada: string;
  event: EventItem;
};

type ApiListResponse<T> = { success: boolean; total?: number; data: T[]; server_time?: string };
type ApiItemResponse<T> = { success: boolean; data: T; message?: string; server_time?: string };
type ApiMessageResponse = { success: boolean; message: string };

// ===== Error & jam server =====

/** Error dari API. status 0 = tidak bisa terhubung ke server. */
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let serverOffset = 0;

/** Waktu sekarang menurut jam server (offset dari `server_time` terakhir). Hanya untuk tampilan hitung mundur. */
export function serverNow() {
  return Date.now() + serverOffset;
}

function syncServerTime(value: unknown) {
  if (typeof value !== 'string') return;
  const ms = new Date(value).getTime();
  if (!Number.isNaN(ms)) serverOffset = ms - Date.now();
}

// ===== Pemanggil HTTP =====

async function request<T>(path: string, init: RequestInit & { json?: unknown; form?: FormData } = {}): Promise<T> {
  const { json, form, headers, ...rest } = init;
  const token = await getStoredToken();

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: {
        Accept: 'application/json',
        ...(form ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers ?? {}),
      },
      body: form ?? (json === undefined ? undefined : JSON.stringify(json)),
    });
  } catch {
    throw new ApiError(`Tidak dapat terhubung ke server (${API_BASE_URL}). Pastikan backend menyala dan alamat di .env benar.`, 0);
  }

  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(body?.message || `Permintaan gagal (status ${res.status})`, res.status);
  }
  syncServerTime(body?.server_time);
  return body as T;
}

/** Lampirkan file ke FormData: di HP berupa {uri,name,type}, di web harus berupa Blob. */
async function appendFile(form: FormData, field: string, uri: string, name: string, type: string) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    form.append(field, blob, name);
  } else {
    form.append(field, { uri, name, type } as unknown as Blob);
  }
}

// ===== Event (publik) =====

/** GET /event */
export async function fetchEvents(): Promise<EventItem[]> {
  const res = await request<ApiListResponse<EventItem>>('/event');
  return res.data;
}

// ===== Kategori acara (master data tabel kategori_event, dikelola admin) =====

export type KategoriEventItem = {
  id: number;
  slug: string;
  label: string;
  kelompok: string;
  ikon: string;
  tagline: string;
  deskripsi: string;
  urutan: number;
  /** jumlah acara dari semua status; layar kategori menghitung sendiri dari acara yang tampil publik */
  jumlah_acara: number;
};

/** GET /event/kategori (publik) — sumber yang sama dengan halaman admin Kategori dan website */
export async function fetchKategoriEvent(): Promise<KategoriEventItem[]> {
  const res = await request<ApiListResponse<KategoriEventItem>>('/event/kategori');
  return res.data;
}

/** GET /event/:id — sudah termasuk kategori_tiket + sisa_kuota */
export async function fetchEventById(id: string | number): Promise<EventItem> {
  const res = await request<ApiItemResponse<EventItem>>(`/event/${id}`);
  return res.data;
}

// ===== Akun pelanggan =====

/** POST /auth/register */
export async function registerUser(payload: { nama: string; email: string; password: string; no_telepon?: string }): Promise<AuthData> {
  const res = await request<ApiItemResponse<AuthData>>('/auth/register', { method: 'POST', json: payload });
  return res.data;
}

/** POST /auth/login */
export async function loginUser(payload: { email: string; password: string }): Promise<AuthData> {
  const res = await request<ApiItemResponse<AuthData>>('/auth/login', { method: 'POST', json: payload });
  return res.data;
}

/** GET /auth/profile */
export async function fetchProfile(): Promise<AuthUser> {
  const res = await request<ApiItemResponse<AuthUser>>('/auth/profile');
  return res.data;
}

/** PUT /auth/profile — ubah nama dan nomor HP */
export async function updateProfile(payload: { nama: string; no_telepon?: string }): Promise<AuthUser> {
  const res = await request<ApiItemResponse<AuthUser>>('/auth/profile', { method: 'PUT', json: payload });
  return res.data;
}

/** POST /auth/avatar (field: avatar) */
export async function uploadAvatar(uri: string, name: string, type: string): Promise<AuthUser> {
  const form = new FormData();
  await appendFile(form, 'avatar', uri, name, type);
  const res = await request<ApiItemResponse<AuthUser>>('/auth/avatar', { method: 'POST', form });
  return res.data;
}

// ===== Lupa kata sandi =====

/** POST /auth/forgot-password — kirim OTP ke email */
export async function forgotPassword(email: string): Promise<ApiMessageResponse> {
  return request<ApiMessageResponse>('/auth/forgot-password', { method: 'POST', json: { email } });
}

/** POST /auth/verify-reset-otp — OTP 6 digit, balasan berisi resetToken */
export async function verifyResetOtp(email: string, otp: string): Promise<{ resetToken: string }> {
  const res = await request<ApiItemResponse<{ resetToken: string }>>('/auth/verify-reset-otp', { method: 'POST', json: { email, otp } });
  return res.data;
}

/** POST /auth/resend-reset-otp */
export async function resendResetOtp(email: string): Promise<ApiMessageResponse> {
  return request<ApiMessageResponse>('/auth/resend-reset-otp', { method: 'POST', json: { email } });
}

/** POST /auth/reset-password */
export async function resetPassword(payload: { email: string; resetToken: string; password: string }): Promise<ApiMessageResponse> {
  return request<ApiMessageResponse>('/auth/reset-password', { method: 'POST', json: payload });
}

// ===== Sesi (disimpan lewat utils/session-storage: SecureStore di HP, localStorage di web) =====

export async function persistAuth(data: AuthData): Promise<void> {
  const { token, ...user } = data;
  await saveSession(token, user);
}

export async function clearAuth(): Promise<void> {
  await clearSession();
}

// ===== Pesanan pelanggan =====

/** POST /pesanan — buat pesanan dan sesi pembayaran Midtrans. Total dihitung server. */
export async function createOrder(payload: { event_id: number; kategori_tiket_id: number; jumlah: number }): Promise<Order> {
  const res = await request<ApiItemResponse<Order>>('/pesanan', { method: 'POST', json: payload });
  return res.data;
}

/** GET /pesanan/:id — detail pesanan milik sendiri (termasuk tiket + QR bila lunas) */
export async function fetchMyOrder(id: string | number): Promise<Order> {
  const res = await request<ApiItemResponse<Order>>(`/pesanan/${id}`);
  return res.data;
}

/** GET /pesanan/riwayat — semua pesanan milik user yang login */
export async function fetchMyOrders(): Promise<Order[]> {
  const res = await request<ApiListResponse<Order>>('/pesanan/riwayat');
  return res.data;
}
export const fetchOrderHistory = fetchMyOrders;

/** POST /pesanan/:id/bayar — unggah bukti pembayaran (field: bukti_bayar) */
export async function uploadPaymentProof(id: number, uri: string, name: string, type: string): Promise<Order> {
  const form = new FormData();
  await appendFile(form, 'bukti_bayar', uri, name, type);
  const res = await request<ApiItemResponse<Order>>(`/pesanan/${id}/bayar`, { method: 'POST', form });
  return res.data;
}

// ===== Cek pesanan tamu (OTP) =====

/** POST /pesanan/cek/kirim-otp — balasan selalu sama (tidak membocorkan kontak terdaftar) */
export async function kirimOtpCekPesanan(contact: CekContact): Promise<{ otp_length: number; berlaku_menit: number }> {
  const res = await request<ApiItemResponse<{ otp_length: number; berlaku_menit: number }>>('/pesanan/cek/kirim-otp', {
    method: 'POST',
    json: contact,
  });
  return res.data;
}

/** POST /pesanan/cek/verifikasi — maks. 20 pesanan, terbaru dulu */
export async function verifikasiOtpCekPesanan(contact: CekContact, otp: string): Promise<CekPembelianResult[]> {
  const res = await request<ApiItemResponse<CekPembelianResult[]>>('/pesanan/cek/verifikasi', {
    method: 'POST',
    json: { ...contact, otp },
  });
  return res.data;
}

// ===== Wishlist =====

/** GET /wishlist — dinormalisasi menjadi daftar event (terbaru dulu) */
export async function fetchWishlist(): Promise<EventItem[]> {
  const res = await request<ApiListResponse<WishlistItem | EventItem>>('/wishlist');
  return res.data.map((row) => ('event' in row && row.event ? row.event : (row as EventItem)));
}

/** GET /wishlist/ids — hanya id event (ringan, untuk status tombol hati) */
export async function fetchWishlistIds(): Promise<number[]> {
  const res = await request<{ success: boolean; data: number[] }>('/wishlist/ids');
  return res.data;
}

/** POST /wishlist (aman dipanggil berulang) */
export async function addToWishlist(eventId: number): Promise<void> {
  await request<ApiMessageResponse>('/wishlist', { method: 'POST', json: { event_id: eventId } });
}

/** DELETE /wishlist/:eventId */
export async function removeFromWishlist(eventId: number): Promise<void> {
  await request<ApiMessageResponse>(`/wishlist/${eventId}`, { method: 'DELETE' });
}

// ===== Helper tampilan =====
// Dihitung manual (tanpa Intl) agar hasilnya sama di web, iOS, dan Android/Hermes.

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function wibParts(iso: string) {
  const date = new Date(new Date(iso).getTime() + 7 * 3600 * 1000);
  return { d: date.getUTCDate(), m: date.getUTCMonth(), y: date.getUTCFullYear(), h: date.getUTCHours(), min: date.getUTCMinutes() };
}

/**
 * Path poster dari multer bisa berupa "uploads\\file.png" (Windows), bukan URL penuh.
 * Digabung ke origin backend dan slash dirapikan. Kosong = null (UI memakai placeholder).
 */
export function getImageUrl(path?: string | null): string | null {
  if (!path) return null;
  if (/^(https?:|data:|file:)/i.test(path)) return path;
  const clean = path.replace(/\\/g, '/').replace(/^\/+/, '');
  return `${API_ORIGIN}/${clean}`;
}

export function formatRupiah(value: number | string): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (Number.isNaN(num)) return 'Rp0';
  return `Rp${Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/** "12 Desember 2026" (WIB) */
export function formatTanggal(iso: string): string {
  const { d, m, y } = wibParts(iso);
  return `${d} ${BULAN[m]} ${y}`;
}

/** "19.00 WIB" */
export function formatJam(iso: string): string {
  const { h, min } = wibParts(iso);
  return `${String(h).padStart(2, '0')}.${String(min).padStart(2, '0')} WIB`;
}

/** Harga tiket termurah dari daftar kelas tiket suatu event */
export function getHargaTermurah(kategoriTiket?: KategoriTiket[]): string {
  if (!kategoriTiket || kategoriTiket.length === 0) return 'Belum tersedia';
  return formatRupiah(Math.min(...kategoriTiket.map((k) => parseFloat(k.harga))));
}
