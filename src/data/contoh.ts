import rumahContoh from "./rumah-contoh.json";
import type { HasilRumahTerdekat } from "./tipe";

/**
 * Angka contoh yang dipajang di beranda, dari PRD bagian 3 dan 4.
 * Nilainya dites supaya sama dengan rekaman.json. Halaman lain memakai data
 * dari backend lewat rencana.tsx.
 */
export const RINCIAN_BIAYA = {
  dasar: [
    { label: "Katering", nilai: 60_000_000 },
    { label: "Sewa venue / gedung", nilai: 25_000_000 },
    { label: "Kebutuhan lain", nilai: 35_000_000 },
  ],
  brosur: 120_000_000,
  tambahan: [
    { label: "Layanan dan pajak", nilai: 9_000_000 },
    { label: "Listrik", nilai: 2_500_000 },
    { label: "Lembur", nilai: 3_500_000 },
  ],
  sebenarnya: 135_000_000,
};

export const KONDISI = { tabungan: 180_000_000, danaDarurat: 30_000_000 };

/** Tiga ukuran pesta setelah biaya tambahan dihitung. Sisa dana sudah dikurangi dana darurat. */
export const PILIHAN_PESTA = [
  { tamu: 300, biaya: 135_000_000, sisa: 15_000_000 },
  { tamu: 250, biaya: 120_000_000, sisa: 30_000_000 },
  { tamu: 200, biaya: 108_500_000, sisa: 41_500_000 },
];

/** Rumah yang masih terjangkau setelah tiap ukuran pesta di atas. Rekaman jawaban `/rumah-terdekat` dari backend. */
export const RUMAH_CONTOH = rumahContoh.akhir as unknown as HasilRumahTerdekat;

/** Simulasi KPR untuk pilihan 250 tamu. */
export const SIMULASI_KPR = { uangMukaBp: 2000, bulanSiap: 20, cicilanPromo: 3_101_196, cicilanLanjut: 4_008_736 };
