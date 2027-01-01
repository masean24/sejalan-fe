import type { HasilManual } from "./tipe";

/**
 * Hasil bongkar chat yang ditempel pengguna, disimpan di browser supaya perbandingannya tetap ada setelah halaman dimuat ulang.
 * `kunci` berisi id dan versi rencana, karena angkanya hanya berlaku untuk versi itu. Tidak memuat batas dana pribadi.
 */
export type Tempelan = { kunci: string; hasil: HasilManual };

const KUNCI_TEMPELAN = "sejalan.tempelan";
const MAKS = 8;

export const kunciTempelan = (id: string, versi: number) => `${id}-${versi}`;
const idRencana = (kunci: string) => kunci.slice(0, kunci.lastIndexOf("-"));

/** Simpanan bisa berasal dari website versi lama, jadi bentuknya diperiksa dulu. */
const sah = (x: Partial<Tempelan> | null): x is Tempelan =>
  typeof x?.kunci === "string" && typeof x.hasil?.penawaran?.id === "string" && typeof x.hasil.penawaran.isi_asli === "string" && Array.isArray(x.hasil.penawaran.biaya);

export function bacaTempelan(): Tempelan[] {
  if (typeof window === "undefined") return [];
  try {
    const x: unknown = JSON.parse(localStorage.getItem(KUNCI_TEMPELAN) ?? "[]");
    return Array.isArray(x) ? x.filter(sah) : [];
  } catch {
    return [];
  }
}

export function simpanTempelan(daftar: Tempelan[]) {
  try {
    if (daftar.length) localStorage.setItem(KUNCI_TEMPELAN, JSON.stringify(daftar));
    else localStorage.removeItem(KUNCI_TEMPELAN);
  } catch {
    // abaikan bila storage tidak tersedia
  }
}

/** Vendor yang ditempel ulang menggantikan yang lama. Hasil dari versi rencana sebelumnya dibuang karena tidak akan tampil lagi. */
export function tambahTempelan(lalu: Tempelan[], baru: Tempelan): Tempelan[] {
  const vendor = (x: Tempelan) => `${x.hasil.penawaran.kategori}|${x.hasil.penawaran.vendor_nama}`;
  const lain = lalu.filter((x) => idRencana(x.kunci) !== idRencana(baru.kunci) || (x.kunci === baru.kunci && vendor(x) !== vendor(baru)));
  return [...lain, baru].slice(-MAKS);
}
