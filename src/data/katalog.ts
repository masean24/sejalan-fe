import rekaman from "./katalog-rumah.json";
import { rupiahSingkat } from "@/lib/format";
import type { ItemKatalogRumah, KondisiRumah, RencanaKpr, RumahTerdekat } from "./tipe";

/** Rekaman jawaban `/rumah/katalog` dari backend. Tampil lebih dulu, lalu diganti jawaban terbaru. */
export const KATALOG_REKAMAN = rekaman as unknown as ItemKatalogRumah[];

export const WILAYAH = ["DKI Jakarta", "Kota Bogor", "Kab. Bogor", "Kota Depok", "Kota Tangerang", "Kab. Tangerang", "Kota Tangerang Selatan", "Kota Bekasi", "Kab. Bekasi"];

export const KPR_KOSONG: RencanaKpr = {
  jenis: "biasa",
  kondisi_rumah: "baru_developer",
  tipe_rumah: "45/72",
  harga_rumah: 0,
  biaya_awal: 0,
  biaya_renovasi: 0,
  uang_muka_bp: 2000,
  tenor_tahun: 20,
  tenor_bulan: null,
  bunga_promo_bp: 700,
  lama_promo_tahun: 3,
  bunga_lanjut_bp: 1100,
  batas_rasio_bp: 3000,
};

export type Saringan = { wilayah: string; kondisi: "" | KondisiRumah; /** Batas harga terendah rumah. 0 berarti semua harga. */ mulaiDiBawah: number };

/** Rumah yang cocok dengan saringan, dari yang termurah. */
export function saringKatalog(daftar: ItemKatalogRumah[], s: Saringan): ItemKatalogRumah[] {
  return daftar
    .filter((x) => (!s.wilayah || x.kota_kab === s.wilayah) && (!s.kondisi || x.kondisi === s.kondisi) && (!s.mulaiDiBawah || x.harga_min < s.mulaiDiBawah))
    .sort((a, b) => a.harga_min - b.harga_min || a.harga_maks - b.harga_maks);
}

export const kunciRumah = (x: ItemKatalogRumah) => [x.kota_kab, x.kecamatan_contoh, x.tipe_rumah, x.kondisi].join("|");

export const namaTipe = (x: ItemKatalogRumah) => (x.tipe_rumah.startsWith("Apartemen") ? "Apartemen 2BR" : `Tipe ${x.tipe_rumah}`);

/** Harga dari pengembang hanya satu angka, jadi tidak ditulis sebagai rentang. */
export const hargaTunggal = (x: ItemKatalogRumah) => x.harga_min === x.harga_maks;

export const rentangHarga = (x: ItemKatalogRumah) => (hargaTunggal(x) ? rupiahSingkat(x.harga_maks, 2) : `${rupiahSingkat(x.harga_min, 2)} – ${rupiahSingkat(x.harga_maks, 2)}`);

/** Harga perkiraan disusun tim, jadi tautannya hanya acuan tren harga, bukan sumber angkanya. */
export const asalHarga = (x: ItemKatalogRumah) =>
  x.status === "terverifikasi" ? { label: "Acuan resmi", tautan: "Sumber" } : { label: "Perkiraan tim", tautan: "Acuan tren harga" };

export type GambarRumah = "rumah-kecil" | "rumah-sedang" | "rumah-besar" | "apartemen";

/** Ilustrasi menurut luas bangunan. Bukan foto rumah yang sebenarnya. */
export function gambarRumah(x: ItemKatalogRumah): GambarRumah {
  if (x.tipe_rumah.startsWith("Apartemen")) return "apartemen";
  if (x.luas_bangunan_m2 <= 36) return "rumah-kecil";
  return x.luas_bangunan_m2 <= 45 ? "rumah-sedang" : "rumah-besar";
}

/** Tenor terpanjang dalam tahun, sama dengan batas backend. Tenor di atas 30 tahun hanya ada di KPR subsidi. */
export const tenorMaks = (jenis: RencanaKpr["jenis"]) => (jenis === "subsidi" ? 40 : 30);

/** Tenor panjang dari KPR subsidi diturunkan saat pindah ke KPR biasa, karena server menolaknya. */
const tenorSah = (kpr: RencanaKpr): RencanaKpr => (kpr.jenis === "biasa" ? { ...kpr, tenor_tahun: Math.min(kpr.tenor_tahun, tenorMaks(kpr.jenis)) } : kpr);

/** Isian rencana rumah setelah cara belinya diganti. */
export const gantiCaraBeli = (lama: RencanaKpr, jenis: RencanaKpr["jenis"]): RencanaKpr =>
  tenorSah({
    ...lama,
    jenis,
    tenor_bulan: jenis === "cash_bertahap" ? (lama.tenor_bulan ?? 36) : null,
    // isian tenor KPR tidak tampil di cara beli lain, jadi jangan tinggalkan nilai yang ditolak server
    tenor_tahun: lama.tenor_tahun || KPR_KOSONG.tenor_tahun,
  });

/**
 * Isian rencana rumah setelah satu rumah dipilih. Cara beli yang sudah dipilih dipertahankan bila rumahnya mendukung.
 * Rumah seharga batas subsidi selalu memakai KPR subsidi.
 */
export function kprDariKatalog(lama: RencanaKpr, x: ItemKatalogRumah, harga: number): RencanaKpr {
  const utama = x.cocok_skema[0] ?? lama.jenis;
  const jenis = utama === "subsidi" || !x.cocok_skema.includes(lama.jenis) ? utama : lama.jenis;
  return tenorSah({
    ...lama,
    jenis,
    kondisi_rumah: x.kondisi,
    tipe_rumah: x.tipe_rumah,
    harga_rumah: harga,
    biaya_renovasi: x.estimasi_renovasi_min,
    tenor_bulan: jenis === "cash_bertahap" ? (lama.tenor_bulan ?? 36) : null,
  });
}

/** Isian rencana rumah dari rumah yang ditemukan agen. Biaya awal dan caranya sudah dihitung backend. */
export function kprDariRumahTerdekat(lama: RencanaKpr, x: RumahTerdekat): RencanaKpr {
  return tenorSah({ ...kprDariKatalog(lama, x, x.harga_acuan), jenis: x.skema, biaya_awal: x.biaya_awal });
}
