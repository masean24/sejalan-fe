import { KATALOG_REKAMAN } from "./katalog";
import { GalatApi, type FilterOpsiVendor, type Klien } from "./klien";
import rekaman from "./rekaman.json";
import rumahContoh from "./rumah-contoh.json";
import type { CekSubsidi, HasilRumahTerdekat, Komparasi, LangkahAgen, OpsiVendor, Penawaran, Persetujuan, Rencana, Skenario, StatusRencana } from "./tipe";

/**
 * Pengganti backend saat NEXT_PUBLIC_API_URL kosong. Semua angka adalah rekaman
 * jawaban sejalan-be untuk rencana contoh, jadi isian tidak bisa diubah.
 * Urutan status dan syarat persetujuannya sama dengan backend.
 */
export function buatKlienContoh(jeda = 900): Klien {
  const d = structuredClone(rekaman) as unknown as {
    rencana: Rencana;
    skenarioAwal: Skenario[];
    skenarioAkhir: Skenario[];
    pesan: Rencana["pesan_vendor"][number];
    vendor: { id: string; nama: string; kategori: "katering" | "gedung" }[];
    penawaran: Penawaran;
    komparasi: Komparasi;
    subsidi: CekSubsidi;
    riwayat: LangkahAgen[];
  };
  let r: Rencana;
  let penawaran: Penawaran[];
  let langkah: number;
  const mulai = () => {
    r = structuredClone(d.rencana);
    penawaran = [];
    langkah = 0;
  };
  mulai();

  const tunggu = () => new Promise((s) => setTimeout(s, jeda));
  const tetap = async () => {
    throw new GalatApi("DATA_CONTOH", "Mode data contoh: angka tidak bisa diubah. Sambungkan backend untuk memakai angka kalian.");
  };
  const setujuBerdua = (objek: Persetujuan["objek"], objekId?: string) =>
    ["calon_a", "calon_b"].every((p) => r.persetujuan.some((s) => s.pihak_id === p && s.versi === r.versi && s.objek === objek && (!objekId || s.objek_id === objekId)));
  /** Kunci hanya sah bila keduanya memilih pilihan akhir yang sama. */
  const pilihanAkhirSama = () => {
    const pilihan = (p: string) => r.persetujuan.filter((s) => s.pihak_id === p && s.versi === r.versi && s.objek === "rencana_akhir" && s.keputusan === "setuju").map((s) => s.objek_id);
    const b = pilihan("calon_b");
    return pilihan("calon_a").some((id) => b.includes(id));
  };
  const belum = () => new GalatApi("BELUM_DISETUJUI", "Kedua calon pengantin wajib setuju dulu.", 409);

  // banyak langkah agen yang sudah tercatat pada akhir tiap status
  const sampai = (alat: string) => d.riwayat.findIndex((x) => x.alat === alat);

  const jalankanAgen = async () => {
    await tunggu();
    const lanjut: Partial<Record<StatusRencana, () => void>> = {
      DRAF: () => {
        r.skenario = d.skenarioAwal.map((s) => ({ ...s, versi: r.versi }));
        r.status = "MENUNGGU_BATAS";
        langkah = sampai("susun_vendor");
      },
      MENYUSUN_PESAN: () => {
        r.pesan_vendor = [{ ...d.pesan, versi_rencana: r.versi }];
        r.status = "MENUNGGU_IZIN_KIRIM";
        langkah = sampai("kirim_permintaan");
      },
      MEMERIKSA_BIAYA: () => {
        penawaran = [d.penawaran];
        r.skenario = d.skenarioAkhir.map((s) => ({ ...s, versi: r.versi }));
        r.status = "MENUNGGU_KUNCI";
        langkah = d.riwayat.length;
      },
    };
    lanjut[r.status]?.();
    return { mode_cadangan: true };
  };

  const opsiVendor = async (_id: string, filter?: FilterOpsiVendor): Promise<OpsiVendor> => {
    const kategori = filter?.kategori;
    const jumlah_tamu = filter?.jumlah_tamu ?? r.target_tamu;
    const biayaGedung = r.biaya_gedung ?? 25_000_000;
    const batas = 120_000_000;
    const acuanSemua: OpsiVendor["acuan_vendor_nyata"] = [
      {
        nama_item: "Sewa gedung serbaguna contoh (Kab. Bogor)",
        kategori: "gedung",
        satuan: "per_acara",
        harga_min: 18_000_000,
        harga_maks: 35_000_000,
        perkiraan_total_min: 18_000_000,
        perkiraan_total_maks: 35_000_000,
        masuk_kriteria: true,
        alasan_kriteria: "Estimasi total pesta dengan venue ini masih di dalam batas anggaran Rp120.000.000.",
        status: "perkiraan",
        sumber_url: "",
        diambil_pada: "2026-12-27",
        catatan: "Data contoh offline untuk rencana demo Kab. Bogor.",
      },
      {
        nama_item: "Paket prasmanan contoh (Kab. Bogor)",
        kategori: "katering",
        satuan: "per_tamu",
        harga_min: 150_000,
        harga_maks: 220_000,
        perkiraan_total_min: 45_000_000,
        perkiraan_total_maks: 66_000_000,
        masuk_kriteria: true,
        alasan_kriteria: "Estimasi total pesta masih di dalam batas anggaran Rp120.000.000.",
        status: "perkiraan",
        sumber_url: "",
        diambil_pada: "2026-12-27",
        catatan: "Data contoh offline untuk rencana demo Kab. Bogor.",
      },
    ];
    const kandidatSemua: OpsiVendor["kandidat_simulasi"] = d.vendor.map((v) => ({
      id: v.id,
      nama: v.nama,
      kategori: v.kategori,
      kota_kab: r.kota_kab,
      simulasi: true,
      perkiraan_total_min: v.kategori === "gedung" ? 18_000_000 : 45_000_000,
      perkiraan_total_maks: v.kategori === "gedung" ? 35_000_000 : 66_000_000,
      masuk_kriteria: true,
      alasan_kriteria: "Masih di dalam batas anggaran pesta Rp120.000.000.",
      bisa_ditanyai_bersama: false,
    }));
    return {
      rencana_id: r.id,
      kota_kab: r.kota_kab,
      jumlah_tamu,
      mode_demo: true,
      batas_anggaran_pesta: batas,
      harga_per_tamu_rencana: r.harga_per_tamu,
      biaya_gedung_rencana: biayaGedung,
      kebutuhan_lain_rencana: r.kebutuhan_lain,
      kandidat_simulasi: kategori ? kandidatSemua.filter((k) => k.kategori === kategori) : kandidatSemua,
      acuan_vendor_nyata: kategori ? acuanSemua.filter((a) => a.kategori === kategori) : acuanSemua,
      kombinasi_paket: [
        {
          nama_paket: "Paket Hemat Contoh",
          estimasi_min: 95_000_000,
          estimasi_maks: 120_000_000,
          sesuai_batas: true,
          rincian: [
            { kategori: "gedung", nama_item: "Sewa gedung serbaguna contoh", perkiraan: 25_000_000, status: "perkiraan", sumber_url: "", catatan: "Contoh offline" },
            { kategori: "katering", nama_item: "Paket prasmanan contoh (300 tamu)", perkiraan: 60_000_000, status: "perkiraan", sumber_url: "", catatan: "Contoh offline" },
            { kategori: "wo", nama_item: "WO hari-H contoh", perkiraan: 10_000_000, status: "perkiraan", sumber_url: "", catatan: "Contoh offline" },
          ],
        },
      ],
    };
  };

  return {
    bukaRencana: async () => ({ id: r.id, pihakId: null }),
    daftarRencana: async () => [{ id: r.id, status: r.status, versi: r.versi, kota_kab: r.kota_kab, target_tamu: r.target_tamu, mode_demo: true }],
    buatRencanaBaru: tetap,
    undanganPasangan: tetap,
    gabungPasangan: tetap,
    tautanKeluarga: tetap,
    kirimMasukanKeluarga: tetap,
    rencana: async (_, sebagai) => {
      const salin = structuredClone(r);
      for (const p of salin.pihak) if (p.masukan && p.id === sebagai && p.peran === "calon_b") p.masukan.batas_rahasia = 120_000_000;
      return salin;
    },
    simpanPesta: tetap,
    simpanProfil: tetap,
    simpanKpr: tetap,
    simpanMasukan: tetap,
    hitungSkenario: tetap,
    komparasi: async () => d.komparasi,
    komparasiSkemaRumah: tetap,
    katalogRumah: async () => ({ jumlah: KATALOG_REKAMAN.length, status_ketersediaan: "tersedia", daftar: KATALOG_REKAMAN }),
    rumahTerdekat: async () => structuredClone(penawaran.some((p) => p.biaya.length) ? rumahContoh.akhir : rumahContoh.awal) as unknown as HasilRumahTerdekat,
    opsiVendor,
    ringkasanKeluarga: async () => ({
      judul: "Ringkasan Rencana Contoh",
      rencana_id: r.id,
      status: r.status,
      versi: r.versi,
      kota_kab: r.kota_kab,
      target_tamu: r.target_tamu,
      biaya_gedung: r.biaya_gedung ?? 0,
      batas_tunggu_bulan: r.batas_tunggu_bulan,
      pihak: structuredClone(r.pihak),
      skenario: structuredClone(r.skenario),
      temuan_penawaran_vendor: structuredClone(penawaran),
      persetujuan_versi_terkini: r.persetujuan.filter((s) => s.versi === r.versi),
      catatan_privasi: "Dokumen ini dibuat untuk transparansi keluarga. Batas dana pribadi tiap calon tidak disertakan.",
      dibuat_pada: new Date().toISOString(),
    }),
    subsidi: async () => d.subsidi,
    vendor: async () => d.vendor,
    buatPesan: tetap,
    buatDrafNego: tetap,
    emailAktif: async () => false,
    async kirimPesan() {
      if (!setujuBerdua("pesan_vendor", d.pesan.id)) throw belum();
      await tunggu();
      r.pesan_vendor = [{ ...d.pesan, status: "terkirim" }];
      penawaran = [{ ...d.penawaran, biaya: [] }];
      r.status = "MEMERIKSA_BIAYA";
      return {};
    },
    kirimKelompok: tetap,
    perbandinganKatering: async () => null,
    pilihKatering: tetap,
    buatKodePortalVendor: tetap,
    ambilRuangPortalVendor: tetap,
    balasPortalVendor: tetap,
    penawaran: async () => structuredClone(penawaran),
    penawaranManual: tetap,
    async setujui(_, isi) {
      if (isi.versi !== r.versi) throw new GalatApi("VERSI_BERUBAH", "Rencana sudah berubah. Muat ulang halaman.", 409);
      r.persetujuan = [...r.persetujuan, { ...isi, objek_id: isi.objek_id ?? null }];
      if (isi.objek === "batas_pesta" && r.status === "MENUNGGU_BATAS" && setujuBerdua("batas_pesta")) r.status = "MENYUSUN_PESAN";
    },
    async kunci() {
      if (!pilihanAkhirSama()) throw belum();
      r.status = "TERKUNCI";
    },
    async bukaVersiBaru() {
      const versi = r.versi + 1;
      mulai();
      r.versi = versi;
    },
    aturUlang: async () => mulai(),
    hapusRencana: tetap,
    jalankanAgen,
    jalankanAgenStream: async () => jalankanAgen(),
    tanyaKopilot: tetap,
    tanyaKopilotStream: tetap,
    jalankanMutasiMentah: tetap,
    riwayat: async () => d.riwayat.slice(0, langkah),
  };
}
