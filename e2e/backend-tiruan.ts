import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { buatKlienContoh } from "@/data/klien-contoh";
import { KPR_KOSONG } from "@/data/katalog";
import rekaman from "@/data/rekaman.json";
import type { KateringDibandingkan, Penawaran, PerbandinganKatering, PesanVendor, Rencana, RencanaKpr, Skenario, StatusRencana } from "@/data/tipe";

/**
 * Pengganti `sejalan-be` dan login Supabase untuk pengujian E2E. Disimpan di memori, tanpa AI dan tanpa basis data.
 * Angkanya rekaman `rekaman.json`, jadi yang diuji di sini alur dan tampilan website. Hitungan uang diuji di `sejalan-be`.
 */

type Isi = Record<string, unknown>;
type Simpanan = { rencana: Rencana; pemilik: string; pasangan: string | null; penawaran: Penawaran[]; undangan: string; portal: string };
type Jawaban = { status?: number; data?: unknown; kode?: string; pesan?: string; acara?: [string, unknown][] };

const awal = rekaman as unknown as { rencana: Rencana; skenarioAwal: Skenario[]; skenarioAkhir: Skenario[]; pesan: PesanVendor; penawaran: Penawaran; riwayat: unknown[] };
const rekamanKlien = buatKlienContoh(0);
/** Tiga katering simulasi di Kab. Bogor dengan angka 300 tamu dari `sejalan-be`. Urut total terendah, yang belum pasti paling bawah. */
type KateringUji = Omit<KateringDibandingkan, "pesan_id" | "penawaran_id" | "terpilih" | "diusulkan"> & { isi: string };
const KATERING: KateringUji[] = [
  {
    vendor_nama: "Rasa Asri Catering (Simulasi)", status: "pasti", bisa_dipilih: true, harga_per_tamu: 200_000, harga_paket: 60_000_000, biaya_tambahan: 15_000_000, total: 75_000_000,
    belum_jelas: [], catatan: [], isi: awal.penawaran.isi_asli,
  },
  {
    vendor_nama: "Pawon Kirana Asih (Simulasi)", status: "pasti", bisa_dipilih: true, harga_per_tamu: 185_000, harga_paket: 55_500_000, biaya_tambahan: 21_655_000, total: 77_155_000,
    belum_jelas: [], catatan: [], isi: "Halo Kak, paket kami Rp185.000 per tamu. Belum termasuk layanan dan pajak 21%, sewa alat Rp10.000.000.",
  },
  {
    vendor_nama: "Saji Wening Prasmanan (Simulasi)", status: "belum_pasti", bisa_dipilih: true, harga_per_tamu: 150_000, harga_paket: 45_000_000, biaya_tambahan: 0, total: 45_000_000,
    // AI bisa mencatat satu kalimat sebagai dua biaya, yaitu listrik dan kebersihan
    belum_jelas: Array(2).fill("Biaya listrik pemanas dan kebersihan menyesuaikan kondisi gedung di hari H ya Kak."),
    catatan: ["Ada biaya yang disebut tanpa angka, jadi totalnya masih bisa naik.", "Vendor belum menulis soal pajak dan layanan. Tanyakan dulu."],
    isi: "Halo Kak, prasmanan kami Rp150.000 per tamu. Biaya listrik pemanas dan kebersihan menyesuaikan kondisi gedung di hari H ya Kak.",
  },
];
const semua = new Map<string, Simpanan>();

const tolak = (status: number, kode: string, pesan: string): Jawaban => ({ status, kode, pesan });
const jeda = (ms: number) => new Promise((lanjut) => setTimeout(lanjut, ms));

function buat(pemilik: string, isi: Isi): Simpanan {
  const nyata = isi.contoh === false;
  const id = randomUUID();
  const r = structuredClone(awal.rencana);
  r.id = id;
  r.mode_demo = !nyata;
  r.pihak = r.pihak.map((p) => ({ ...p, id: `${p.peran}-${id}`, nama: String((p.peran !== "keluarga" && isi[`nama_${p.peran}`]) || p.nama) }));
  if (nyata) Object.assign(r, { profil_dana: null, rencana_kpr: null, target_tamu: isi.target_tamu ?? r.target_tamu });
  const s: Simpanan = { rencana: r, pemilik, pasangan: null, penawaran: [], undangan: "", portal: "" };
  semua.set(id, s);
  return s;
}

/** Batas dana pribadi hanya dikirim ke pemiliknya, sama seperti backend asli. */
function tampilan(s: Simpanan, pengguna: string, sebagai: string | null): Rencana {
  const r = structuredClone(s.rencana);
  const nyata = r.mode_demo === false;
  r.peran_saya = nyata && pengguna === s.pasangan ? "calon_b" : "calon_a";
  const boleh = nyata ? r.pihak.find((p) => p.peran === r.peran_saya)?.id : sebagai;
  for (const p of r.pihak) {
    p.terhubung_perangkat = p.peran === "calon_a" || (p.peran === "calon_b" && s.pasangan !== null);
    if (p.masukan && p.id !== boleh) delete p.masukan.batas_rahasia;
  }
  return r;
}

const setujuBerdua = (r: Rencana, objek: string, objekId: string | null) =>
  ["calon_a", "calon_b"].every((peran) => {
    const id = r.pihak.find((p) => p.peran === peran)?.id;
    return r.persetujuan.some((x) => x.pihak_id === id && x.versi === r.versi && x.objek === objek && x.objek_id === objekId && x.keputusan === "setuju");
  });

const skenario = (r: Rencana, daftar: Skenario[]) => daftar.map((x) => ({ ...x, versi: r.versi }));

function naikVersi(r: Rencana) {
  r.versi += 1;
  r.persetujuan = [];
  if (r.status !== "DRAF") r.skenario = [];
}

const terkirimBersama = (r: Rencana) => r.pesan_vendor.filter((p) => p.kelompok_id && p.status === "terkirim");

function perbandingan(s: Simpanan): PerbandinganKatering | { ada_perbandingan: false; daftar: [] } {
  const r = s.rencana;
  const pesan = terkirimBersama(r);
  if (!pesan.length) return { ada_perbandingan: false, daftar: [] };
  const usulan = KATERING.find((k) => k.status === "pasti" && pesan.some((p) => p.vendor_nama_bebas === k.vendor_nama))?.vendor_nama ?? null;
  const daftar = KATERING.flatMap((k) => {
    const p = pesan.find((x) => x.vendor_nama_bebas === k.vendor_nama);
    if (!p) return [];
    return [{ ...k, isi: undefined, pesan_id: p.id, penawaran_id: s.penawaran.find((x) => x.pesan_id === p.id)?.id ?? null, terpilih: k.vendor_nama === r.vendor_terpilih, diusulkan: k.vendor_nama === usulan }];
  });
  return {
    ada_perbandingan: true, kelompok_id: pesan[0].kelompok_id!, jumlah_tamu: r.target_tamu, kota_kab: r.kota_kab, versi: r.versi,
    vendor_terpilih: r.vendor_terpilih ?? null, vendor_diusulkan: usulan,
    alasan_usulan: usulan ? `Total ${usulan} paling rendah di antara vendor yang harganya sudah jelas.` : "Belum ada vendor yang harganya cukup jelas untuk diusulkan.",
    daftar,
    acuan_harga: {
      kota_kab: r.kota_kab, min_per_tamu: 40_000, maks_per_tamu: 85_000, catatan: "Harga dari vendor sungguhan di kota ini.",
      sumber: [{ nama_item: "Prasmanan Contoh Nyata", harga_min: 40_000, harga_maks: 85_000, status: "terverifikasi", sumber_url: "https://contoh.test/katering", diambil_pada: "2026-12-24" }],
    },
    draf_tawaran: usulan ? "Apakah ada paket yang lebih dekat ke kisaran harga di kota kami?" : null,
  };
}

/** Memakai katering ini di hitungan. Hanya pilihan 300 tamu yang angkanya berbeda antar-katering. */
function pakaiKatering(s: Simpanan, nama: string | null) {
  s.rencana.vendor_terpilih = nama;
  s.rencana.skenario = skenario(s.rencana, awal.skenarioAkhir).map((x) => (nama?.startsWith("Pawon") && x.jumlah_tamu === 300 ? { ...x, biaya_pesta: 137_155_000 } : x));
  s.penawaran = s.penawaran.map((p) => ({ ...p, dihitung: p.vendor_nama === (nama ?? KATERING[0].vendor_nama) }));
}

function jalankanAgen(s: Simpanan, jumlahVendor: number) {
  const r = s.rencana;
  if (r.status === "DRAF") {
    r.skenario = skenario(r, awal.skenarioAwal);
    r.status = "MENUNGGU_BATAS";
  } else if (r.status === "MENYUSUN_PESAN" && jumlahVendor > 1 && r.mode_demo && r.kota_kab === "Kab. Bogor") {
    const kelompok_id = randomUUID();
    for (const k of KATERING.slice(0, jumlahVendor)) {
      const isi = `Halo ${k.vendor_nama}, kami berencana mengadakan pernikahan untuk ${r.target_tamu} tamu di ${r.kota_kab}. Mohon rincian harga paket dan semua biaya tambahannya.`;
      r.pesan_vendor.push({ id: randomUUID(), vendor_id: null, jumlah_tamu: r.target_tamu, isi, versi_rencana: r.versi, status: "draf", arah: "keluar", putaran: 1, saluran: "simulasi", vendor_nama_bebas: k.vendor_nama, kelompok_id });
    }
    r.status = "MENUNGGU_IZIN_KIRIM";
  } else if (r.status === "MENYUSUN_PESAN") {
    r.pesan_vendor.push({ ...awal.pesan, id: randomUUID(), versi_rencana: r.versi, status: "draf", arah: "keluar", putaran: 1, saluran: "portal_vendor", vendor_nama_bebas: "Katering Melati" });
    r.status = "MENUNGGU_IZIN_KIRIM";
  } else if (r.status === "MEMERIKSA_BIAYA" && terkirimBersama(r).length) {
    const h = perbandingan(s);
    pakaiKatering(s, h.ada_perbandingan ? h.vendor_diusulkan : null);
    r.status = "MENUNGGU_KUNCI";
  } else if (r.status === "MEMERIKSA_BIAYA") {
    s.penawaran = s.penawaran.map((p) => ({ ...p, biaya: awal.penawaran.biaya, dihitung: true }));
    r.skenario = skenario(r, awal.skenarioAkhir);
    r.status = "MENUNGGU_KUNCI";
  }
}

async function jawab(metode: string, url: URL, isi: Isi, pengguna: string, kodePortal: string): Promise<Jawaban> {
  const [, , wilayah, id, ...sisa] = url.pathname.split("/");
  const aksi = `${metode} ${sisa.join("/")}`;

  if (wilayah === "uji") {
    // jalan pintas pengujian: menaruh rencana di status tertentu tanpa mengulang semua langkahnya
    const s = semua.get(id);
    if (!s) return tolak(404, "TIDAK_DITEMUKAN", "Rencana uji tidak ada.");
    if (isi.rencana) {
      Object.assign(s.rencana, isi.rencana);
      return { data: {} };
    }
    s.rencana.status = isi.status as StatusRencana;
    s.rencana.skenario = skenario(s.rencana, awal.skenarioAkhir);
    s.rencana.profil_dana = awal.rencana.profil_dana;
    s.rencana.rencana_kpr = { ...KPR_KOSONG, ...awal.rencana.rencana_kpr, ...(isi.kpr as Partial<RencanaKpr> | undefined) };
    return { data: {} };
  }
  if (wilayah === "kesehatan") return { data: { email_resend: { aktif: false } } };
  if (wilayah === "vendor") {
    const ada = url.searchParams.get("kota_kab") === "Kab. Bogor";
    return { data: { daftar: ada ? KATERING.map((k) => ({ id: k.vendor_nama, nama: k.vendor_nama, kategori: "katering" })) : [] } };
  }
  if (wilayah === "kpr") return { data: await rekamanKlien.subsidi(awal.rencana) };
  if (wilayah === "rumah") return { data: await rekamanKlien.katalogRumah() };

  if (wilayah === "portal-vendor") {
    const kode = String(metode === "GET" ? kodePortal : isi.kode);
    const s = [...semua.values()].find((x) => x.portal && x.portal === kode);
    if (!s) return tolak(404, "TIDAK_DITEMUKAN", "Kode portal vendor tidak dikenal.");
    const r = s.rencana;
    if (metode === "POST") {
      const terkirim = r.pesan_vendor.findLast((p) => p.arah !== "masuk");
      s.penawaran.push({ ...awal.penawaran, id: randomUUID(), pesan_id: terkirim?.id ?? null, vendor_nama: String(isi.vendor_nama), sumber: "portal_vendor", isi_asli: String(isi.isi_balasan), biaya: [] } as Penawaran);
      r.status = "MEMERIKSA_BIAYA";
      return { data: {} };
    }
    const pesan = r.pesan_vendor.filter((p) => p.status === "terkirim").map((p) => ({ arah: "keluar", putaran: 1, saluran: "portal_vendor", dibuat: new Date().toISOString(), ...p }));
    return { data: { rencana_id: r.id, kota_kab: r.kota_kab, target_tamu: r.target_tamu, nama_pasangan: "Pasangan", mode_demo: r.mode_demo, vendor_nama: "Katering Melati", status: r.status, pesan } };
  }

  if (wilayah === "pesan") {
    const s = [...semua.values()].find((x) => x.rencana.pesan_vendor.some((p) => p.id === id));
    const p = s?.rencana.pesan_vendor.find((x) => x.id === id);
    if (!s || !p) return tolak(404, "TIDAK_DITEMUKAN", "Pesan tidak ada.");
    if (p.kelompok_id) return tolak(409, "STATUS_TIDAK_SAH", "Pesan ini dikirim bersama kelompoknya.");
    if (!setujuBerdua(s.rencana, "pesan_vendor", id)) return tolak(409, "BELUM_DISETUJUI", "Kedua calon pengantin wajib setuju dulu.");
    p.status = "terkirim";
    p.dikirim_pada = new Date().toISOString();
    s.rencana.status = "MENUNGGU_BALASAN";
    return { data: { status: "terkirim" } };
  }

  if (wilayah !== "rencana") return tolak(404, "TIDAK_DITEMUKAN", "Alamat tidak dikenal.");
  if (!pengguna) return tolak(401, "BELUM_MASUK", "Sesi tidak dikenal.");
  if (!id) {
    if (metode === "POST") {
      const baru = buat(pengguna, isi);
      return { data: tampilan(baru, pengguna, baru.rencana.pihak.find((p) => p.peran === "calon_a")?.id ?? null) };
    }
    const daftar = [...semua.values()].filter((s) => s.pemilik === pengguna || s.pasangan === pengguna).reverse();
    return { data: { daftar: daftar.map(({ rencana: r }) => ({ id: r.id, status: r.status, versi: r.versi, kota_kab: r.kota_kab, target_tamu: r.target_tamu, mode_demo: r.mode_demo })) } };
  }
  if (id === "gabung") {
    const s = [...semua.values()].find((x) => x.undangan && x.undangan === isi.kode);
    if (!s) return tolak(404, "TIDAK_DITEMUKAN", "Kode undangan tidak dikenal atau sudah dipakai.");
    s.pasangan = pengguna;
    s.undangan = "";
    const b = s.rencana.pihak.find((p) => p.peran === "calon_b")!;
    return { data: { rencana_id: s.rencana.id, pihak_id: b.id, peran: "calon_b", nama: b.nama } };
  }

  const s = semua.get(id);
  if (!s || (s.pemilik !== pengguna && s.pasangan !== pengguna)) return tolak(404, "TIDAK_DITEMUKAN", "Rencana tidak ditemukan atau bukan milik sesi Anda.");
  const r = s.rencana;
  if (metode === "POST" && sisa[0] === "kelompok-pesan") {
    const pesan = r.pesan_vendor.filter((p) => p.kelompok_id === sisa[1] && p.status !== "ditolak");
    if (!pesan.length) return tolak(404, "TIDAK_DITEMUKAN", "Kelompok pesan tidak ada.");
    if (pesan[0].status === "terkirim") return { data: { status: "SUDAH_TERKIRIM", kelompok_id: sisa[1] } };
    if (!pesan.every((p) => setujuBerdua(r, "pesan_vendor", p.id))) return tolak(409, "BELUM_DISETUJUI", "Kedua calon pengantin wajib setuju dulu.");
    for (const p of pesan) {
      Object.assign(p, { status: "terkirim", dikirim_pada: new Date().toISOString() });
      const k = KATERING.find((x) => x.vendor_nama === p.vendor_nama_bebas)!;
      s.penawaran.push({ ...awal.penawaran, id: randomUUID(), pesan_id: p.id, vendor_nama: k.vendor_nama, isi_asli: k.isi, biaya: k === KATERING[0] ? awal.penawaran.biaya : [], dihitung: false });
    }
    r.status = "MEMERIKSA_BIAYA";
    return { data: { status: "terkirim", kelompok_id: sisa[1] } };
  }
  switch (aksi) {
    case "GET ":
      return { data: tampilan(s, pengguna, url.searchParams.get("sebagai")) };
    case "DELETE ":
      semua.delete(id);
      return { data: {} };
    case "PUT pesta":
      Object.assign(r, isi);
      naikVersi(r);
      return { data: {} };
    case "PUT profil":
      r.profil_dana = isi as Rencana["profil_dana"];
      naikVersi(r);
      return { data: {} };
    case "PUT kpr":
      if (isi.jenis === "biasa" && Number(isi.tenor_tahun) > 30) return tolak(400, "DATA_TIDAK_VALID", "Tenor KPR biasa paling lama 30 tahun.");
      r.rencana_kpr = { ...KPR_KOSONG, ...isi };
      naikVersi(r);
      return { data: {} };
    case "PUT masukan": {
      const p = r.pihak.find((x) => x.id === isi.pihak_id);
      if (p) p.masukan = { wajib: isi.wajib as string[], bisa_ditawar: isi.bisa_ditawar as string[], batas_rahasia: isi.batas_rahasia as number | null };
      naikVersi(r);
      return { data: {} };
    }
    case "POST skenario":
      r.skenario = skenario(r, awal.skenarioAwal);
      return { data: {} };
    case "GET komparasi-dp":
      return { data: await rekamanKlien.komparasi(id) };
    case "GET rumah-terdekat":
      return { data: await rekamanKlien.rumahTerdekat(id) };
    case "GET ringkasan-keluarga":
      return { data: { ...(await rekamanKlien.ringkasanKeluarga(id)), skenario: r.skenario, status: r.status } };
    case "GET penawaran":
      return { data: { daftar: s.penawaran } };
    case "GET riwayat-agen":
      return { data: { daftar: r.status === "DRAF" ? [] : awal.riwayat } };
    case "POST persetujuan": {
      if (isi.versi !== r.versi) return tolak(409, "VERSI_BERUBAH", "Rencana sudah berubah. Muat ulang halaman.");
      if (isi.kelompok_id && isi.objek_id) return tolak(400, "DATA_TIDAK_VALID", "Pilih satu: objek_id atau kelompok_id.");
      const { kelompok_id, ...suara } = isi as Rencana["persetujuan"][number] & { kelompok_id?: string };
      if (suara.objek === "rencana_akhir" && suara.keputusan === "setuju" && terkirimBersama(r).length && !r.vendor_terpilih) return tolak(409, "STATUS_TIDAK_SAH", "Pilih vendor dulu.");
      const objekId = kelompok_id ? r.pesan_vendor.filter((p) => p.kelompok_id === kelompok_id && p.status === "draf").map((p) => p.id) : [suara.objek_id ?? null];
      for (const objek_id of objekId) {
        r.persetujuan = r.persetujuan.filter((x) => !(x.pihak_id === suara.pihak_id && x.objek === suara.objek && x.objek_id === objek_id));
        r.persetujuan.push({ ...suara, objek_id });
      }
      if (suara.objek === "pesan_vendor" && suara.keputusan !== "setuju") {
        for (const p of r.pesan_vendor) if (objekId.includes(p.id) && p.status === "draf") p.status = "ditolak";
        if (r.status === "MENUNGGU_IZIN_KIRIM" && !r.pesan_vendor.some((p) => p.status === "draf")) r.status = "MENYUSUN_PESAN";
      }
      if (r.status === "MENUNGGU_BATAS" && setujuBerdua(r, "batas_pesta", null)) r.status = "MENYUSUN_PESAN";
      return { data: {} };
    }
    case "GET perbandingan-vendor":
      return { data: perbandingan(s) };
    case "POST vendor-terpilih": {
      const p = r.pesan_vendor.find((x) => x.id === isi.pesan_id);
      if (!p || r.status !== "MENUNGGU_KUNCI") return tolak(409, "STATUS_TIDAK_SAH", "Vendor belum bisa dipilih.");
      const akhir = r.persetujuan.filter((x) => x.objek === "rencana_akhir" && x.keputusan === "setuju");
      for (const x of akhir) x.keputusan = "ubah";
      pakaiKatering(s, p.vendor_nama_bebas ?? null);
      return { data: { persetujuan_dibatalkan: akhir.length, skenario: r.skenario, perbandingan: perbandingan(s) } };
    }
    case "POST pesan/nego": {
      const lama = s.penawaran.find((x) => x.id === isi.penawaran_id);
      r.pesan_vendor.push({ id: randomUUID(), vendor_id: null, jumlah_tamu: r.target_tamu, isi: `Mohon opsi harga lain. ${String(isi.catatan_tambahan ?? "")}`, versi_rencana: r.versi, status: "draf", arah: "keluar", putaran: 2, saluran: "simulasi", vendor_nama_bebas: lama?.vendor_nama ?? "Vendor", kelompok_id: null });
      r.status = "MENUNGGU_IZIN_KIRIM";
      return { data: {} };
    }
    case "POST kunci":
      if (!r.skenario.some((x) => setujuBerdua(r, "rencana_akhir", x.id))) return tolak(409, "BELUM_DISETUJUI", "Kedua calon pengantin wajib setuju dulu.");
      r.status = "TERKUNCI";
      return { data: {} };
    case "POST undangan-pasangan":
      s.undangan = randomUUID();
      return { data: { rencana_id: id, pihak_id: "calon_b", nama: "Pasangan", kode: s.undangan, jalur_gabung: `/gabung?kode=${s.undangan}`, catatan: "" } };
    case "POST portal-vendor/kode":
      s.portal = randomUUID().slice(0, 8).toUpperCase();
      return { data: { rencana_id: id, kode_portal: s.portal, jalur_portal: `/portal-vendor?kode=${s.portal}` } };
    case "POST agen/stream":
      await jeda(300);
      jalankanAgen(s, Number(isi.jumlah_vendor ?? 1));
      return { acara: [["selesai", { mode_cadangan: true }]] };
    case "POST agen/tanya/stream": {
      const pertanyaan = String(isi.pertanyaan);
      // pertanyaan ini sengaja tidak pernah selesai, untuk menguji tombol berhenti
      await jeda(pertanyaan.includes("lama") ? 60_000 : 200);
      // pencarian web berhasil untuk "katering", dan gagal untuk "bunga" walau AI tetap menjawab
      if (/katering|bunga/.test(pertanyaan)) {
        const gagal = pertanyaan.includes("bunga");
        const alat = "cari_referensi_pasar_live";
        return { acara: [["selesai", { jawaban: "Ini kisaran harganya.", aksi_disarankan: [], alat_dipanggil: [{ alat, durasi_ms: 12 }], penyedia_ai: "gemini", mode_cadangan: false, versi: r.versi, sumber_referensi: [{ judul: "Contoh sumber", url: "https://contoh.test/harga", domain: "contoh.test" }], data_simulasi: { [alat]: { topik: gagal ? "bunga_kpr" : "vendor_pesta", mode_cadangan: gagal } } }]] };
      }
      return { acara: [["selesai", { jawaban: pertanyaan.includes("kosong") ? " " : "Batas aman kalian 250 tamu.", aksi_disarankan: [], alat_dipanggil: [{ alat: "hitung_skenario", durasi_ms: 12 }], penyedia_ai: "gemini", mode_cadangan: false, versi: r.versi }]] };
    }
    default:
      return tolak(404, "TIDAK_DITEMUKAN", "Alamat tidak dikenal.");
  }
}

const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString("base64url");

function sesiTamu() {
  const id = randomUUID();
  const habis = Math.floor(Date.now() / 1000) + 36_000;
  const user = { id, aud: "authenticated", role: "authenticated", is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
  return { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id, exp: habis })}.uji`, token_type: "bearer", expires_in: 36_000, expires_at: habis, refresh_token: id, user };
}

function penggunaDari(req: IncomingMessage): string {
  const muatan = req.headers.authorization?.split(".")[1];
  try {
    return muatan ? String((JSON.parse(Buffer.from(muatan, "base64url").toString()) as { sub: string }).sub) : "";
  } catch {
    return "";
  }
}

async function layani(req: IncomingMessage, res: ServerResponse) {
  const kepala = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
  const json = (status: number, x: unknown) => res.writeHead(status, { ...kepala, "Content-Type": "application/json" }).end(JSON.stringify(x));
  const url = new URL(req.url ?? "/", "http://localhost");
  if (req.method === "OPTIONS" || url.pathname === "/auth/v1/logout") return res.writeHead(204, kepala).end();
  if (url.pathname.startsWith("/auth/v1/")) return json(200, sesiTamu());

  let teks = "";
  for await (const potongan of req) teks += String(potongan);
  const j = await jawab(req.method ?? "GET", url, teks ? (JSON.parse(teks) as Isi) : {}, penggunaDari(req), String(req.headers["x-kode-portal"] ?? ""));
  if (j.acara) return res.writeHead(200, { "Content-Type": "text/event-stream" }).end(j.acara.map(([nama, data]) => `event: ${nama}\ndata: ${JSON.stringify(data)}\n\n`).join(""));
  if (j.kode) return json(j.status ?? 500, { ok: false, kode: j.kode, pesan: j.pesan });
  json(200, { ok: true, data: j.data });
}

export function jalankanBackendTiruan(port: number): Promise<() => Promise<void>> {
  const server = createServer((req, res) => {
    layani(req, res).catch((e: unknown) => {
      console.error("backend tiruan:", e);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
  });
  return new Promise((siap, gagal) => {
    server.once("error", gagal);
    server.listen(port, () =>
      siap(
        () =>
          new Promise((tutup) => {
            server.close(() => tutup());
            server.closeAllConnections();
          }),
      ),
    );
  });
}
