import { Platform } from 'react-native';
import { getStoredToken, saveSession, clearSession } from './session-storage';

// HP fisik / emulator: pakai IP LAN laptop. Web (localhost:8081): pakai localhost.
const lanApiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://192.168.0.227:5000/api';
const webApiUrl = process.env.EXPO_PUBLIC_WEB_API_URL ?? 'http://localhost:5000/api';
const configuredApiUrl = Platform.OS === 'web' ? webApiUrl : lanApiUrl;

export const API_BASE_URL = `${configuredApiUrl.replace(/\/+$/, '').replace(/\/api$/, '')}/api`;
const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

export type AuthUser = {
  id: number;
  nama: string;
  email: string;
  role: 'admin' | 'admin_offline' | 'pelanggan';
  avatar_url?: string | null;
  no_telepon?: string | null;
};

export type AuthData = AuthUser & { token: string };

export type TicketCategory = {
  id: number;
  event_id: number;
  nama_kelas: string;
  harga: string;
  kuota: number;
  terjual: number;
  sisa_kuota?: number;
  area?: string | null;
};

export type EventItem = {
  id: number;
  nama_event: string;
  deskripsi: string | null;
  tanggal: string;
  lokasi: string;
  poster: string | null;
  image_url?: string | null;
  banner?: string | null;
  status: 'draft' | 'aktif' | 'ditutup' | 'selesai';
  kategori_event?: string | null;
  kota?: string | null;
  venue_layout?: string | null;
  artis?: {
    id: number;
    nama: string;
    bio?: string | null;
    foto?: string | null;
    genre?: string | null;
  };
  kategori_tiket?: TicketCategory[];
};

export type OrderTicket = {
  nomor_urut: number;
  status: 'aktif' | 'terpakai' | 'dibatalkan';
  digunakan_pada: string | null;
  qr_code: string | null;
};

export type RefundStatus = 'tunai' | 'menunggu' | 'manual' | 'berhasil';

export type Order = {
  id: number;
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
  total_harga: string;
  status_bayar: 'pending' | 'lunas' | 'ditolak' | 'kadaluarsa';
  bukti_bayar: string | null;
  payment_url?: string | null;
  payment_status?: string | null;
  /** ISO; createdAt + masa bayar BE (default 30 mnt). Hanya ada untuk pesanan online pending lewat Midtrans, selain itu null. */
  batas_bayar?: string | null;
  /** Terisi bila pesanan lunas lalu dibatalkan/di-refund; status_bayar saat itu 'ditolak'. */
  dibatalkan_pada?: string | null;
  /** Pengembalian dana pesanan batal: tunai | menunggu | manual | berhasil; null = tidak ada refund. */
  refund_status?: RefundStatus | null;
  refund_jumlah?: string | null;
  refund_pada?: string | null;
  kode_tiket: string | null;
  tiket?: OrderTicket[];
  createdAt?: string;
  created_at?: string;
  event?: Pick<EventItem, 'id' | 'nama_event' | 'tanggal' | 'lokasi' | 'image_url' | 'banner' | 'poster'>;
  kategori_tiket?: Pick<TicketCategory, 'id' | 'nama_kelas' | 'harga'>;
};

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  data: T;
  total?: number;
};

/**
 * Selisih jam server - jam perangkat (ms), diperbarui dari `server_time` yang dikirim BE di /pesanan/riwayat dan
 * /pesanan/:id. Dipakai hanya agar hitung mundur tampil akurat walau jam HP meleset; status tetap dari BE.
 */
let serverClockOffset = 0;
export function serverNow() {
  return Date.now() + serverClockOffset;
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  authenticated = true
): Promise<T> {
  const token = authenticated ? await getStoredToken() : null;
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  } catch (error) {
    // Gagal sebelum ada respons (server mati, alamat salah, tidak ada internet, atau diblokir CORS di web).
    if (__DEV__) console.warn(`[api] ${options.method ?? 'GET'} ${API_BASE_URL}${path} gagal:`, error);
    throw new ApiError(
      `Tidak dapat terhubung ke server (${API_ORIGIN}). Pastikan backend menyala dan alamat API di .env sudah benar, lalu coba lagi.`,
      0
    );
  }

  const body = (await response.json().catch(() => null)) as
    | { success?: boolean; message?: string; data?: T; server_time?: string }
    | null;
  const serverTime = body?.server_time ? new Date(body.server_time).getTime() : Number.NaN;
  if (Number.isFinite(serverTime)) serverClockOffset = serverTime - Date.now();
  if (!response.ok || !body?.success) {
    throw new ApiError(
      body?.message ?? `Permintaan gagal (status ${response.status}).`,
      response.status
    );
  }
  return body.data as T;
}

export async function loginUser(payload: { email: string; password: string }) {
  return request<AuthData>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify(payload) },
    false
  );
}

export async function registerUser(payload: {
  nama: string;
  email: string;
  password: string;
  no_telepon?: string;
}) {
  return request<AuthData>(
    '/auth/register',
    { method: 'POST', body: JSON.stringify(payload) },
    false
  );
}

export async function fetchProfile() {
  return request<AuthUser>('/auth/profile');
}

export async function updateProfile(payload: {
  nama: string;
  no_telepon: string;
  password?: string;
}) {
  return request<AuthUser>('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function uploadAvatar(uri: string, fileName: string, mimeType: string) {
  const fileResponse = await fetch(uri);
  if (!fileResponse.ok) throw new Error('Foto profil gagal dibaca.');

  const formData = new FormData();
  const blob = await fileResponse.blob();
  formData.append('avatar', blob.slice(0, blob.size, mimeType), fileName);
  return request<AuthUser>('/auth/avatar', { method: 'POST', body: formData });
}

/** POST /pesanan/:id/bayar — unggah bukti pembayaran (field: bukti_bayar), sama dengan website. */
export async function uploadPaymentProof(id: number, uri: string, fileName: string, mimeType: string) {
  const fileResponse = await fetch(uri);
  if (!fileResponse.ok) throw new Error('Bukti pembayaran gagal dibaca.');
  const formData = new FormData();
  const blob = await fileResponse.blob();
  formData.append('bukti_bayar', blob.slice(0, blob.size, mimeType), fileName);
  return request<Order>(`/pesanan/${id}/bayar`, { method: 'POST', body: formData });
}

export async function fetchEvents() {
  return request<EventItem[]>('/event');
}

export async function fetchEventById(id: string | number) {
  return request<EventItem>(`/event/${encodeURIComponent(String(id))}`);
}

/** Baris wishlist dari GET /wishlist: event lengkap ada di properti `event` (kontrak sama dengan website). */
type WishlistRow = { id: number; event_id: number; ditambahkan_pada?: string; event?: EventItem | null };

/**
 * GET /wishlist — daftar event yang disimpan, terbaru dulu.
 * Backend mengirim baris wishlist ({ id, event_id, event }); baris dipetakan ke event-nya
 * sehingga `id` hasilnya selalu id event, bukan id baris wishlist. Bentuk lama (event langsung) tetap diterima.
 */
export async function fetchWishlist(): Promise<EventItem[]> {
  const rows = await request<Array<WishlistRow | EventItem>>('/wishlist');
  return rows
    .map((row) => ('event' in row ? (row.event ?? null) : row))
    .filter((event): event is EventItem => event !== null);
}

/** GET /wishlist/ids — hanya id event yang disimpan (ringan, untuk status tombol hati). */
export async function fetchWishlistIds() {
  return request<number[]>('/wishlist/ids');
}

export async function addToWishlist(eventId: number) {
  return request<null>('/wishlist', {
    method: 'POST',
    body: JSON.stringify({ event_id: eventId }),
  });
}

export async function removeFromWishlist(eventId: number) {
  return request<null>(`/wishlist/${eventId}`, { method: 'DELETE' });
}

export async function fetchMyOrders() {
  return request<Order[]>('/pesanan/riwayat');
}

export async function fetchMyOrder(id: string | number) {
  return request<Order>(`/pesanan/${encodeURIComponent(String(id))}`);
}

export async function createOrder(payload: {
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
}) {
  return request<Order>('/pesanan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function forgotPassword(email: string) {
  return request<null>(
    '/auth/forgot-password',
    { method: 'POST', body: JSON.stringify({ email }) },
    false
  );
}

export async function verifyResetOtp(email: string, otp: string) {
  return request<{ resetToken: string }>(
    '/auth/verify-reset-otp',
    { method: 'POST', body: JSON.stringify({ email, otp }) },
    false
  );
}

export async function resendResetOtp(email: string) {
  return request<null>(
    '/auth/resend-reset-otp',
    { method: 'POST', body: JSON.stringify({ email }) },
    false
  );
}

export async function resetPassword(payload: {
  email: string;
  resetToken: string;
  password: string;
}) {
  return request<null>(
    '/auth/reset-password',
    { method: 'POST', body: JSON.stringify(payload) },
    false
  );
}

/* ---------- cek pesanan tanpa login (OTP) ---------- */

export type CekTicket = {
  nomor_urut: number;
  status: 'aktif' | 'terpakai' | 'dibatalkan';
  digunakan_pada: string | null;
  /** data URL PNG; hanya ada untuk tiket yang masih aktif */
  qr_code: string | null;
};

/** Bentuk respons POST /pesanan/cek/verifikasi (BE utils/cekPembelian.js: formatHasilPembelian). */
export type CekPembelianResult = {
  kode_tiket: string | null;
  status_bayar: 'pending' | 'lunas' | 'ditolak' | 'kadaluarsa';
  order_type: 'online' | 'offline';
  jumlah: number;
  total_harga: number;
  dibuat_pada: string | null;
  nama_pembeli: string | null;
  event: { id: number; nama_event: string; tanggal: string; lokasi: string; status: string } | null;
  kategori: { nama_kelas: string; harga: number } | null;
  bukti_bayar_terunggah: boolean;
  tiket: CekTicket[];
};

/** Salah satu: email ATAU no_telepon (BE menolak bila keduanya/tidak ada). */
export type CekContact = { email: string } | { no_telepon: string };

/** POST /pesanan/cek/kirim-otp — OTP 6 digit dikirim ke email pembeli. Balasan selalu sama agar kontak tidak bisa ditebak. */
export async function kirimOtpCekPesanan(contact: CekContact) {
  return request<{ otp_length: number; berlaku_menit: number }>(
    '/pesanan/cek/kirim-otp',
    { method: 'POST', body: JSON.stringify(contact) },
    false
  );
}

/** POST /pesanan/cek/verifikasi — OTP sekali pakai; berhasil = daftar pesanan milik kontak tersebut (maks. 20). */
export async function verifikasiOtpCekPesanan(contact: CekContact, otp: string) {
  return request<CekPembelianResult[]>(
    '/pesanan/cek/verifikasi',
    { method: 'POST', body: JSON.stringify({ ...contact, otp }) },
    false
  );
}

export function getImageUrl(path?: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_ORIGIN}/${path.replace(/\\/g, '/').replace(/^\/+/, '')}`;
}

export function formatRupiah(value: number | string) {
  const number = typeof value === 'string' ? Number.parseFloat(value) : value;
  return `Rp${(Number.isFinite(number) ? Math.round(number) : 0).toLocaleString('id-ID')}`;
}

export function formatTanggal(value: string) {
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatJam(value: string) {
  return `${new Date(value).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })} WIB`;
}

export function getHargaTermurah(categories?: TicketCategory[]) {
  if (!categories?.length) return 'Belum tersedia';
  return formatRupiah(Math.min(...categories.map((category) => Number(category.harga))));
}

export async function persistAuth(data: AuthData) {
  if (data.role !== 'pelanggan') throw new Error('Aplikasi ini hanya untuk akun pelanggan.');
  const { token, ...user } = data;
  await saveSession(token, { ...user, role: 'pelanggan' });
}

export async function clearAuth() {
  await clearSession();
}