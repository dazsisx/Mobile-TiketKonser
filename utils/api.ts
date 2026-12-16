/**
 * API client terpusat buat komunikasi ke backend Tiket Konser.
 * ------------------------------------------------------------
 * WAJIB: buat file .env.local di root project FE, isi:
 *   NEXT_PUBLIC_API_URL=http://localhost:5000/api
 * (sesuaikan port dengan PORT yang dipakai backend kamu — ingat app.js
 * backend default PORT=3000, SAMA kayak port default Next.js. Ubah salah
 * satu, misal set PORT=5000 di .env backend, biar gak tabrakan.)
 */

export const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/?$/, "") ??
  "http://localhost:5000";

export const API_BASE_URL = `${API_ORIGIN}/api`;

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
  sisa_kuota?: number; // cuma ada di response GET /event/:id
  /** Zona pada denah venue: lounge | pit | balkon | sayap | festival. Kosong = ditebak dari kata kunci nama_kelas. */
  area?: string | null;
};

export type PesananAdmin = {
  id: number;
  user_id: number;
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
  total_harga: string;
  status_bayar: "pending" | "lunas" | "ditolak" | "kadaluarsa";
  bukti_bayar: string | null;
  kode_tiket: string | null;
  // Sequelize (underscored: true) mengirim createdAt; created_at dijaga sebagai cadangan.
  createdAt?: string;
  created_at?: string;
  order_type?: "online" | "offline";
  user?: { id: number | null; nama: string | null; email: string | null; no_telepon?: string | null };
  event?: { id: number; nama_event: string; tanggal: string; lokasi?: string };
  kategori_tiket?: { nama_kelas: string; harga: string; area?: string | null };
  /** Petugas loket yang mencatat transaksi offline (null untuk pesanan online). */
  petugas?: { id: number; nama: string } | null;
  /** Pembayaran: ID order Midtrans (kosong = pembayaran manual lama). */
  gateway_order_id?: string | null;
  /** Siapa yang menyetujui/menolak pembayaran secara manual, kapan, dan catatannya. */
  verifikator?: { id: number; nama: string } | null;
  diverifikasi_pada?: string | null;
  catatan_verifikasi?: string | null;
  /** Pembatalan (void/refund): terisi bila pesanan dibatalkan. */
  dibatalkan_pada?: string | null;
  alasan_batal?: string | null;
  pembatal?: { id: number; nama: string } | null;
  /** Pengembalian dana: tunai | menunggu | manual | berhasil (kosong = tidak ada refund). */
  refund_status?: RefundStatus | null;
  refund_jumlah?: string | null;
  refund_pada?: string | null;
  refund_ref?: string | null;
  refund_catatan?: string | null;
  pengembali?: { id: number; nama: string } | null;
};

export type RefundStatus = "tunai" | "menunggu" | "manual" | "berhasil";

export type Notifikasi = {
  id: number;
  user_id: number;
  jenis: string;
  judul: string;
  pesan: string;
  link: string | null;
  pesanan_id: number | null;
  dibaca: boolean;
  created_at: string;
  updated_at: string;
  pesanan?: {
    id: number;
    total_harga: string;
    event: {
      id: number;
      nama_event: string;
      poster: string | null;
    };
  };
};

export type NotifikasiResponse = {
  success: boolean;
  data: Notifikasi[];
  total: number;
  limit: number;
  offset: number;
};

export type EventItem = {
  id: number;
  nama_event: string;
  deskripsi: string | null;
  tanggal: string; // ISO date string
  lokasi: string;
  /** Kota tempat acara (kolom events.kota). Kosong pada event lama: FE menebaknya dari `lokasi` (utils/kota.ts). */
  kota?: string | null;
  poster: string | null;
  artis_id: number;
    status: "draft" | "aktif" | "ditutup" | "selesai";
  /** Jenis event untuk halaman kategori (lihat utils/kategori.ts, mis. "Konser", "Stand-up Comedy"). Kosong = belum dikategorikan. */
  kategori_event?: string | null;
  /** Kunci denah venue (arena | stadium | theater | club). Kosong = ditebak dari lokasi. */
  venue_layout?: string | null;
  artis?: Artis;
  kategori_tiket?: KategoriTiket[];
};

export type AdminDashboard = {
  ringkasan: {
    total_pelanggan: number;
    total_artis: number;
    total_event: number;
    event_buka: number;
    event_tutup: number;
    total_pesanan: number;
    pesanan_pending: number;
    pesanan_lunas: number;
    pesanan_ditolak: number;
    total_tiket_terjual: number;
    total_pendapatan: number;
    total_pesanan_offline?: number;
    pendapatan_offline?: number;
    /** Pesanan batal yang dananya belum selesai dikembalikan (refund menunggu/manual). */
    refund_tertunda?: number;
  };
  top_event: Array<EventItem & {
    kategori_tiket?: Array<Pick<KategoriTiket, "nama_kelas" | "kuota" | "terjual">>;
  }>;
  pesanan_menunggu_verifikasi: Array<{
    id: number;
    jumlah: number;
    total_harga: string;
    status_bayar: string;
    user?: { nama: string; email: string };
    event?: { nama_event: string };
    kategori_tiket?: { nama_kelas: string };
  }>;
};

/** Satu lembar tiket (tabel `tiket` di BE). QR hanya ada selama tiket masih "aktif". */
export type TiketPesanan = {
  nomor_urut: number;
  kode?: string; // kode tiket per lembar (tidak dikirim di endpoint publik)
  status: "aktif" | "terpakai" | "dibatalkan";
  digunakan_pada: string | null;
  qr_code: string | null; // data URL PNG
};

/** Transaksi penjualan offline (GET/POST /api/offline/pesanan). */
export type PesananOffline = {
  id: number;
  user_id: number | null;
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
  total_harga: string;
  status_bayar: "pending" | "lunas" | "ditolak" | "kadaluarsa";
  kode_tiket: string | null;
  qr_code: string | null; // LAMA (tidak lagi diisi BE) — pakai `tiket`
  tiket?: TiketPesanan[]; // satu QR unik per tiket (POST & GET detail)
  order_type: "online" | "offline";
  nama_pembeli: string | null;
  no_telepon_pembeli: string | null;
  email_pembeli: string | null;
  dibuat_oleh: number | null;
  /** tunai | midtrans. null/undefined = transaksi lama (dianggap tunai). */
  metode_bayar?: MetodeBayarOffline | null;
  /** Halaman bayar Midtrans (hanya saat menunggu pembayaran). */
  payment_url?: string | null;
  /** QR (data URL PNG) dari payment_url, dibuat backend; hanya saat menunggu pembayaran Midtrans. */
  payment_qr?: string | null;
  /** Pembatalan (void): status_bayar jadi "ditolak" dan dibatalkan_pada terisi. */
  dibatalkan_oleh?: number | null;
  dibatalkan_pada?: string | null;
  alasan_batal?: string | null;
  /** true = e-tiket terkirim, false = gagal kirim, null = tidak ada email. Hanya ada di respons transaksi/status. */
  email_terkirim?: boolean | null;
  /** true = permintaan yang sama diulang; backend mengembalikan transaksi yang sudah ada (tidak membuat baru). */
  diulang?: boolean;
  /** Hanya di respons pembatalan transaksi Midtrans yang sudah lunas: dana harus dikembalikan manual. */
  perlu_refund_manual?: boolean;
  // Sequelize (underscored: true) mengirim createdAt; created_at dijaga sebagai cadangan.
  createdAt?: string;
  created_at?: string;
  user?: { id: number | null; nama: string | null; email: string | null; no_telepon?: string | null };
  event?: { id: number; nama_event: string; tanggal: string; lokasi: string };
  kategori_tiket?: { id: number; nama_kelas: string; harga: string; area?: string | null };
  petugas?: { id: number; nama: string } | null;
};

export type MetodeBayarOffline = "tunai" | "midtrans";

export type RekapMetode = { transaksi: number; tiket: number; pendapatan: number };

/** GET /api/offline/dashboard */
export type OfflineDashboard = {
  ringkasan: {
    penjualan_hari_ini: number;
    tiket_terjual_hari_ini: number;
    total_transaksi_offline: number;
    pendapatan_hari_ini: number;
    dibatalkan_hari_ini: number;
    menunggu_pembayaran: number;
  };
  /** Rekap kas hari ini per metode (transaksi lunas saja). */
  rekap_metode_hari_ini: Record<MetodeBayarOffline, RekapMetode>;
  transaksi_terbaru: PesananOffline[];
};

export type AuthUser = {
  id: number;
  nama: string;
  email: string;
  role: "admin" | "admin_offline" | "petugas_gate" | "pelanggan";
  avatar_url?: string | null;
};

type AuthData = AuthUser & { token: string };

type ApiListResponse<T> = { success: boolean; total: number; data: T[] };
type ApiItemResponse<T> = { success: boolean; data: T; message?: string };
type ApiMessageResponse = { success: boolean; message: string };
type ApiDataResponse<T> = { success: boolean; message: string; data: T };

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || `Request gagal (status ${res.status})`);
  }

  return res.json();
}

async function apiFetchForm<T>(path: string, method: "POST" | "PUT", body: FormData): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body,
    cache: "no-store",
  });

  if (!res.ok) {
    const responseBody = await res.json().catch(() => null);
    throw new Error(responseBody?.message || `Request gagal (status ${res.status})`);
  }

  return res.json();
}

/** GET /api/event — semua event */
export async function fetchEvents(): Promise<EventItem[]> {
  const res = await apiFetch<ApiListResponse<EventItem>>("/event");
  return res.data;
}

/** GET /api/event/:id — detail satu event (sudah termasuk kategori_tiket + sisa_kuota) */
export async function fetchEventById(id: string | number): Promise<EventItem> {
  const res = await apiFetch<ApiItemResponse<EventItem>>(`/event/${id}`);
  return res.data;
}

/** GET /api/dashboard — ringkasan operasional admin */
export async function fetchAdminDashboard(): Promise<AdminDashboard> {
  const res = await apiFetch<ApiItemResponse<AdminDashboard>>("/dashboard");
  return res.data;
}

export async function fetchArtists(): Promise<Artis[]> {
  const res = await apiFetch<ApiListResponse<Artis>>("/artis");
  return res.data;
}

export async function saveAdminArtist(id: number | null, body: FormData): Promise<Artis> {
  const path = id === null ? "/artis" : `/artis/${id}`;
  const method = id === null ? "POST" : "PUT";
  const res = await apiFetchForm<ApiItemResponse<Artis>>(path, method, body);
  return res.data;
}

export async function deleteAdminArtist(id: number): Promise<void> {
  await apiFetch<ApiMessageResponse>(`/artis/${id}`, { method: "DELETE" });
}

export async function fetchAdminOrders(): Promise<PesananAdmin[]> {
  const res = await apiFetch<ApiListResponse<PesananAdmin>>("/pesanan");
  return res.data;
}

export async function saveAdminEvent(id: number | null, body: FormData): Promise<EventItem> {
  const path = id === null ? "/event" : `/event/${id}`;
  const method = id === null ? "POST" : "PUT";
  const res = await apiFetchForm<ApiItemResponse<EventItem>>(path, method, body);
  return res.data;
}

export async function deleteAdminEvent(id: number): Promise<void> {
  await apiFetch<ApiMessageResponse>(`/event/${id}`, { method: "DELETE" });
}

export async function setAdminEventStatus(id: number, status: "buka" | "tutup"): Promise<EventItem> {
  const action = status === "buka" ? "buka" : "tutup";
  const res = await apiFetch<ApiItemResponse<EventItem>>(`/event/${id}/${action}`, { method: "PATCH" });
  return res.data;
}

export async function saveTicketCategory(
  eventId: number,
  categoryId: number | null,
  payload: { nama_kelas: string; harga: number; kuota: number; area?: string }
): Promise<KategoriTiket> {
  const path = categoryId === null ? "/kategori-tiket" : `/kategori-tiket/${categoryId}`;
  const method = categoryId === null ? "POST" : "PUT";
  const body = categoryId === null ? { event_id: eventId, ...payload } : payload;
  const res = await apiFetch<ApiItemResponse<KategoriTiket>>(path, {
    method,
    body: JSON.stringify(body),
  });
  return res.data;
}

export async function deleteTicketCategory(id: number): Promise<void> {
  await apiFetch<ApiMessageResponse>(`/kategori-tiket/${id}`, { method: "DELETE" });
}

export async function verifyAdminOrder(id: number, action: "setujui" | "tolak", catatan?: string): Promise<PesananAdmin> {
  const res = await apiFetch<ApiItemResponse<PesananAdmin>>(`/pesanan/${id}/verifikasi`, {
    method: "PATCH",
    body: JSON.stringify({ aksi: action, ...(catatan ? { catatan } : {}) }),
  });
  return res.data;
}

/** POST /api/pesanan/:id/refund — batalkan + refund pesanan online lunas. Tanpa `alasan` = coba ulang refund yang masih "menunggu". */
export async function refundAdminOrder(id: number, alasan?: string): Promise<{ message: string; data: PesananAdmin }> {
  const res = await apiFetch<ApiDataResponse<PesananAdmin>>(`/pesanan/${id}/refund`, {
    method: "POST",
    body: JSON.stringify(alasan ? { alasan } : {}),
  });
  return { message: res.message, data: res.data };
}

/** POST /api/pesanan/:id/refund/selesai — tandai refund menunggu/manual sudah selesai (dana sudah dikembalikan). */
export async function markRefundDone(id: number, referensi: string, catatan?: string): Promise<PesananAdmin> {
  const res = await apiFetch<ApiDataResponse<PesananAdmin>>(`/pesanan/${id}/refund/selesai`, {
    method: "POST",
    body: JSON.stringify({ referensi, ...(catatan ? { catatan } : {}) }),
  });
  return res.data;
}

// ===== Admin utama: akun, log aktivitas, laporan semua kanal (/api/admin/*) =====

export type AkunRole = "admin" | "admin_offline" | "petugas_gate" | "pelanggan";

export type AkunAdmin = {
  id: number;
  nama: string;
  email: string;
  no_telepon: string | null;
  role: AkunRole;
  aktif: boolean;
  terakhir_login_pada: string | null;
  dibuat_pada: string;
  jumlah_pesanan?: number;
  total_belanja?: number;
  jumlah_transaksi_offline?: number;
  shift_terbuka_id?: number;
  jumlah_event_ditugaskan?: number;
};

export type AkunListResponse = {
  success: boolean;
  total: number;
  page: number;
  limit: number;
  total_halaman: number;
  ringkasan: { pelanggan: number; petugas_aktif: number; petugas_nonaktif: number; gate_aktif?: number; gate_nonaktif?: number; admin: number };
  data: AkunAdmin[];
};

export type AkunFilter = { role?: "petugas" | "gate" | "pelanggan" | "admin"; status?: "aktif" | "nonaktif"; q?: string; page?: number; limit?: number };

export async function fetchAkun(filter: AkunFilter = {}): Promise<AkunListResponse> {
  return apiFetch<AkunListResponse>(`/admin/akun${toQuery({ ...filter })}`);
}

export type AkunPetugasInput = { nama: string; email: string; no_telepon?: string; password?: string; role?: "admin_offline" | "petugas_gate" };

/** `password_sementara` hanya ada bila password dibuatkan sistem; tampilkan sekali. */
export async function createPetugasAccount(input: AkunPetugasInput): Promise<{ data: AkunAdmin; password_sementara?: string }> {
  const res = await apiFetch<{ data: AkunAdmin; password_sementara?: string }>("/admin/akun", { method: "POST", body: JSON.stringify(input) });
  return { data: res.data, password_sementara: res.password_sementara };
}

export async function updatePetugasAccount(id: number, input: Partial<Omit<AkunPetugasInput, "password">>): Promise<AkunAdmin> {
  const res = await apiFetch<ApiItemResponse<AkunAdmin>>(`/admin/akun/${id}`, { method: "PATCH", body: JSON.stringify(input) });
  return res.data;
}

export async function deactivateAccount(id: number, alasan: string): Promise<AkunAdmin> {
  const res = await apiFetch<ApiItemResponse<AkunAdmin>>(`/admin/akun/${id}/nonaktifkan`, { method: "POST", body: JSON.stringify({ alasan }) });
  return res.data;
}

export async function activateAccount(id: number): Promise<AkunAdmin> {
  const res = await apiFetch<ApiItemResponse<AkunAdmin>>(`/admin/akun/${id}/aktifkan`, { method: "POST", body: JSON.stringify({}) });
  return res.data;
}

export async function resetPetugasPassword(id: number, password?: string): Promise<{ data: AkunAdmin; password_sementara?: string }> {
  const res = await apiFetch<{ data: AkunAdmin; password_sementara?: string }>(`/admin/akun/${id}/reset-password`, {
    method: "POST",
    body: JSON.stringify(password ? { password } : {}),
  });
  return { data: res.data, password_sementara: res.password_sementara };
}

export type AuditEntry = {
  id: number;
  waktu: string;
  user_id: number | null;
  user_nama: string | null;
  user_role: string | null;
  aksi: string;
  entitas: string;
  entitas_id: number | null;
  ringkasan: string;
  sebelum: Record<string, unknown> | null;
  sesudah: Record<string, unknown> | null;
  ip: string | null;
};

export type AuditFilter = { entitas?: string; aksi?: string; user_id?: number | string; dari?: string; sampai?: string; q?: string; page?: number; limit?: number };

export type AuditListResponse = { success: boolean; total: number; page: number; limit: number; total_halaman: number; data: AuditEntry[] };

export async function fetchAudit(filter: AuditFilter = {}): Promise<AuditListResponse> {
  return apiFetch<AuditListResponse>(`/admin/audit${toQuery({ ...filter })}`);
}

export type SalesReportFilter = { dari?: string; sampai?: string; event_id?: number | string; channel?: "semua" | "online" | "offline" };

export type SalesReport = {
  periode: { dari: string | null; sampai: string | null; zona: string };
  filter: { channel: string; event_id: number | null };
  total: LaporanBaris;
  per_kanal: (LaporanBaris & { kanal: "online" | "offline" })[];
  per_metode: (LaporanBaris & { metode: "tunai" | "midtrans" | "transfer_manual" })[];
  per_event: (LaporanBaris & { event_id: number; nama_event: string })[];
  per_kategori: (LaporanBaris & { event_id: number; nama_event: string; kategori_tiket_id: number; nama_kelas: string })[];
  per_hari: (LaporanBaris & { tanggal: string; pendapatan_online: number; pendapatan_offline: number })[];
  /** Pesanan yang dibuat pada periode lalu dibatalkan (tidak masuk pendapatan). */
  dibatalkan: LaporanBaris;
  /** Uang yang dikembalikan pada periode (menurut waktu pembatalan), per status refund. */
  refund: LaporanBaris & { per_status: (LaporanBaris & { status: RefundStatus })[]; belum_selesai: number };
};

export async function fetchSalesReport(filter: SalesReportFilter = {}): Promise<SalesReport> {
  const res = await apiFetch<ApiItemResponse<SalesReport>>(`/admin/laporan${toQuery({ ...filter })}`);
  return res.data;
}

/** GET /api/admin/laporan/csv — jenis "penjualan" (pesanan lunas) atau "refund". */
export async function downloadSalesReportCsv(
  filter: SalesReportFilter = {},
  jenis: "penjualan" | "refund" = "penjualan"
): Promise<{ blob: Blob; filename: string }> {
  const token = getToken();
  const res = await fetch(`${API_BASE_URL}/admin/laporan/csv${toQuery({ ...filter, jenis })}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || `Request gagal (status ${res.status})`);
  }
  const disposition = res.headers.get("content-disposition") ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? `laporan-${jenis}.csv`;
  return { blob: await res.blob(), filename };
}

// ===== Admin Offline (/api/offline/*, role admin_offline atau admin) =====

export async function fetchOfflineDashboard(): Promise<OfflineDashboard> {
  const res = await apiFetch<ApiItemResponse<OfflineDashboard>>("/offline/dashboard");
  return res.data;
}

export type OfflineOrderFilter = {
  q?: string;
  event_id?: number | string;
  /** semua | lunas | pending | dibatalkan | kadaluarsa (void hanya muncul di "dibatalkan") */
  status?: string;
  metode?: MetodeBayarOffline | "";
  /** YYYY-MM-DD, menurut WIB */
  dari?: string;
  sampai?: string;
  /** Hanya berlaku untuk admin. */
  petugas_id?: number | string;
};

/** Susun query string dari objek; nilai kosong/undefined dilewati. */
function toQuery(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value) !== "") sp.set(key, String(value));
  });
  const text = sp.toString();
  return text ? `?${text}` : "";
}

/** GET /api/offline/pesanan?page&limit&... — paging + filter dikerjakan server (limit maksimal 200). */
export async function fetchOfflineOrdersPage(page = 1, limit = 200, filter: OfflineOrderFilter = {}) {
  return apiFetch<{
    success: boolean;
    total: number;
    page: number;
    limit: number;
    total_halaman?: number;
    data: PesananOffline[];
  }>(`/offline/pesanan${toQuery({ page, limit, ...filter })}`);
}

/** Ambil seluruh transaksi offline (semua halaman), urut terbaru dulu. */
export async function fetchAllOfflineOrders(): Promise<PesananOffline[]> {
  const limit = 200;
  const byId = new Map<number, PesananOffline>();
  let page = 1;
  let total = 0;
  do {
    const res = await fetchOfflineOrdersPage(page, limit);
    total = res.total;
    if (!res.data.length) break;
    // Map: transaksi baru di tengah paging bisa menggeser offset dan menduplikasi baris.
    res.data.forEach((order) => byId.set(order.id, order));
    page += 1;
  } while (byId.size < total && page <= 50);
  return Array.from(byId.values());
}

/** GET /api/offline/pesanan/:id — detail transaksi, termasuk tiket per lembar beserta QR-nya. */
export async function fetchOfflineOrder(id: number): Promise<PesananOffline> {
  const res = await apiFetch<ApiItemResponse<PesananOffline>>(`/offline/pesanan/${id}`);
  return res.data;
}

/**
 * POST /api/offline/pesanan
 * - tunai   : langsung lunas, tiket terbit.
 * - midtrans: status "pending" + payment_qr; tiket terbit setelah pembeli membayar (lihat checkOfflineOrderStatus).
 * `idempotencyKey` mencegah transaksi ganda kalau permintaan yang sama terkirim ulang.
 */
export async function createOfflineOrder(
  payload: {
    event_id: number;
    kategori_tiket_id: number;
    jumlah: number;
    nama_pembeli: string;
    no_telepon?: string;
    email?: string;
    metode_bayar?: MetodeBayarOffline;
  },
  idempotencyKey?: string
): Promise<PesananOffline> {
  const res = await apiFetch<ApiDataResponse<PesananOffline>>("/offline/pesanan", {
    method: "POST",
    body: JSON.stringify(payload),
    ...(idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : {}),
  });
  return res.data;
}

/** GET /api/offline/pesanan/:id/status — cek status pembayaran Midtrans (backend menanyakan ke Midtrans). */
export async function checkOfflineOrderStatus(id: number): Promise<PesananOffline> {
  const res = await apiFetch<ApiItemResponse<PesananOffline>>(`/offline/pesanan/${id}/status`);
  return res.data;
}

/** POST /api/offline/pesanan/:id/batal — void transaksi: stok kembali, tiket dibatalkan. */
export async function cancelOfflineOrder(id: number, alasan: string): Promise<PesananOffline> {
  const res = await apiFetch<ApiDataResponse<PesananOffline>>(`/offline/pesanan/${id}/batal`, {
    method: "POST",
    body: JSON.stringify({ alasan }),
  });
  return res.data;
}

/** GET /api/offline/event — event yang boleh dijual petugas ini (sesuai penugasan; admin: semua). */
export async function fetchOfflineEvents(): Promise<EventItem[]> {
  const res = await apiFetch<ApiListResponse<EventItem>>("/offline/event");
  return res.data;
}

// ----- Laporan offline (agregasi di server) -----

export type LaporanBaris = { transaksi: number; tiket: number; pendapatan: number };

export type OfflineReportFilter = {
  dari?: string;
  sampai?: string;
  event_id?: number | string;
  /** Hanya admin; petugas otomatis dibatasi ke dirinya. */
  petugas_id?: number | string;
};

/** GET /api/offline/laporan */
export type OfflineReport = {
  periode: { dari: string | null; sampai: string | null; zona: string };
  filter: { event_id: number | null; petugas_id: number | null };
  total: LaporanBaris;
  per_metode: (LaporanBaris & { metode: MetodeBayarOffline })[];
  per_event: (LaporanBaris & { event_id: number; nama_event: string })[];
  per_kategori: (LaporanBaris & {
    event_id: number;
    nama_event: string;
    kategori_tiket_id: number;
    nama_kelas: string;
  })[];
  per_petugas: (LaporanBaris & { petugas_id: number | null; nama: string })[];
  per_hari: (LaporanBaris & { tanggal: string })[];
  /** Transaksi yang dibuat pada periode itu lalu dibatalkan (tidak masuk pendapatan). */
  dibatalkan: LaporanBaris;
};

export async function fetchOfflineReport(filter: OfflineReportFilter = {}): Promise<OfflineReport> {
  const res = await apiFetch<ApiItemResponse<OfflineReport>>(`/offline/laporan${toQuery({ ...filter })}`);
  return res.data;
}

/** GET /api/offline/laporan/csv — unduh CSV dari server (hanya transaksi lunas). Mengembalikan blob + nama file. */
export async function downloadOfflineReportCsv(
  filter: OfflineReportFilter = {}
): Promise<{ blob: Blob; filename: string }> {
  const token = getToken();
  const res = await fetch(`${API_BASE_URL}/offline/laporan/csv${toQuery({ ...filter })}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || `Request gagal (status ${res.status})`);
  }
  const disposition = res.headers.get("content-disposition") ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? "laporan-penjualan-offline.csv";
  return { blob: await res.blob(), filename };
}

// ----- Shift kasir -----

export type ShiftRincian = {
  tunai: {
    transaksi: number;
    tiket: number;
    kas_awal: number;
    /** Penjualan tunai yang dibuat selama shift (termasuk yang kemudian dibatalkan). */
    penjualan: number;
    pembatalan: { transaksi: number; nilai: number };
    /** kas_awal + penjualan - pembatalan = uang yang seharusnya ada di laci. */
    seharusnya: number;
  };
  midtrans: { transaksi: number; tiket: number; pendapatan: number; menunggu: number };
};

export type ShiftKasir = {
  id: number;
  user_id: number;
  petugas: { id: number; nama: string } | null;
  status: "terbuka" | "ditutup";
  dibuka_pada: string;
  ditutup_pada: string | null;
  kas_awal: number;
  kas_tunai_sistem: number | null;
  kas_tunai_hitung: number | null;
  /** hitung - sistem: negatif = uang kurang, positif = uang lebih. */
  selisih: number | null;
  catatan: string | null;
  /** true = petugas tidak menghitung uang fisik; hitung = sistem dan selisih 0 diisi otomatis. */
  hitung_otomatis: boolean;
  rincian?: ShiftRincian;
  perbedaan_hitung_ulang?: number;
};

export type ShiftListResponse = {
  success: boolean;
  total: number;
  page: number;
  limit: number;
  total_halaman: number;
  ringkasan: {
    jumlah_shift: number;
    shift_terbuka: number;
    shift_berselisih: number;
    shift_otomatis: number;
    total_kurang: number;
    total_lebih: number;
  };
  data: ShiftKasir[];
};

/** GET /api/offline/shift/saat-ini */
export async function fetchCurrentShift(): Promise<{ shift: ShiftKasir | null; shift_wajib: boolean }> {
  const res = await apiFetch<ApiItemResponse<{ shift: ShiftKasir | null; shift_wajib: boolean }>>(
    "/offline/shift/saat-ini"
  );
  return res.data;
}

/** POST /api/offline/shift/buka */
export async function openShift(kasAwal: number): Promise<ShiftKasir> {
  const res = await apiFetch<ApiDataResponse<ShiftKasir>>("/offline/shift/buka", {
    method: "POST",
    body: JSON.stringify({ kas_awal: kasAwal }),
  });
  return res.data;
}

/** POST /api/offline/shift/:id/tutup — mengembalikan shift + pesan hasil (mis. selisih kurang/lebih). */
export async function closeShift(
  id: number,
  body: { kas_tunai_hitung?: number; catatan?: string }
): Promise<{ shift: ShiftKasir; message: string }> {
  const res = await apiFetch<ApiDataResponse<ShiftKasir>>(`/offline/shift/${id}/tutup`, {
    method: "POST",
    body: JSON.stringify(body),
  });
  return { shift: res.data, message: res.message };
}

/** GET /api/offline/shift — petugas: miliknya; admin: semua (user_id opsional). dari/sampai = tanggal dibuka (WIB). */
export async function fetchShifts(
  params: { page?: number; limit?: number; status?: "terbuka" | "ditutup" | ""; user_id?: number | string; dari?: string; sampai?: string } = {}
): Promise<ShiftListResponse> {
  return apiFetch<ShiftListResponse>(`/offline/shift${toQuery({ ...params })}`);
}

/** GET /api/offline/shift/:id — detail + rincian kas. */
export async function fetchShiftDetail(id: number): Promise<ShiftKasir> {
  const res = await apiFetch<ApiItemResponse<ShiftKasir>>(`/offline/shift/${id}`);
  return res.data;
}

// ----- Penugasan petugas loket ke event (khusus admin) -----

export type PetugasLoket = { id: number; nama: string; email: string };

export type PenugasanEvent = {
  event: { id: number; nama_event: string; tanggal: string; status: string };
  petugas: {
    user_id: number;
    nama: string | null;
    email: string | null;
    role: string | null;
    ditugaskan_oleh: string | null;
    dibuat_pada: string;
  }[];
  mode_tanpa_petugas: "terbuka" | "tertutup";
  /** true = belum ada petugas dan modenya "terbuka": semua petugas loket boleh menjual event ini. */
  terbuka_untuk_semua: boolean;
};

/** GET /api/offline/petugas — semua akun admin_offline (pilihan penugasan). */
export async function fetchPetugasLoket(): Promise<PetugasLoket[]> {
  const res = await apiFetch<ApiListResponse<PetugasLoket>>("/offline/petugas");
  return res.data;
}

/** GET /api/offline/penugasan — jumlah petugas per event. */
export async function fetchPenugasanSummary(): Promise<{
  mode_tanpa_petugas: "terbuka" | "tertutup";
  data: { event_id: number; jumlah_petugas: number }[];
}> {
  return apiFetch("/offline/penugasan");
}

/** GET /api/offline/event/:id/petugas */
export async function fetchEventPetugas(eventId: number): Promise<PenugasanEvent> {
  const res = await apiFetch<ApiItemResponse<PenugasanEvent>>(`/offline/event/${eventId}/petugas`);
  return res.data;
}

/** POST /api/offline/event/:id/petugas */
export async function addEventPetugas(eventId: number, userId: number): Promise<PenugasanEvent> {
  const res = await apiFetch<ApiDataResponse<PenugasanEvent>>(`/offline/event/${eventId}/petugas`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
  return res.data;
}

/**
 * DELETE /api/offline/event/:id/petugas/:userId
 * Mencabut petugas TERAKHIR membuat event terbuka untuk semua petugas loket, jadi backend meminta konfirmasi
 * (error dengan pesan "petugas terakhir"); kirim konfirmasi=true setelah admin menyetujui.
 */
export async function removeEventPetugas(
  eventId: number,
  userId: number,
  konfirmasi = false
): Promise<PenugasanEvent> {
  const res = await apiFetch<ApiDataResponse<PenugasanEvent>>(
    `/offline/event/${eventId}/petugas/${userId}${konfirmasi ? "?konfirmasi=1" : ""}`,
    { method: "DELETE" }
  );
  return res.data;
}

/** POST /api/auth/register — daftar akun pelanggan baru */
export async function registerUser(payload: {
  nama: string;
  email: string;
  password: string;
  no_telepon?: string;
}): Promise<AuthData> {
  const res = await apiFetch<ApiItemResponse<AuthData>>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

/** POST /api/auth/login — login admin & pelanggan */
export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthData> {
  const res = await apiFetch<ApiItemResponse<AuthData>>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

/** GET /api/auth/profile — profil user yang sedang login (butuh token) */
export async function fetchProfile(): Promise<AuthUser> {
  const res = await apiFetch<ApiItemResponse<AuthUser>>("/auth/profile");
  return res.data;
}

/** POST /api/auth/avatar — unggah avatar ke Supabase Storage */
export async function uploadAvatar(file: File): Promise<AuthUser> {
  const token = getToken();
  const formData = new FormData();
  formData.append("avatar", file);

  const res = await fetch(`${API_BASE_URL}/auth/avatar`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message || `Upload avatar gagal (status ${res.status})`);
  }

  const body = (await res.json()) as ApiItemResponse<AuthUser>;
  return body.data;
}

// ===== Forgot Password Flow =====

/** POST /api/auth/forgot-password — kirim kode OTP ke email */
export async function forgotPassword(payload: {
  email: string;
}): Promise<ApiMessageResponse> {
  return apiFetch<ApiMessageResponse>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** POST /api/auth/verify-reset-otp — verifikasi 6 digit OTP, dapat resetToken */
export async function verifyResetOtp(payload: {
  email: string;
  otp: string;
}): Promise<{ resetToken: string }> {
  const res = await apiFetch<ApiDataResponse<{ resetToken: string }>>(
    "/auth/verify-reset-otp",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return res.data;
}

/** POST /api/auth/resend-reset-otp — kirim ulang kode OTP */
export async function resendResetOtp(payload: {
  email: string;
}): Promise<ApiMessageResponse> {
  return apiFetch<ApiMessageResponse>("/auth/resend-reset-otp", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** POST /api/auth/reset-password — set kata sandi baru pakai resetToken */
export async function resetPassword(payload: {
  email: string;
  resetToken: string;
  password: string;
}): Promise<ApiMessageResponse> {
  return apiFetch<ApiMessageResponse>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ===== Penyimpanan sesi login per-tab =====
const TOKEN_KEY = "drstar_token";
const USER_KEY = "drstar_user";

/**
 * Simpan token + data user dalam sessionStorage milik tab aktif.
 * Browser membagikan localStorage ke seluruh tab pada origin yang sama, sehingga
 * localStorage tidak aman untuk pengujian multi-role. sessionStorage bertahan
 * saat refresh namun terisolasi antar-tab dan tidak menyimpan kata sandi.
 * `remember` dipertahankan demi kompatibilitas pemanggil lama.
 */
export function saveAuth(data: AuthData, _remember: boolean = false): void {
  if (typeof window === "undefined") return;
  void _remember; // Kompatibilitas API lama; sesi web kini sengaja selalu per-tab.
  const { token, ...user } = data;
  window.sessionStorage.setItem(TOKEN_KEY, token);
  window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function updateStoredUser(user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

/** Ambil token JWT yang tersimpan (null kalau belum login / di server) */
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(TOKEN_KEY);
}

/** Ambil data user yang sedang login */
export function getCurrentUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

/** Cek cepat apakah user sedang login */
export function isLoggedIn(): boolean {
  return getToken() !== null;
}

/** Hapus sesi tab aktif saja; tab browser lain tetap tidak terpengaruh. */
export function logout(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(TOKEN_KEY);
  window.sessionStorage.removeItem(USER_KEY);
}

/**
 * Backend nyimpen path poster dari multer (mis. "uploads\\1699-file.png" di
 * Windows), bukan URL penuh. Helper ini gabungin ke origin backend + rapiin
 * slash-nya. Kalau posternya kosong, return null (dipakai buat fallback ke
 * placeholder di UI).
 */
export function getImageUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const clean = path.replace(/\\/g, "/").replace(/^\/+/, "");
  return `${API_ORIGIN}/${clean}`;
}

export function formatRupiah(value: number | string): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (Number.isNaN(num)) return "Rp0";
  return `Rp${Math.round(num).toLocaleString("id-ID")}`;
}

export function formatTanggal(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function formatJam(iso: string): string {
  return (
    new Date(iso).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }) + " WIB"
  );
}

/** Harga tiket termurah dari daftar kategori tiket suatu event */
export function getHargaTermurah(kategoriTiket?: KategoriTiket[]): string {
  if (!kategoriTiket || kategoriTiket.length === 0) return "Belum tersedia";
  const min = Math.min(...kategoriTiket.map((k) => parseFloat(k.harga)));
  return formatRupiah(min);
}

// ===== Pesanan pelanggan (alur beli tiket online) =====

/** Pesanan milik pelanggan (POST /api/pesanan, GET /api/pesanan/:id). */
export type PesananSaya = {
  id: number;
  user_id: number;
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
  total_harga: string;
  status_bayar: "pending" | "lunas" | "ditolak" | "kadaluarsa";
  bukti_bayar: string | null;
  payment_url?: string | null;
  payment_status?: string | null;
  kode_tiket: string | null;
  qr_code: string | null; // LAMA (tidak lagi diisi BE) — pakai `tiket`
  tiket?: TiketPesanan[]; // satu QR unik per tiket, terisi setelah lunas
  /** ISO waktu batas pembayaran; null jika pesanan tidak (lagi) menunggu pembayaran. */
  batas_bayar?: string | null;
  createdAt?: string;
  created_at?: string;
  // Di detail pesanan, event datang mentah dari BE: kolomnya image_url / banner, bukan poster
  event?: {
    id: number;
    nama_event: string;
    tanggal: string;
    lokasi: string;
    image_url?: string | null;
    banner?: string | null;
  };
  kategori_tiket?: { id: number; nama_kelas: string; harga: string };
};

/** POST /api/pesanan — buat pesanan dan sesi pembayaran Midtrans. Total dihitung server. */
export async function createOrder(payload: {
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
}): Promise<PesananSaya> {
  const res = await apiFetch<ApiDataResponse<PesananSaya>>("/pesanan", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.data;
}

/** GET /api/pesanan/:id — detail pesanan milik sendiri */
export async function fetchMyOrder(id: string | number): Promise<PesananSaya> {
  const res = await apiFetch<ApiItemResponse<PesananSaya>>(`/pesanan/${id}`);
  return res.data;
}

/** POST /api/pesanan/:id/bayar — unggah bukti pembayaran (field: bukti_bayar) */
export async function uploadPaymentProof(id: number, file: File): Promise<PesananSaya> {
  const body = new FormData();
  body.append("bukti_bayar", file);
  const res = await apiFetchForm<ApiDataResponse<PesananSaya>>(`/pesanan/${id}/bayar`, "POST", body);
  return res.data;
}

// ===== Validasi tiket (pemindai, role admin / petugas_gate) =====

export type HasilValidasiTiket = {
  success: boolean;
  hasil: "valid" | "tidak_valid" | "belum_lunas" | "dibatalkan" | "sudah_digunakan" | "bukan_hari_event";
  message: string;
  data?: {
    nomor_urut: number;
    dari: number;
    status: "aktif" | "terpakai" | "dibatalkan";
    digunakan_pada: string | null;
    kode_booking: string | null;
    nama_pembeli: string | null;
    order_type: "online" | "offline";
    event: { nama_event: string; tanggal: string; lokasi: string } | null;
    kategori: string | null;
  };
};

/**
 * POST /api/tiket/validasi — BE yang memutuskan valid/tidaknya QR.
 * mode "cek" hanya melihat, mode "gunakan" menandai tiket terpakai (atomik di BE).
 * Hasil bisnis (valid, sudah_digunakan, tidak_valid, ...) dikembalikan sebagai objek,
 * walau HTTP status-nya 404/409. Error jaringan atau 401/403/500 dilempar sebagai Error.
 */
export async function validateTicket(qr: string, mode: "cek" | "gunakan"): Promise<HasilValidasiTiket> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/tiket/validasi`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ qr, mode }),
      cache: "no-store",
    });
  } catch {
    throw new Error("Tidak dapat terhubung ke server. Coba lagi.");
  }

  const body = await res.json().catch(() => null);
  if (body && typeof body.hasil === "string") return body as HasilValidasiTiket;
  throw new Error(body?.message || `Request gagal (status ${res.status})`);
}

// ===== Wishlist pelanggan (/api/wishlist, role pelanggan) =====

/** Satu baris wishlist beserta data event lengkap (poster, artis, kategori tiket). */
export type WishlistItem = {
  id: number;
  event_id: number;
  ditambahkan_pada: string;
  event: EventItem;
};

/** GET /api/wishlist — wishlist milik user yang login, terbaru dulu */
export async function fetchWishlist(): Promise<WishlistItem[]> {
  const res = await apiFetch<ApiListResponse<WishlistItem>>("/wishlist");
  return res.data;
}

/** GET /api/wishlist/ids — hanya id event yang disimpan (ringan, buat status tombol hati) */
export async function fetchWishlistIds(): Promise<number[]> {
  const res = await apiFetch<{ success: boolean; data: number[] }>("/wishlist/ids");
  return res.data;
}

/** POST /api/wishlist — simpan event ke wishlist (aman dipanggil berulang) */
export async function addToWishlist(eventId: number): Promise<void> {
  await apiFetch<ApiMessageResponse>("/wishlist", {
    method: "POST",
    body: JSON.stringify({ event_id: eventId }),
  });
}

/** DELETE /api/wishlist/:eventId — hapus event dari wishlist */
export async function removeFromWishlist(eventId: number): Promise<void> {
  await apiFetch<ApiMessageResponse>(`/wishlist/${eventId}`, { method: "DELETE" });
}

// ===== Histori pembelian pelanggan (GET /api/pesanan/riwayat) =====

/** Satu pesanan di daftar histori. Detail tiket + QR diambil terpisah lewat fetchMyOrder. */
export type PesananRiwayat = {
  id: number;
  user_id: number;
  event_id: number;
  kategori_tiket_id: number;
  jumlah: number;
  total_harga: string;
  status_bayar: "pending" | "lunas" | "ditolak" | "kadaluarsa";
  bukti_bayar: string | null;
  payment_url?: string | null;
  payment_status?: string | null;
  kode_tiket: string | null;
  order_type?: "online" | "offline";
  /** ISO waktu batas pembayaran; null jika pesanan tidak (lagi) menunggu pembayaran. */
  batas_bayar?: string | null;
  /** Terisi bila pesanan sudah lunas lalu dibatalkan/di-refund (status_bayar jadi "ditolak"). */
  dibatalkan_pada?: string | null;
  refund_status?: RefundStatus | null;
  createdAt?: string;
  created_at?: string;
  event?: {
    id: number;
    nama_event: string;
    tanggal: string;
    lokasi: string;
    image_url?: string | null;
    status?: EventItem["status"];
    artis?: { nama: string } | null;
  } | null;
  kategori_tiket?: { nama_kelas: string; harga: string } | null;
};

/** GET /api/pesanan/riwayat — semua pesanan milik user yang login (BE memfilter per user) */
export async function fetchOrderHistory(): Promise<PesananRiwayat[]> {
  const res = await apiFetch<ApiListResponse<PesananRiwayat>>("/pesanan/riwayat");
  return res.data;
}

// ===== NOTIFIKASI =====

/**
 * Ambil daftar notifikasi user
 */
export const fetchNotifikasi = async (token: string, params?: { limit?: number; offset?: number; belum_dibaca?: boolean }): Promise<NotifikasiResponse> => {
  const query = new URLSearchParams();
  if (params?.limit) query.set("limit", params.limit.toString());
  if (params?.offset) query.set("offset", params.offset.toString());
  if (params?.belum_dibaca) query.set("belum_dibaca", "true");

  const res = await fetch(`${API_BASE_URL}/notifikasi?${query.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Gagal mengambil notifikasi");
  return res.json();
};

/**
 * Hitung notifikasi belum dibaca
 */
export const fetchNotifikasiCount = async (token: string): Promise<{ success: boolean; count: number }> => {
  const res = await fetch(`${API_BASE_URL}/notifikasi/count`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Gagal menghitung notifikasi");
  return res.json();
};

/**
 * Tandai satu notifikasi sebagai sudah dibaca
 */
export const tandaiNotifikasiBaca = async (token: string, id: number): Promise<{ success: boolean }> => {
  const res = await fetch(`${API_BASE_URL}/notifikasi/${id}/baca`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Gagal menandai notifikasi");
  return res.json();
};

/**
 * Tandai semua notifikasi sebagai sudah dibaca
 */
export const tandaiSemuaNotifikasiBaca = async (token: string): Promise<{ success: boolean }> => {
  const res = await fetch(`${API_BASE_URL}/notifikasi/baca-semua`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Gagal menandai semua notifikasi");
  return res.json();
};

/**
 * Subscribe SSE dengan Authorization header (EventSource native tidak mendukung
 * header Bearer). Stream otomatis berhenti saat pemanggil memanggil cleanup.
 */
export function subscribeNotificationStream(
  token: string,
  onNotification: (notification: Notifikasi) => void,
  onError?: (error: Error) => void
): () => void {
  const controller = new AbortController();
  void (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/notifikasi/stream`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error("Koneksi notifikasi real-time gagal.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (!controller.signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() ?? "";
        for (const block of blocks) {
          const event = /^event:\s*(.+)$/m.exec(block)?.[1]?.trim();
          const payload = /^data:\s*(.+)$/m.exec(block)?.[1];
          if (event !== "notification" || !payload) continue;
          try {
            onNotification(JSON.parse(payload) as Notifikasi);
          } catch {
            // Abaikan payload stream yang tidak lengkap/rusak tanpa menghentikan stream.
          }
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) onError?.(error instanceof Error ? error : new Error("Koneksi notifikasi terputus."));
    }
  })();
  return () => controller.abort();
}
