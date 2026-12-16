import { redirect } from "next/navigation";

// Kasir loket tidak lagi memindai tiket (tugas petugas gate). Tautan lama diarahkan ke ringkasan.
export default function OfflineScanRoute() {
  redirect("/admin/offline");
}
