import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PILIHAN_PESTA, RUMAH_CONTOH } from "@/data/contoh";
import katalogRumahRaw from "@/data/katalog-rumah.json";
import rekamanGedung from "@/data/rekaman-gedung.json";
import rekaman from "@/data/rekaman.json";
import rumahContohRaw from "@/data/rumah-contoh.json";
import { KATALOG_REKAMAN, KPR_KOSONG, WILAYAH, gambarRumah, gantiCaraBeli, kprDariKatalog, kprDariRumahTerdekat, kunciRumah, rentangHarga, saringKatalog } from "@/data/katalog";
import { buatKlienContoh } from "@/data/klien-contoh";
import type { ItemKatalogRumah } from "@/data/tipe";
import { AsalHarga } from "@/komponen/rumah/AsalHarga";
import { RumahDipilih } from "@/komponen/rumah/RumahDipilih";

const BI_URL = "https://www.bi.go.id/id/publikasi/laporan/Pages/SHPR_Tw_III_2026.aspx";
const CATATAN_BI = "; rentang harga perkiraan tim dan tautan hanya acuan tren harga BI";

const semua = { wilayah: "", kondisi: "", mulaiDiBawah: 0 } as const;
const cari = (tipe: string, wilayah: string) => {
  const x = KATALOG_REKAMAN.find((r) => r.tipe_rumah === tipe && r.kota_kab === wilayah);
  if (!x) throw new Error("tidak ada di rekaman");
  return x;
};

describe("katalog rumah", () => {
  it("setiap wilayah punya rumah, dan tidak ada kunci kembar", () => {
    for (const w of WILAYAH) expect(saringKatalog(KATALOG_REKAMAN, { ...semua, wilayah: w }).length, w).toBeGreaterThan(0);
    expect(new Set(KATALOG_REKAMAN.map(kunciRumah)).size).toBe(KATALOG_REKAMAN.length);
    expect(KATALOG_REKAMAN.every((x) => WILAYAH.includes(x.kota_kab))).toBe(true);
  });

  it("setiap harga menunjuk sumber yang benar, tanpa Rumah123 dan aturan subsidi yang sudah dicabut", () => {
    expect(JSON.stringify([katalogRumahRaw, rumahContohRaw, rekamanGedung])).not.toMatch(/rumah123|689\/KPTS/i);

    const semuaRumahContoh = [...rumahContohRaw.awal.pilihan, ...rumahContohRaw.akhir.pilihan, ...rekamanGedung.rumah.pilihan].flatMap((p) => p.rumah);
    for (const item of [...katalogRumahRaw, ...semuaRumahContoh]) {
      if (item.status === "perkiraan") {
        expect(item.sumber_url).toBe(BI_URL);
        expect(item.catatan).toContain(CATATAN_BI);
      } else {
        expect(item.status).toBe("terverifikasi");
        // harga pengembang menunjuk halaman proyeknya, sedangkan batas harga subsidi berupa rentang
        expect(item.sumber_url).toMatch(item.harga_min === item.harga_maks ? /^https:\/\/sikumbang\.tapera\.go\.id\/lokasi-perumahan\/\w+$/ : /^https:\/\/sikumbang\.tapera\.go\.id\/$/);
      }
    }
  });

  it("tautan harga perkiraan tidak disebut sumber, karena angkanya disusun tim", () => {
    const tampil = (status: string) => renderToStaticMarkup(createElement(AsalHarga, { rumah: KATALOG_REKAMAN.find((x) => x.status === status)! }));
    expect(tampil("perkiraan")).toContain("Perkiraan tim, 24 Des 2026");
    expect(tampil("perkiraan")).toContain("Acuan tren harga");
    expect(tampil("perkiraan")).not.toContain("Sumber");
    expect(tampil("terverifikasi")).toContain("Acuan resmi");
    expect(tampil("terverifikasi")).toContain("Sumber");
  });

  it("rumah di rekaman beranda sama dengan isi katalog", () => {
    for (const x of [...rumahContohRaw.awal.pilihan, ...rumahContohRaw.akhir.pilihan].flatMap((p) => p.rumah)) {
      const diKatalog = KATALOG_REKAMAN.find((r) => kunciRumah(r) === kunciRumah(x as unknown as ItemKatalogRumah));
      expect(x).toMatchObject({ ...diKatalog });
    }
  });

  it("rekaman cek subsidi menunjuk halaman FLPP yang berlaku", () => {
    expect(rekaman.subsidi).toMatchObject({ sumberUrl: "https://www.tapera.go.id/kpr-flpp/", berlakuMulai: "2026-08-06" });
  });

  it("harga tunggal ditulis sekali, harga berentang ditulis dua", () => {
    const tunggal = KATALOG_REKAMAN.find((x) => x.harga_min === 308_000_000 && x.harga_maks === 308_000_000);
    expect(rentangHarga(tunggal!)).toBe("Rp308 juta");
    expect(rentangHarga({ ...tunggal!, harga_maks: 320_000_000 })).toBe("Rp308 juta – Rp320 juta");
  });

  it("pilihan harga target hanya muncul bila harganya berentang", () => {
    const tunggal = KATALOG_REKAMAN.find((x) => x.harga_min === x.harga_maks)!;
    const tampil = (rumah: ItemKatalogRumah) => renderToStaticMarkup(createElement(RumahDipilih, { rumah, harga: rumah.harga_maks, onHarga: () => {} }));
    expect(tampil(tunggal)).not.toContain("Harga yang dipakai sebagai target");
    expect(tampil(tunggal)).toContain(rentangHarga(tunggal));
    expect(tampil({ ...tunggal, harga_min: tunggal.harga_min - 10_000_000 })).toContain("Harga yang dipakai sebagai target");
  });

  it("urut dari yang termurah dan mengikuti saringan", () => {
    const h = saringKatalog(KATALOG_REKAMAN, { wilayah: "Kota Depok", kondisi: "rumah_second", mulaiDiBawah: 500_000_000 });
    expect(h.map((x) => x.tipe_rumah)).toEqual(["45/72"]);
    const harga = saringKatalog(KATALOG_REKAMAN, semua).map((x) => x.harga_min);
    expect(harga).toEqual([...harga].sort((a, b) => a - b));
  });

  it("memilih gambar menurut luas bangunan", () => {
    expect(gambarRumah(cari("36/60", "Kota Depok"))).toBe("rumah-kecil");
    expect(gambarRumah(cari("45/72", "Kota Depok"))).toBe("rumah-sedang");
    expect(gambarRumah(cari("70/105", "Kota Depok"))).toBe("rumah-besar");
    expect(gambarRumah(cari("Apartemen 2BR (36 m2)", "DKI Jakarta"))).toBe("apartemen");
  });

  it("mengisi rencana rumah tanpa mengubah isian lain", () => {
    const lama = { ...KPR_KOSONG, biaya_awal: 30_000_000, tenor_tahun: 15 };
    const x = cari("36/72", "Kab. Bogor");
    expect(kprDariKatalog(lama, x, x.harga_maks)).toEqual({ ...lama, kondisi_rumah: "rumah_second", tipe_rumah: "36/72", harga_rumah: 430_000_000, biaya_renovasi: 25_000_000 });
  });

  it("mempertahankan cara beli yang didukung, dan mengganti yang tidak", () => {
    const bertahap = { ...KPR_KOSONG, jenis: "cash_bertahap" as const, tenor_bulan: 24 };
    expect(kprDariKatalog(bertahap, cari("36/60", "Kota Depok"), 1)).toMatchObject({ jenis: "cash_bertahap", tenor_bulan: 24 });
    expect(kprDariKatalog(bertahap, cari("36/72", "Kab. Bogor"), 1)).toMatchObject({ jenis: "biasa", tenor_bulan: null });
    expect(kprDariKatalog(KPR_KOSONG, cari("30/60", "Kab. Bogor"), 1).jenis).toBe("subsidi");
  });

  it("menurunkan tenor subsidi 40 tahun saat pindah ke KPR biasa, lewat cara apa pun", () => {
    const subsidi = { ...KPR_KOSONG, jenis: "subsidi" as const, tenor_tahun: 40 };
    const biasa = { jenis: "biasa", tenor_tahun: 30 };
    expect(gantiCaraBeli(subsidi, "biasa")).toMatchObject(biasa);
    expect(kprDariKatalog(subsidi, cari("36/72", "Kab. Bogor"), 1)).toMatchObject(biasa);
    const x = RUMAH_CONTOH.pilihan[0].rumah.find((r) => r.skema === "biasa")!;
    expect(kprDariRumahTerdekat(subsidi, x)).toMatchObject(biasa);
  });

  it("tidak mengubah tenor yang masih sah", () => {
    const subsidi = { ...KPR_KOSONG, jenis: "subsidi" as const, tenor_tahun: 40 };
    expect(kprDariKatalog(subsidi, cari("30/60", "Kab. Bogor"), 1)).toMatchObject({ jenis: "subsidi", tenor_tahun: 40 });
    expect(gantiCaraBeli({ ...subsidi, tenor_tahun: 15 }, "biasa").tenor_tahun).toBe(15);
    // cash tidak memakai tenor KPR, dan server menerima sisa nilainya
    expect(gantiCaraBeli(subsidi, "cash_bertahap")).toMatchObject({ tenor_tahun: 40, tenor_bulan: 36 });
    expect(gantiCaraBeli({ ...KPR_KOSONG, tenor_tahun: 0 }, "cash_keras").tenor_tahun).toBe(KPR_KOSONG.tenor_tahun);
  });
});

describe("rumah yang masih terjangkau setelah pesta", () => {
  it("rekaman beranda memakai ukuran dan biaya pesta yang sama dengan angka contoh lain", () => {
    const pesta = RUMAH_CONTOH.pilihan.map((p) => ({ tamu: p.jumlah_tamu, biaya: p.biaya_pesta }));
    expect(pesta).toEqual([...PILIHAN_PESTA].reverse().map(({ tamu, biaya }) => ({ tamu, biaya })));
    expect(RUMAH_CONTOH.jumlah_katalog).toBe(KATALOG_REKAMAN.length);
  });

  it("rumah di kota pasangan didahulukan, seperti urutan dari backend", () => {
    for (const p of [...rumahContohRaw.awal.pilihan, ...rumahContohRaw.akhir.pilihan, ...rekamanGedung.rumah.pilihan]) {
      const kota = p.rumah.map((x) => x.kota_kab === RUMAH_CONTOH.kota_kab);
      expect(kota).toEqual([...kota].sort((a, b) => Number(b) - Number(a)));
      expect(kota[0]).toBe(true);
    }
  });

  it("semua rumah di rekaman memenuhi batas tunggu dan batas cicilan", () => {
    for (const x of RUMAH_CONTOH.pilihan.flatMap((p) => p.rumah)) {
      expect(x.bulan_menunggu).toBeLessThanOrEqual(RUMAH_CONTOH.batas_tunggu_bulan);
      expect(x.rasio_lanjut_bp).toBeLessThanOrEqual(RUMAH_CONTOH.batas_rasio_bp);
    }
  });

  it("menjadi target dengan harga, biaya awal, dan cara beli dari backend", () => {
    const x = RUMAH_CONTOH.pilihan[0].rumah[0];
    expect(kprDariRumahTerdekat({ ...KPR_KOSONG, biaya_awal: 30_000_000 }, x)).toMatchObject({ jenis: x.skema, tipe_rumah: x.tipe_rumah, harga_rumah: x.harga_acuan, biaya_awal: x.biaya_awal });
  });

  it("mode contoh memakai biaya perkiraan sebelum vendor membalas", async () => {
    const h = await buatKlienContoh(0).rumahTerdekat("contoh");
    expect(h.pilihan.map((p) => p.biaya_pesta)).toEqual([100_000_000, 110_000_000, 120_000_000]);
  });
});
