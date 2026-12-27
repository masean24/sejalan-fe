import { rupiahPenuh } from "@/lib/format";
import { KPR_KOSONG, tenorMaks } from "./katalog";
import type { Masukan } from "./klien";
import type { AksiDisarankan, PengaturanPesta, ProfilDana, Rencana, RencanaKpr } from "./tipe";
import { LABEL_KONDISI_RUMAH, LABEL_SKEMA_HUNIAN } from "./turunan";

const PROFIL_KOSONG: ProfilDana = { tabungan: 0, dana_darurat: 0, setoran_bulanan: 0, gaji_gabungan: 0, cicilan_lain: 0 };

/** Isian formulir Profil menurut rencana di server. */
export type IsianServer = { pesta: PengaturanPesta; profil: ProfilDana; kpr: RencanaKpr };

export function isianDari(r: Rencana): IsianServer {
  return {
    pesta: {
      target_tamu: r.target_tamu,
      harga_per_tamu: r.harga_per_tamu,
      biaya_gedung: r.biaya_gedung ?? 0,
      kebutuhan_lain: r.kebutuhan_lain,
      kota_kab: r.kota_kab,
      batas_tunggu_bulan: r.batas_tunggu_bulan,
    },
    profil: r.profil_dana ?? PROFIL_KOSONG,
    kpr: r.rencana_kpr
      ? {
          ...KPR_KOSONG,
          ...r.rencana_kpr,
          kondisi_rumah: r.rencana_kpr.kondisi_rumah ?? "baru_developer",
          tipe_rumah: r.rencana_kpr.tipe_rumah ?? "45/72",
          biaya_renovasi: r.rencana_kpr.biaya_renovasi ?? 0,
        }
      : KPR_KOSONG,
  };
}

/** Hanya kolom yang diubah pengguna. `dasar` adalah nilai yang ia lihat saat mulai mengubahnya. */
export type UbahanIsian = {
  pesta?: Partial<PengaturanPesta>;
  profil?: Partial<ProfilDana>;
  kpr?: Partial<RencanaKpr>;
  dasar?: { pesta?: Partial<PengaturanPesta>; profil?: Partial<ProfilDana>; kpr?: Partial<RencanaKpr> };
};

const NAMA_KOLOM: Record<string, string> = {
  target_tamu: "Jumlah tamu",
  harga_per_tamu: "Harga per tamu",
  biaya_gedung: "Sewa venue / gedung",
  kebutuhan_lain: "Kebutuhan lain",
  kota_kab: "Lokasi",
  batas_tunggu_bulan: "Batas menunggu dana rumah",
  tabungan: "Tabungan",
  dana_darurat: "Dana darurat",
  setoran_bulanan: "Setoran per bulan",
  gaji_gabungan: "Gaji gabungan",
  cicilan_lain: "Cicilan lain",
  jenis: "Cara beli",
  kondisi_rumah: "Kondisi rumah",
  tipe_rumah: "Tipe / ukuran",
  harga_rumah: "Harga rumah",
  biaya_awal: "Biaya awal",
  biaya_renovasi: "Biaya renovasi",
  uang_muka_bp: "Uang muka",
  tenor_tahun: "Tenor KPR",
  tenor_bulan: "Lama cicilan developer",
  bunga_promo_bp: "Bunga promo",
  lama_promo_tahun: "Lama bunga promo",
  bunga_lanjut_bp: "Bunga setelah promo",
  batas_rasio_bp: "Batas cicilan dari gaji",
};
const KOLOM_RUPIAH = new Set(["harga_per_tamu", "biaya_gedung", "kebutuhan_lain", "tabungan", "dana_darurat", "setoran_bulanan", "gaji_gabungan", "cicilan_lain", "harga_rumah", "biaya_awal", "biaya_renovasi"]);

/** Kolom yang diubah pengguna, tetapi sementara itu juga diubah pasangannya menjadi angka lain. */
export function kolomBentrok(ubah: UbahanIsian, server: IsianServer): string[] {
  return (["pesta", "profil", "kpr"] as const).flatMap((bagian) => {
    const kini = server[bagian] as Record<string, unknown>;
    const dasar = (ubah.dasar?.[bagian] ?? {}) as Record<string, unknown>;
    return Object.entries(ubah[bagian] ?? {}).flatMap(([k, v]) => {
      if (!(k in dasar) || kini[k] === dasar[k] || kini[k] === v) return [];
      const nama = NAMA_KOLOM[k] ?? k;
      return [KOLOM_RUPIAH.has(k) ? `${nama} (sekarang ${rupiahPenuh(kini[k] as number)})` : nama];
    });
  });
}

/** Bagian rencana yang boleh diubah lewat saran agen. Alamat lain ditolak, apa pun yang dikirim server. */
export function sasaranSaran(aksi: AksiDisarankan, rencanaId: string): keyof IsianServer | null {
  if (aksi.jenis !== "api_mutasi" || aksi.method !== "PUT") return null;
  return (["pesta", "profil", "kpr"] as const).find((x) => aksi.endpoint === `/api/rencana/${rencanaId}/${x}`) ?? null;
}

/** Saran menawar vendor terpilih. Hasilnya draf pesan, jadi tidak ada angka rencana yang berubah. */
export const saranTawar = (aksi: AksiDisarankan, rencanaId: string): boolean =>
  aksi.jenis === "api_mutasi" && aksi.method === "POST" && aksi.endpoint === `/api/rencana/${rencanaId}/pesan/nego`;

function tulisNilai(kolom: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "belum diisi";
  if (typeof v !== "number") return { ...LABEL_SKEMA_HUNIAN, ...LABEL_KONDISI_RUMAH }[String(v)] ?? String(v);
  if (KOLOM_RUPIAH.has(kolom)) return rupiahPenuh(v);
  if (kolom.endsWith("_bp")) return `${String(v / 100).replace(".", ",")}%`;
  if (kolom.endsWith("_bulan")) return `${v} bulan`;
  if (kolom.endsWith("_tahun")) return `${v} tahun`;
  return kolom === "target_tamu" ? `${v} tamu` : String(v);
}

/** Angka yang berubah bila saran agen diterapkan, untuk dibaca pengguna sebelum ia setuju. */
export function perubahanSaran(aksi: AksiDisarankan, r: Rencana): { kolom: string; dari: string; ke: string }[] {
  const bagian = sasaranSaran(aksi, r.id);
  if (!bagian) return [];
  const kini = isianDari(r)[bagian] as Record<string, unknown>;
  return Object.entries(aksi.payload ?? {}).flatMap(([k, v]) =>
    (v ?? null) === (kini[k] ?? null) ? [] : [{ kolom: NAMA_KOLOM[k] ?? k, dari: tulisNilai(k, kini[k]), ke: tulisNilai(k, v) }],
  );
}

const MAKS_BARIS = 20;
const MAKS_HURUF = 200;

/** Masukan ditulis satu per baris. */
export const barisMasukan = (teks: string): string[] =>
  teks
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

/** Batas masukan mengikuti kontrak backend. */
export function periksaMasukan(masukan: Pick<Masukan, "wajib" | "bisa_ditawar">): string[] {
  const { wajib, bisa_ditawar } = masukan;
  return [
    ...([...wajib, ...bisa_ditawar].some((b) => b.length > MAKS_HURUF) ? [`Persingkat masukan yang lebih dari ${MAKS_HURUF} huruf dalam satu baris.`] : []),
    ...(wajib.length > MAKS_BARIS || bisa_ditawar.length > MAKS_BARIS ? [`Kurangi masukan menjadi paling banyak ${MAKS_BARIS} baris.`] : []),
  ];
}

/** Hanya bagian yang diubah pengguna, supaya ketikan tidak hilang saat angka lain dimuat ulang dari server. */
export function ubahan<T extends object>(awal: T, kini: T): Partial<T> {
  return Object.fromEntries(Object.entries(kini).filter(([k, v]) => v !== awal[k as keyof T])) as Partial<T>;
}

/** `kolom` sama dengan `kolom` di komponen isian, supaya daftar kesalahan bisa mengantar ke isiannya. */
export type KesalahanIsian = { kolom: string; pesan: string };

/**
 * Yang perlu diperbaiki sebelum isian disimpan. Diperiksa sekaligus di depan karena tiap bagian
 * disimpan terpisah, jadi satu bagian yang ditolak server meninggalkan simpanan setengah jalan.
 * Batasnya mengikuti kontrak backend.
 */
export function periksaIsian({ pesta, profil, kpr, masukan }: IsianServer & { masukan?: Masukan[] }): KesalahanIsian[] {
  const tahunan = kpr.jenis === "biasa" || kpr.jenis === "subsidi";
  const periksa: [boolean, string, string][] = [
    [profil.tabungan === 0 && profil.setoran_bulanan === 0, "tabungan", "Isi tabungan atau setoran per bulan."],
    [profil.gaji_gabungan === 0, "gaji_gabungan", "Isi gaji gabungan."],
    [pesta.target_tamu === 0, "target_tamu", "Isi jumlah tamu."],
    [kpr.harga_rumah === 0, "harga_rumah", "Isi harga rumah, atau pilih rumah dari katalog."],
    [(kpr.tipe_rumah ?? "").trim().length < 2, "tipe_rumah", "Isi tipe atau ukuran rumah."],
    [tahunan && (kpr.tenor_tahun < 1 || kpr.tenor_tahun > tenorMaks(kpr.jenis)), "tenor_tahun", `Isi tenor KPR antara 1 dan ${tenorMaks(kpr.jenis)} tahun.`],
    [kpr.jenis === "cash_bertahap" && !kpr.tenor_bulan, "tenor_bulan", "Isi lama cicilan developer, minimal 1 bulan."],
  ];
  const salahMasukan = (masukan ?? []).flatMap((m) => [
    ...periksaMasukan({ wajib: m.wajib, bisa_ditawar: [] }).map((pesan) => ({ kolom: `wajib-${m.pihak_id}`, pesan })),
    ...periksaMasukan({ wajib: [], bisa_ditawar: m.bisa_ditawar }).map((pesan) => ({ kolom: `bisa_ditawar-${m.pihak_id}`, pesan })),
  ]);
  return [...periksa.flatMap(([salah, kolom, pesan]) => (salah ? [{ kolom, pesan }] : [])), ...salahMasukan];
}
