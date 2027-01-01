import { rupiahPenuh } from "@/lib/format";
import { KATALOG_REKAMAN } from "./katalog";
import { GalatApi, type FilterOpsiVendor, type Klien } from "./klien";
import rekamanGedung from "./rekaman-gedung.json";
import rekaman from "./rekaman.json";
import rumahContoh from "./rumah-contoh.json";
import type { CekSubsidi, HasilRumahTerdekat, Kategori, Komparasi, LangkahAgen, OpsiJalankanAgen, OpsiVendor, Penawaran, Persetujuan, PesanVendor, Rencana, Skenario, StatusRencana } from "./tipe";

const BATAS_PESTA = 120_000_000;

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
    pesan: PesanVendor;
    vendor: { id: string; nama: string; kategori: "katering" | "gedung" }[];
    penawaran: Penawaran;
    komparasi: Komparasi;
    subsidi: CekSubsidi;
    riwayat: LangkahAgen[];
  };
  let r: Rencana;
  let penawaran: Penawaran[];
  let langkah: number;
  let kategoriDituju: Kategori;
  const mulai = () => {
    r = structuredClone(d.rencana);
    penawaran = [];
    langkah = 0;
    kategoriDituju = "katering";
  };
  mulai();

  /** Percakapan yang pernah direkam, menurut jenis vendornya. Nama vendor di dalamnya diganti dengan yang dipilih pengguna. */
  const REKAMAN: Partial<Record<Kategori, { isi: string; penawaran: Penawaran; skenario: Skenario[]; rumah: unknown }>> = {
    katering: { isi: d.pesan.isi, penawaran: d.penawaran, skenario: d.skenarioAkhir, rumah: rumahContoh.akhir },
    gedung: { isi: rekamanGedung.isi_pesan, penawaran: rekamanGedung.penawaran as Penawaran, skenario: rekamanGedung.skenario as unknown as Skenario[], rumah: rekamanGedung.rumah },
  };
  const pesanKini = () => r.pesan_vendor.at(-1);

  const tunggu = () => new Promise((s) => setTimeout(s, jeda));
  const tetap = async () => {
    throw new GalatApi("DATA_CONTOH", "Mode data contoh: angka tidak bisa diubah. Sambungkan backend untuk memakai angka kalian.");
  };
  const setujuBerdua = (objek: Persetujuan["objek"], objekId?: string) =>
    ["calon_a", "calon_b"].every((p) => r.persetujuan.some((s) => s.pihak_id === p && s.versi === r.versi && s.objek === objek && s.keputusan === "setuju" && (!objekId || s.objek_id === objekId)));
  /** Kunci hanya sah bila keduanya memilih pilihan akhir yang sama. */
  const pilihanAkhirSama = () => {
    const pilihan = (p: string) => r.persetujuan.filter((s) => s.pihak_id === p && s.versi === r.versi && s.objek === "rencana_akhir" && s.keputusan === "setuju").map((s) => s.objek_id);
    const b = pilihan("calon_b");
    return pilihan("calon_a").some((id) => b.includes(id));
  };
  const belum = () => new GalatApi("BELUM_DISETUJUI", "Kedua calon pengantin wajib setuju dulu.", 409);

  // banyak langkah agen yang sudah tercatat pada akhir tiap status
  const sampai = (alat: string) => d.riwayat.findIndex((x) => x.alat === alat);

  /** Vendor yang dipilih pengguna sebelum agen menulis. Tanpa pilihan, vendor pertama di rekaman. */
  const vendorDipilih = (opsi?: number | OpsiJalankanAgen): { id: string | null; nama: string; kategori: Kategori } => {
    const { vendor_ids, vendor_pilihan: p } = typeof opsi === "object" ? opsi : {};
    const v = p ? { id: null, nama: p.vendor_nama.trim(), kategori: p.kategori ?? ("katering" as const) } : vendor_ids?.length ? d.vendor.find((x) => x.id === vendor_ids[0]) : d.vendor[0];
    if (!v) throw new GalatApi("TIDAK_DITEMUKAN", "Vendor yang dipilih tidak ditemukan.", 404);
    if (!REKAMAN[v.kategori] || (p?.saluran ?? "simulasi") !== "simulasi") {
      throw new GalatApi("DATA_CONTOH", "Rekaman contoh hanya punya balasan katering dan gedung lewat vendor simulasi.", 400);
    }
    return v;
  };

  const jalankanAgen = async (_id: string, opsi?: number | OpsiJalankanAgen) => {
    await tunggu();
    const lanjut: Partial<Record<StatusRencana, () => void>> = {
      DRAF: () => {
        r.skenario = d.skenarioAwal.map((s) => ({ ...s, versi: r.versi }));
        r.status = "MENUNGGU_BATAS";
        langkah = sampai("susun_vendor");
      },
      MENYUSUN_PESAN: () => {
        const v = vendorDipilih(opsi);
        const rekam = REKAMAN[v.kategori]!;
        kategoriDituju = v.kategori;
        // tiap draf punya nomor sendiri, supaya persetujuan draf lama tidak berlaku untuk draf baru
        const id = r.pesan_vendor.length ? `${d.pesan.id}-${r.pesan_vendor.length + 1}` : d.pesan.id;
        r.pesan_vendor.push({ ...d.pesan, id, vendor_id: v.id, vendor_nama_bebas: v.nama, isi: rekam.isi.replaceAll(rekam.penawaran.vendor_nama, v.nama), versi_rencana: r.versi });
        r.status = "MENUNGGU_IZIN_KIRIM";
        langkah = sampai("kirim_permintaan");
      },
      MEMERIKSA_BIAYA: () => {
        const rekam = REKAMAN[kategoriDituju]!;
        penawaran = penawaran.map((p) => ({ ...p, biaya: rekam.penawaran.biaya.map((b) => ({ ...b, kutipan: b.kutipan.replaceAll(rekam.penawaran.vendor_nama, p.vendor_nama) })) }));
        r.skenario = rekam.skenario.map((s) => ({ ...s, versi: r.versi }));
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
    const kota_kab = filter?.kota_kab ?? r.kota_kab;
    const biayaGedung = r.biaya_gedung ?? 25_000_000;
    /** Meniru penilaian backend, supaya harga, alasan, dan tandanya selalu cocok dengan jumlah tamunya. */
    const nilai = (jenis: "gedung" | "katering", total: number) => {
      const pesta = r.kebutuhan_lain + total + (jenis === "gedung" ? jumlah_tamu * r.harga_per_tamu : biayaGedung);
      const masuk_kriteria = pesta <= BATAS_PESTA;
      return {
        masuk_kriteria,
        alasan_kriteria: `Estimasi total pesta${jenis === "gedung" ? " dengan venue ini" : ""} (${rupiahPenuh(pesta)}) ${masuk_kriteria ? "masih di dalam" : "melewati"} batas anggaran ${rupiahPenuh(BATAS_PESTA)}.`,
      };
    };
    const acuanSemua: OpsiVendor["acuan_vendor_nyata"] = [
      {
        nama_item: "Sewa gedung serbaguna contoh (Kab. Bogor)",
        kategori: "gedung",
        satuan: "per_acara",
        harga_min: 18_000_000,
        harga_maks: 35_000_000,
        perkiraan_total_min: 18_000_000,
        perkiraan_total_maks: 35_000_000,
        ...nilai("gedung", 18_000_000),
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
        perkiraan_total_min: 150_000 * jumlah_tamu,
        perkiraan_total_maks: 220_000 * jumlah_tamu,
        ...nilai("katering", 150_000 * jumlah_tamu),
        status: "perkiraan",
        sumber_url: "",
        diambil_pada: "2026-12-27",
        catatan: "Data contoh offline untuk rencana demo Kab. Bogor.",
      },
    ];
    const kandidatSemua: OpsiVendor["kandidat_simulasi"] = d.vendor.map((v) => {
      const brosur = v.kategori === "gedung" ? 28_000_000 : 200_000 * jumlah_tamu;
      return { id: v.id, nama: v.nama, kategori: v.kategori, kota_kab, simulasi: true, perkiraan_total_min: brosur, perkiraan_total_maks: brosur, ...nilai(v.kategori, brosur), bisa_ditanyai_bersama: false };
    });
    // rekamannya hanya untuk kota rencana contoh
    const sesuai = (x: { kategori: Kategori }) => kota_kab === r.kota_kab && (!kategori || x.kategori === kategori);
    return {
      rencana_id: r.id,
      kota_kab,
      jumlah_tamu,
      mode_demo: true,
      batas_anggaran_pesta: BATAS_PESTA,
      harga_per_tamu_rencana: r.harga_per_tamu,
      biaya_gedung_rencana: biayaGedung,
      kebutuhan_lain_rencana: r.kebutuhan_lain,
      kandidat_simulasi: kandidatSemua.filter(sesuai),
      acuan_vendor_nyata: acuanSemua.filter(sesuai),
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
    cariReferensi: tetap,
    rumahTerdekat: async () => structuredClone(penawaran.some((p) => p.biaya.length) ? REKAMAN[kategoriDituju]!.rumah : rumahContoh.awal) as HasilRumahTerdekat,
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
      temuan_penawaran_vendor: structuredClone(penawaran).map((p) => ({ ...p, dihitung: true })),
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
      const pesan = pesanKini();
      if (!pesan || !setujuBerdua("pesan_vendor", pesan.id)) throw belum();
      await tunggu();
      pesan.status = "terkirim";
      const rekam = REKAMAN[kategoriDituju]!.penawaran;
      const vendor_nama = pesan.vendor_nama_bebas ?? rekam.vendor_nama;
      penawaran = [{ ...rekam, pesan_id: pesan.id, vendor_nama, isi_asli: rekam.isi_asli.replaceAll(rekam.vendor_nama, vendor_nama), biaya: [] }];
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
      const draf = pesanKini();
      if (isi.objek === "pesan_vendor" && isi.keputusan !== "setuju" && r.status === "MENUNGGU_IZIN_KIRIM" && draf) {
        draf.status = "ditolak";
        r.status = "MENYUSUN_PESAN";
      }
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
    jalankanAgenStream: async (id, onAcaraAtauOpsi, opsi) => jalankanAgen(id, typeof onAcaraAtauOpsi === "function" ? opsi : onAcaraAtauOpsi),
    tanyaKopilot: tetap,
    tanyaKopilotStream: tetap,
    jalankanMutasiMentah: tetap,
    riwayat: async () => d.riwayat.slice(0, langkah),
  };
}
