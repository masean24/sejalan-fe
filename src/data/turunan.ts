import { persenDariBp, rupiahSingkat } from "@/lib/format";
import type { Benturan, Biaya, Calon, HasilKopilot, HasilManual, HasilReferensi, JenisHunian, KandidatVendorSimulasi, Kategori, KondisiRumah, Objek, Penawaran, PesanVendor, Pihak, Rencana, RencanaKpr, RuangPortalVendor, Skenario, SkorTransparansi, StatusRencana, Vendor } from "./tipe";

/** Pembacaan data rencana untuk tampilan. Tidak ada hitungan uang di sini. */

const URUTAN: StatusRencana[] = [
  "DRAF",
  "MENUNGGU_BATAS",
  "MENYUSUN_PESAN",
  "MENUNGGU_IZIN_KIRIM",
  "MENUNGGU_BALASAN",
  "MEMERIKSA_BIAYA",
  "MENUNGGU_KUNCI",
  "TERKUNCI",
];

export const sudahSampai = (r: Rencana, status: StatusRencana) => URUTAN.indexOf(r.status) >= URUTAN.indexOf(status);

export function pihakDenganPeran(r: Rencana, peran: Pihak["peran"]): Pihak {
  const p = r.pihak.find((x) => x.peran === peran);
  if (!p) throw new Error(`Pihak ${peran} tidak ada di rencana`);
  return p;
}

/** Satu objek, atau semua pesan di satu kelompok vendor yang ditanyai bersama. */
export type Dituju = string | null | { kelompokId: string };

/** Pesan di satu kelompok yang masih ikut, urut nama supaya tidak berpindah saat dimuat ulang. */
export const pesanKelompok = (r: Rencana, kelompokId: string): PesanVendor[] =>
  r.pesan_vendor
    .filter((p) => p.kelompok_id === kelompokId && p.arah !== "masuk" && p.status !== "ditolak")
    .sort((a, b) => (a.vendor_nama_bebas ?? "").localeCompare(b.vendor_nama_bebas ?? "", "id"));

/** Persetujuan hanya berlaku untuk versi yang sedang tampil dan objek yang sama. Kelompok dianggap disetujui bila semua pesannya disetujui. */
export function sudahSetuju(r: Rencana, peran: Calon, objek: Objek, dituju: Dituju = null): boolean {
  const { id } = pihakDenganPeran(r, peran);
  const objekId = dituju !== null && typeof dituju === "object" ? pesanKelompok(r, dituju.kelompokId).map((p) => p.id) : [dituju];
  return (
    objekId.length > 0 &&
    objekId.every((o) => r.persetujuan.some((s) => s.pihak_id === id && s.versi === r.versi && s.objek === objek && s.objek_id === o && s.keputusan === "setuju"))
  );
}

export const setujuBerdua = (r: Rencana, objek: Objek, objekId: Dituju = null) =>
  sudahSetuju(r, "calon_a", objek, objekId) && sudahSetuju(r, "calon_b", objek, objekId);

/** Kalimat untuk pembaca layar setelah satu persetujuan tersimpan. */
export function kabarSetuju(r: Rencana, peran: Calon, objek: Objek, objekId: Dituju = null): string {
  if (setujuBerdua(r, objek, objekId)) return "Persetujuan tersimpan. Kalian berdua sudah setuju.";
  return `Persetujuan ${pihakDenganPeran(r, peran).nama} tersimpan. Menunggu ${pihakDenganPeran(r, peran === "calon_a" ? "calon_b" : "calon_a").nama}.`;
}

/** Draf pesan keluar yang masih berlaku, atau pesan keluar terakhir yang sudah terkirim. */
export function pesanAktif(r: Rencana): PesanVendor | undefined {
  const keluar = r.pesan_vendor.filter((p) => p.arah !== "masuk");
  const cocok = keluar.filter((p) => p.versi_rencana === r.versi && p.status !== "ditolak");
  return cocok.at(-1) ?? keluar.filter((p) => p.status === "terkirim").at(-1);
}

/** Yang disetujui untuk sebuah draf: kelompoknya bila ditanyakan bersama, atau pesan itu sendiri. */
export const ditujuPesan = (p: PesanVendor): Dituju => (p.kelompok_id ? { kelompokId: p.kelompok_id } : p.id);

/** Isi yang sama untuk semua vendor di kelompok, dengan nama vendor sebagai tempat kosong. null bila isinya memang berbeda. */
export function isiBersama(pesan: PesanVendor[]): string | null {
  if (pesan.length < 2) return pesan[0]?.isi ?? null;
  const isi = pesan.map((p) => (p.vendor_nama_bebas ? p.isi.replaceAll(p.vendor_nama_bebas, "[nama katering]") : p.isi));
  return isi.every((x) => x === isi[0]) ? isi[0] : null;
}

/** Katering simulasi yang bisa ditanyai bersama di kota pasangan. Backend hanya mengizinkannya untuk rencana contoh. */
export function kateringBersama(r: Rencana, vendor: Vendor[]): Vendor[] {
  const katering = r.mode_demo === false ? [] : vendor.filter((v) => v.kategori === "katering").slice(0, 3);
  return katering.length > 1 ? katering : [];
}

/** Beri waktu server mencatat nomor emailnya sebelum menganggap pengirimannya gagal. */
const JEDA_CATAT_EMAIL_MS = 30_000;

/** Pesan tercatat terkirim, tetapi layanan email tidak pernah menerimanya. `dimuat` adalah waktu data ini diambil. */
export const emailBelumSampai = (p: PesanVendor, dimuat: number): boolean =>
  p.arah !== "masuk" &&
  p.saluran === "email_resend" &&
  p.status === "terkirim" &&
  p.email_message_id === null &&
  (!p.dikirim_pada || dimuat - Date.parse(p.dikirim_pada) > JEDA_CATAT_EMAIL_MS);

/** Nama vendor yang dituju pasangan di pesan terakhirnya. */
export const vendorDituju = (r: RuangPortalVendor): string | null => r.vendor_nama ?? r.pesan.findLast((p) => p.arah !== "masuk")?.vendor_nama_bebas ?? null;

/** Angka dana dan rumah sudah diisi, jadi agen punya bahan untuk menghitung. */
export const isianLengkap = (r: Rencana): boolean => r.profil_dana !== null && r.rencana_kpr !== null;

export type BarisThread =
  | { jenis: "keluar"; id: string; putaran: number; pesan: PesanVendor; /** Nama vendor bila satu pertanyaan dikirim ke beberapa vendor. */ untuk?: string[] }
  | { jenis: "masuk"; id: string; putaran: number; vendor: string; isi: string; waktu?: string; penawaran?: Penawaran };

/**
 * Percakapan dengan vendor, dari yang terlama. Draf tidak ikut karena belum terkirim.
 * Vendor simulasi putaran pertama hanya tercatat sebagai penawaran, jadi balasannya diambil dari sana.
 */
export function susunThread(r: Rencana, penawaran: Penawaran[]): BarisThread[] {
  const untuk = (id: string) => penawaran.find((p) => p.pesan_id === id && p.sumber !== "manual");
  const balasan = (p: PesanVendor): BarisThread[] => {
    const j = untuk(p.id);
    return j ? [{ jenis: "masuk", id: j.id, putaran: p.putaran ?? 1, vendor: j.vendor_nama, isi: j.isi_asli, waktu: j.diterima_pada, penawaran: j }] : [];
  };
  const kelompokTampil = new Set<string>();
  return r.pesan_vendor.flatMap((p): BarisThread[] => {
    if (p.status !== "terkirim") return [];
    const putaran = p.putaran ?? 1;
    if (p.kelompok_id && p.arah !== "masuk") {
      if (kelompokTampil.has(p.kelompok_id)) return [];
      const anggota = pesanKelompok(r, p.kelompok_id).filter((x) => x.status === "terkirim");
      const isi = isiBersama(anggota);
      if (isi !== null && anggota.length > 1) {
        kelompokTampil.add(p.kelompok_id);
        return [{ jenis: "keluar", id: p.kelompok_id, putaran, pesan: { ...p, isi }, untuk: anggota.map((x) => x.vendor_nama_bebas ?? "Vendor") }, ...anggota.flatMap(balasan)];
      }
    }
    const jawaban = untuk(p.id);
    if (p.arah === "masuk") {
      return [{ jenis: "masuk", id: p.id, putaran, vendor: p.vendor_nama_bebas ?? jawaban?.vendor_nama ?? "Vendor", isi: p.isi, waktu: p.dikirim_pada ?? p.dibuat, penawaran: jawaban }];
    }
    return [{ jenis: "keluar", id: p.id, putaran, pesan: p }, ...balasan(p)];
  });
}

/**
 * Balasan vendor yang masuk hitungan, dari yang terbaru. Vendor bisa membalas dalam beberapa pesan.
 * Tanpa tanda dari backend, dipakai satu balasan terbaru. Chat tempelan punya tabnya sendiri.
 */
export function balasanDihitung(daftar: Penawaran[]): Penawaran[] {
  const dihitung = daftar.filter((p) => p.dihitung);
  if (dihitung.length) return dihitung;
  const terbaru = daftar.find((p) => p.sumber !== "manual") ?? daftar[0];
  return terbaru ? [terbaru] : [];
}

/** Biaya yang masih berlaku, tanpa angka yang sudah diganti vendor. */
export const biayaBerlaku = (p: Penawaran): Biaya[] => p.biaya.filter((b) => !b.digantikan);

/** Skenario untuk jumlah tamu yang diinginkan pasangan. */
export const skenarioTarget = (r: Rencana): Skenario | undefined => r.skenario.find((s) => s.jumlah_tamu === r.target_tamu) ?? r.skenario.at(-1);

/** Usulan agen: tamu terbanyak yang masih sesuai semua batas. Kosong bila tidak ada yang memenuhi. */
export function skenarioUsulan(r: Rencana): Skenario | undefined {
  const aman = r.skenario.filter((s) => s.detail_hitung.sanggup_dibayar && !s.detail_hitung.lewat_batas_tunggu);
  return aman.reduce<Skenario | undefined>((a, s) => (!a || s.jumlah_tamu > a.jumlah_tamu ? s : a), undefined);
}

/** Pilihan akhir yang disetujui keduanya. */
export const skenarioSepakat = (r: Rencana): Skenario | undefined => r.skenario.find((s) => setujuBerdua(r, "rencana_akhir", s.id));

export function benturanUnik(daftar: Skenario[]): Benturan[] {
  const peta = new Map<string, Benturan>();
  for (const s of daftar) for (const b of s.detail_hitung.benturan) peta.set(`${b.kode}-${b.pihak_terkait}`, b);
  return [...peta.values()];
}

/** Harga paket utama vendor sesuai sejalan-be. Jenis lain dihitung sebagai biaya tambahan di luar brosur. */
const JENIS_BIAYA_POKOK = new Set([
  "katering",
  "sewa_gedung",
  "paket_wo",
  "dekorasi",
  "dokumentasi",
  "rias_pengantin",
]);

/** Harga paket utama, bukan biaya tambahan. Mengecek daftar resmi backend dulu, lalu fallback nama bebas. */
const biayaPokok = (b: Biaya) => {
  const jenis = b.jenis.trim().toLowerCase();
  if (JENIS_BIAYA_POKOK.has(jenis)) return true;
  return (
    /(paket|katering|prasmanan|sewa|gedung|dekorasi|dokumentasi|rias)/i.test(jenis) &&
    !/(pajak|layanan|service|lembur|overtime|listrik|genset|charge|luar|corkage|tambahan|loading|kebersihan|transport|ongkir|parkir|kru|crew|bongkar|pasang|sound|musik|mc|retouch|akomodasi|mobil)/i.test(jenis)
  );
};
export const biayaTambahan = (daftar: Biaya[]) => daftar.filter((b) => !biayaPokok(b));

/** Biaya tambahan yang masih berlaku dan tidak digratiskan dari seluruh balasan yang dihitung, dari balasan terlama. */
export function biayaTambahanAktif(balasan: Penawaran[]): Biaya[] {
  return balasan
    .toReversed()
    .flatMap((b) => biayaTambahan(biayaBerlaku(b)))
    .filter((b) => b.nilai !== 0);
}

/** Format satu butir biaya untuk tampilan: angka rupiah, "Gratis" bila nol, atau "Tanyakan" bila belum pasti. */
export function labelNilaiBiaya(nilai: number | null): string {
  if (nilai === null) return "Tanyakan";
  if (nilai === 0) return "Gratis";
  return rupiahSingkat(nilai);
}

const NAMA_BIAYA: Record<string, string> = { layanan_pajak: "Layanan dan pajak", sewa_gedung: "Sewa gedung", paket_wo: "Paket WO", rias_pengantin: "Rias pengantin" };
export function namaBiaya(jenis: string): string {
  const teks = NAMA_BIAYA[jenis] ?? jenis.replaceAll("_", " ");
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

export const LABEL_SKEMA_HUNIAN: Record<JenisHunian, string> = {
  biasa: "KPR komersial",
  subsidi: "KPR subsidi (FLPP)",
  cash_bertahap: "Cash bertahap (0% bunga bank)",
  cash_keras: "Cash keras (tunai)",
};

export const LABEL_KONDISI_RUMAH: Record<KondisiRumah, string> = {
  baru_developer: "Baru dari developer",
  rumah_jadi: "Rumah jadi siap huni",
  rumah_second: "Rumah second / bekas",
  indent: "Indent (sedang dibangun)",
};

export type PotonganBalasan = { teks: string; biaya: Biaya[] };

/** Pecah balasan vendor per kalimat, lalu tempelkan semua biaya pada kalimat asalnya. Kalimat yang sama tidak diulang. */
export function pecahBalasan(isi: string, daftar: Biaya[]): PotonganBalasan[] {
  const rapi = (t: string) => t.replace(/\s+/g, " ").trim().toLowerCase().replace(/[.,;!?]+$/, "");
  const kalimat = isi
    .split(/(?<=[.!?])\s+|\n+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const sisa = new Set(daftar);
  const hasil: PotonganBalasan[] = kalimat.map((teks) => {
    const biaya = [...sisa].filter((b) => rapi(teks).includes(rapi(b.kutipan)));
    for (const b of biaya) sisa.delete(b);
    return { teks, biaya };
  });
  // kutipan yang melintasi beberapa kalimat
  for (const b of sisa) {
    const sama = hasil.find((h) => rapi(h.teks) === rapi(b.kutipan));
    if (sama) sama.biaya.push(b);
    else hasil.push({ teks: b.kutipan, biaya: [b] });
  }
  return hasil;
}

/** Harga paket dikenali backend. Bila tidak, skor dan dampaknya menganggap semua harga sebagai biaya tambahan. */
export const paketTerbaca = (h: HasilManual) => (h.skor_transparansi?.total_paket_utama ?? 0) > 0;

export type VendorBanding = {
  id: string;
  nama: string;
  /** Kosong bila backend tidak mengenali mana harga paketnya. Totalnya tetap benar. */
  paket: number | null;
  tambahan: number | null;
  total: number;
  belumJelas: number;
  bulanMundur: number | null;
};

export type Perbandingan = {
  kategori: Kategori;
  /** Urut dari total sebenarnya yang terkecil. */
  vendor: VendorBanding[];
  termurahDiBrosur?: VendorBanding;
};

/**
 * Sejajarkan penawaran dengan jenis vendor yang sama. Semua nilainya hitungan backend; di sini hanya diurutkan.
 * Jenis yang baru punya satu penawaran terbaca belum bisa dibandingkan.
 */
export function bandingkanVendor(daftar: HasilManual[]): Perbandingan[] {
  const peta = new Map<Kategori, VendorBanding[]>();
  for (const h of daftar) {
    if (!h.skor_transparansi || !h.total_biaya_terbongkar) continue;
    const terbaca = paketTerbaca(h);
    const baris: VendorBanding = {
      id: h.penawaran.id,
      nama: h.penawaran.vendor_nama,
      paket: terbaca ? (h.skor_transparansi.total_paket_utama ?? null) : null,
      tambahan: terbaca ? h.skor_transparansi.total_biaya_tambahan : null,
      total: h.total_biaya_terbongkar,
      belumJelas: h.skor_transparansi.jumlah_perlu_ditanyakan,
      bulanMundur: terbaca ? (h.dampak_kpr?.tambahanBulanMenunggu ?? null) : null,
    };
    peta.set(h.penawaran.kategori, [...(peta.get(h.penawaran.kategori) ?? []), baris]);
  }
  return [...peta]
    .filter(([, vendor]) => vendor.length > 1)
    .map(([kategori, vendor]) => ({
      kategori,
      vendor: [...vendor].sort((a, b) => a.total - b.total),
      termurahDiBrosur: vendor.reduce<VendorBanding | undefined>((a, b) => (b.paket !== null && (!a || b.paket < (a.paket ?? Infinity)) ? b : a), undefined),
    }));
}

export const LABEL_RISIKO: Record<SkorTransparansi["tingkat_risiko"], string> = {
  rendah: "risiko rendah",
  sedang: "risiko sedang",
  tinggi: "risiko tinggi",
  bahaya_injeksi: "berisi perintah untuk agen",
};

/** Judul dan langkah agen dari backend kadang memuat istilah teknis. Pengguna cukup membaca kalimat sehari-harinya. */
export const tanpaIstilah = (teks: string) =>
  teks
    .replace(/\s*\((?:Zero-Knowledge|Red-Team|Self-Correction(?: Loop)?)\)/gi, "")
    .replace(/^Goal-Seeking Solver:\s*(\p{L})/iu, (_, huruf: string) => huruf.toUpperCase())
    .replace(/agar target hunian tetap ≤ (\d+) bulan/i, "supaya dana rumah siap paling lama $1 bulan")
    .replace(/^Audit biaya sebenarnya/i, "Biaya sebenarnya")
    .replace(/^Uji opsi efisiensi menengah/i, "Coba pilihan yang lebih kecil");

export const NAMA_ALAT: Record<string, string> = {
  hitung_skenario: "Menghitung skenario pesta",
  hitung_kpr: "Menghitung cicilan hunian",
  cek_kpr_subsidi: "Memeriksa syarat KPR subsidi",
  cari_benturan: "Mencari syarat yang berbenturan",
  cari_solusi_kompromi: "Mencari titik kompromi terbaik",
  cari_katalog_rumah: "Mencari katalog rumah Jabodetabek",
  cari_referensi_pasar_live: "Mencari referensi harga pasar terbaru (live web)",
  bandingkan_skema_beli_rumah: "Membandingkan 4 skema beli rumah",
  bandingkan_vendor_kota: "Membandingkan estimasi vendor kota",
  susun_vendor: "Menyusun pilihan vendor",
  kirim_permintaan: "Mengirim pesan ke vendor",
  baca_penawaran: "Membaca balasan vendor",
  simpan_biaya: "Mencatat biaya beserta kutipannya",
  susun_balasan_negosiasi: "Menyusun balasan negosiasi vendor",
  kunci_rencana: "Mengunci rencana",
};

/** Bunga yang dipakai backend untuk menghitung cicilan. KPR subsidi mengabaikan isian bunga, karena bunganya tetap. */
export const keteranganBunga = (kpr: RencanaKpr) =>
  kpr.jenis === "subsidi"
    ? { judul: "Cicilan per bulan", bunga: "Bunga tetap 5% sampai lunas.", bisaNaik: false }
    : {
        judul: "Cicilan setelah promo",
        bunga: `Asumsi bunga ${persenDariBp(kpr.bunga_promo_bp)} selama ${kpr.lama_promo_tahun} tahun, lalu ${persenDariBp(kpr.bunga_lanjut_bp)}.`,
        bisaNaik: true,
      };

/** Baris cicilan sebuah pilihan. Hanya KPR biasa yang punya masa promo; cara beli lain cicilannya sama setiap bulan. */
export function barisCicilan(kpr: RencanaKpr | null, s: Pick<Skenario, "cicilan_awal" | "cicilan_lanjut">): { label: string; nilai: string }[] {
  if (kpr && kpr.jenis !== "biasa") return [{ label: "Cicilan per bulan", nilai: s.cicilan_lanjut > 0 ? rupiahSingkat(s.cicilan_lanjut) : "Rp0 (lunas)" }];
  return [
    { label: "Cicilan masa promo", nilai: rupiahSingkat(s.cicilan_awal) },
    { label: "Cicilan setelah promo", nilai: rupiahSingkat(s.cicilan_lanjut) },
  ];
}

const adaIsi = (x: unknown) => Array.isArray(x) && x.length > 0;

const ASAL = {
  catatan: { label: "Dari catatan Sejalan", dariWeb: false },
  gabungan: { label: "Dari web dan catatan Sejalan", dariWeb: false },
  web: { label: "Dari pencarian web", dariWeb: true },
};

/** Backend selalu menaruh daftar bunga bank dari catatan Sejalan di depan hasil web untuk bunga KPR. */
export const asalReferensi = (h: Pick<HasilReferensi, "topik" | "mode_cadangan">) => (h.mode_cadangan ? ASAL.catatan : h.topik === "bunga_kpr" ? ASAL.gabungan : ASAL.web);

/**
 * Asal daftar sumber di jawaban agen. Penandanya dari hasil pencarian itu sendiri, karena
 * `mode_cadangan` di jawaban hanya menandai apakah kalimatnya ditulis AI.
 */
export function asalSumber(j: Pick<HasilKopilot, "alat_dipanggil" | "data_simulasi">): { label: string; dariWeb: boolean } {
  if (!j.alat_dipanggil.some((a) => a.alat === "cari_referensi_pasar_live")) return ASAL.catatan;

  const pencarian = j.data_simulasi?.cari_referensi_pasar_live as { mode_cadangan?: unknown; topik?: unknown } | undefined;
  if (pencarian?.mode_cadangan === true) return ASAL.catatan;
  if (pencarian?.mode_cadangan !== false) return { label: "Dari web atau catatan Sejalan", dariWeb: false };

  // katalog rumah Sejalan ikut ditambahkan bila dibaca
  const katalog = j.data_simulasi.cari_katalog_rumah as { daftar?: unknown } | undefined;
  const digabung = pencarian.topik === "bunga_kpr" || adaIsi(katalog?.daftar);
  return digabung ? ASAL.gabungan : ASAL.web;
}

/** Kalimat dari backend dipakai, kecuali yang terlalu teknis untuk pengguna. */
export const kalimatLangkah = (l: { sub_tugas: string; alat: string }) =>
  l.sub_tugas.includes("(input manual)") ? "Membongkar chat vendor yang ditempel" : l.sub_tugas.startsWith("Eksekusi alat") ? (NAMA_ALAT[l.alat] ?? l.sub_tugas) : l.sub_tugas;

export const LABEL_KATEGORI_VENDOR: Record<Kategori, string> = {
  gedung: "Gedung / venue",
  katering: "Katering",
  wo: "Wedding organizer",
  dekorasi: "Dekorasi",
  dokumentasi: "Dokumentasi",
  rias: "Rias",
  lain: "Lainnya",
};

/** Biaya sewa venue / gedung dari rincian skenario atau pengaturan rencana. */
export const biayaGedungTampil = (skenario?: Pick<Skenario, "detail_hitung">, rencanaBiayaGedung?: number): number =>
  skenario?.detail_hitung.biaya_gedung ?? rencanaBiayaGedung ?? 0;

/** Urutkan kandidat dari yang masuk kriteria (0), belum ada acuan (1), lalu melewati batas (2). */
export function urutKandidatVendor(daftar: KandidatVendorSimulasi[]): KandidatVendorSimulasi[] {
  const bobot = (masuk: boolean | null) => (masuk === true ? 0 : masuk === null ? 1 : 2);
  return [...daftar].sort((a, b) => bobot(a.masuk_kriteria) - bobot(b.masuk_kriteria));
}

/** Aturan pencentangan vendor: maks 3 katering simulasi pada mode demo, selain itu satu vendor tanpa silang kategori. */
export function bisaPilihKandidat(
  kandidat: KandidatVendorSimulasi,
  terpilihIds: string[],
  daftar: KandidatVendorSimulasi[],
  modeDemo: boolean,
): boolean {
  if (terpilihIds.includes(kandidat.id)) return true;
  if (terpilihIds.length === 0) return true;
  const terpilih = daftar.filter((v) => terpilihIds.includes(v.id));
  if (terpilih.some((v) => v.kategori !== kandidat.kategori)) return false;
  if (modeDemo && kandidat.kategori === "katering" && kandidat.bisa_ditanyai_bersama && terpilih.every((v) => v.bisa_ditanyai_bersama)) {
    return terpilihIds.length < 3;
  }
  return false;
}

/** Pilihan bawaan: 2-3 katering simulasi bersama di mode demo, atau satu kandidat teratas. */
export function pilihanAwalKandidat(daftar: KandidatVendorSimulasi[], modeDemo: boolean): string[] {
  const urut = urutKandidatVendor(daftar);
  if (modeDemo) {
    const bersama = urut.filter((v) => v.kategori === "katering" && v.bisa_ditanyai_bersama);
    if (bersama.length >= 2) return bersama.slice(0, 3).map((v) => v.id);
  }
  return urut.length > 0 ? [urut[0].id] : [];
}
