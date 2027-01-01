import type { Kategori, OpsiVendor, PesanVendor, Rencana, SaluranPesan, Vendor } from "./tipe";

/** Aturan halaman Pesan: vendor mana yang boleh dipilih, lewat saluran apa, dan kapan pilihannya tampil. */

export type AlasanTanpaEmail = "contoh" | "pasangan" | "server";

/** Backend baru menolak email saat pesannya dikirim, yaitu setelah kedua calon menyetujui draf. Jadi alasannya diberitahukan di depan. */
export function alasanTanpaEmail({ modeNyata, pasanganGabung, emailAktif }: { modeNyata: boolean; pasanganGabung: boolean; emailAktif: boolean | null }): AlasanTanpaEmail | null {
  if (!modeNyata) return "contoh";
  if (emailAktif === false) return "server";
  return pasanganGabung ? null : "pasangan";
}

const EMAIL_MATI: Record<AlasanTanpaEmail, { singkat: string; lengkap: string }> = {
  contoh: { singkat: "khusus rencana nyata", lengkap: "Email hanya bisa dikirim dari rencana nyata. Ganti salurannya ke portal vendor atau vendor simulasi." },
  pasangan: { singkat: "setelah pasangan bergabung", lengkap: "Email baru bisa dikirim setelah pasanganmu bergabung dari perangkatnya sendiri." },
  server: { singkat: "belum aktif", lengkap: "Server belum bisa mengirim email. Ganti salurannya ke portal vendor." },
};
export const keteranganEmail = (alasan: AlasanTanpaEmail) => EMAIL_MATI[alasan].lengkap;

/** Vendor simulasi tidak ditawarkan di Mode Nyata, karena balasannya bukan dari vendor sungguhan. */
export function pilihanSaluran(modeNyata: boolean, tanpaEmail: AlasanTanpaEmail | null): { nilai: SaluranPesan; label: string; mati?: boolean }[] {
  return [
    ...(modeNyata ? [] : [{ nilai: "simulasi" as const, label: "Vendor simulasi, langsung dibalas" }]),
    { nilai: "portal_vendor", label: "Portal vendor, dibalas dari tab atau HP lain" },
    { nilai: "email_resend", label: tanpaEmail ? `Email vendor (${EMAIL_MATI[tanpaEmail].singkat})` : "Email vendor", mati: tanpaEmail !== null },
  ];
}

/**
 * Nomor vendor untuk draf yang diubah. Backend membalas sebagai vendor dengan nomor itu, jadi nomor lama tidak boleh
 * ikut saat nama atau salurannya diganti. Vendor simulasi yang dikenal tetap memakai nomornya sendiri.
 */
export function vendorIdDraf(lama: PesanVendor | undefined, baru: { vendor_nama_bebas: string; saluran: SaluranPesan }, vendor: Vendor[]): string | undefined {
  const namaLama = lama?.vendor_nama_bebas ?? vendor.find((v) => v.id === lama?.vendor_id)?.nama;
  if (lama && namaLama === baru.vendor_nama_bebas && (lama.saluran ?? "simulasi") === baru.saluran) return lama.vendor_id ?? undefined;
  return baru.saluran === "simulasi" ? vendor.find((v) => v.nama === baru.vendor_nama_bebas)?.id : undefined;
}

/** Permintaan yang ditolak belum mengubah apa pun, jadi pilihannya tampil lagi. Saat sambungan putus, agen mungkin masih bekerja. */
export function keadaanPilihVendor(k: { menulis: boolean; adaOpsi: boolean; sibuk: string | null; galatAgen: string | null; agenTerputus: boolean }) {
  const pilihSendiri = k.menulis && k.adaOpsi;
  const tampil = pilihSendiri && k.sibuk !== "agen" && !(k.galatAgen !== null && k.agenTerputus);
  return { pilihSendiri, tampil, ditolak: tampil ? k.galatAgen : null };
}

/** Di Mode Nyata, vendor selalu dipilih pasangan. Bila daftar harganya gagal dimuat, nama vendor tetap bisa diketik sendiri. */
export const opsiKosong = (r: Rencana): OpsiVendor => ({
  rencana_id: r.id,
  kota_kab: r.kota_kab,
  jumlah_tamu: r.target_tamu,
  mode_demo: false,
  batas_anggaran_pesta: null,
  harga_per_tamu_rencana: r.harga_per_tamu,
  biaya_gedung_rencana: r.biaya_gedung ?? 0,
  kebutuhan_lain_rencana: r.kebutuhan_lain,
  kandidat_simulasi: [],
  acuan_vendor_nyata: [],
  kombinasi_paket: [],
});

const KATEGORI: Kategori[] = ["gedung", "katering", "wo", "dekorasi", "dokumentasi", "rias"];

/** Baris kombinasi paket menjadi isian vendor. Backend menambahkan jumlah tamu di belakang nama katering. */
export function vendorDariPaket(item: { kategori: string; nama_item: string }): { nama: string; kategori: Kategori } {
  return {
    nama: item.nama_item.replace(/ \(\d+ tamu\)$/, ""),
    kategori: KATEGORI.find((k) => k === item.kategori) ?? "lain",
  };
}
