import { describe, expect, it, vi } from "vitest";
import { RINCIAN_BIAYA } from "@/data/contoh";
import { isianDari, kolomBentrok, perubahanSaran } from "@/data/isian-profil";
import { GalatApi, buatKlienLangsung, susunIsiAgen } from "@/data/klien";
import { buatKlienContoh } from "@/data/klien-contoh";
import rekaman from "@/data/rekaman.json";
import type { AksiDisarankan, KandidatVendorSimulasi, Rencana, Skenario } from "@/data/tipe";
import { biayaGedungTampil, bisaPilihKandidat, pilihanAwalKandidat, urutKandidatVendor } from "@/data/turunan";

const dasar = structuredClone(rekaman.rencana) as unknown as Rencana;
const skenarioAwal = structuredClone(rekaman.skenarioAwal) as unknown as Skenario[];
const sesi = () => ({ token: async () => "token-uji", segarkan: async () => "token-uji" });
const jawabOk = (data: unknown) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: true, data })));
const jawabStream = (hasil: Record<string, unknown> = { mode_cadangan: true }) =>
  vi.fn<typeof fetch>(async () => new Response(`event: selesai\ndata: ${JSON.stringify(hasil)}\n\n`, { headers: { "Content-Type": "text/event-stream" } }));

describe("v2.4.0: pemisahan biaya_gedung", () => {
  it("memecah contoh non-katering Rp60 juta menjadi sewa gedung Rp25 juta dan kebutuhan lain Rp35 juta", () => {
    expect(dasar.biaya_gedung).toBe(25_000_000);
    expect(dasar.kebutuhan_lain).toBe(35_000_000);
    expect(RINCIAN_BIAYA.dasar).toEqual([
      { label: "Katering", nilai: 60_000_000 },
      { label: "Sewa venue / gedung", nilai: 25_000_000 },
      { label: "Kebutuhan lain", nilai: 35_000_000 },
    ]);
    expect(RINCIAN_BIAYA.brosur).toBe(120_000_000);

    const skenario300 = skenarioAwal.find((s) => s.jumlah_tamu === 300)!;
    expect(skenario300.detail_hitung.biaya_gedung).toBe(25_000_000);
    expect(skenario300.detail_hitung.biaya_brosur).toBe(120_000_000);
    expect(skenario300.bulan_menunggu).toBe(20);
  });

  it("mendukung biaya_gedung di isianDari, kolomBentrok, perubahanSaran, dan biayaGedungTampil", () => {
    const server = isianDari(dasar);
    expect(server.pesta.biaya_gedung).toBe(25_000_000);
    expect(isianDari({ ...dasar, biaya_gedung: undefined }).pesta.biaya_gedung).toBe(0);

    const bentrok = kolomBentrok(
      { pesta: { biaya_gedung: 20_000_000 }, dasar: { pesta: { biaya_gedung: 25_000_000 } } },
      { ...server, pesta: { ...server.pesta, biaya_gedung: 30_000_000 } },
    );
    expect(bentrok).toEqual(["Sewa venue / gedung (sekarang Rp30.000.000)"]);

    const aksi: AksiDisarankan = {
      id: "ubah_gedung",
      label: "Turunkan sewa gedung",
      deskripsi: "",
      jenis: "api_mutasi",
      method: "PUT",
      endpoint: `/api/rencana/${dasar.id}/pesta`,
      payload: { biaya_gedung: 20_000_000 },
    };
    expect(perubahanSaran(aksi, dasar)).toEqual([{ kolom: "Sewa venue / gedung", dari: "Rp25.000.000", ke: "Rp20.000.000" }]);

    const skenario300 = skenarioAwal.find((s) => s.jumlah_tamu === 300)!;
    expect(biayaGedungTampil(skenario300, 10_000_000)).toBe(25_000_000);
    expect(biayaGedungTampil({ detail_hitung: { ...skenario300.detail_hitung, biaya_gedung: undefined } }, 18_000_000)).toBe(18_000_000);
    expect(biayaGedungTampil(undefined, undefined)).toBe(0);
  });

  it("mengirim biaya_gedung lewat simpanPesta dan mengembalikannya di ringkasan keluarga offline", async () => {
    const minta = jawabOk({});
    const klien = buatKlienLangsung(sesi(), minta);
    const pesta = { ...isianDari(dasar).pesta, biaya_gedung: 22_000_000 };
    await klien.simpanPesta("r1", pesta);
    expect(String(minta.mock.calls[0][0])).toContain("/rencana/r1/pesta");
    expect(JSON.parse(String(minta.mock.calls[0][1]?.body))).toMatchObject({ biaya_gedung: 22_000_000 });

    const ringkasan = await buatKlienContoh(0).ringkasanKeluarga("contoh");
    expect(ringkasan.biaya_gedung).toBe(25_000_000);
  });
});

describe("v2.4.0: endpoint opsi-vendor", () => {
  it("mengirim header Bearer dan parameter kategori serta jumlah_tamu", async () => {
    const minta = jawabOk({
      rencana_id: "r1",
      kota_kab: "Kab. Bogor",
      jumlah_tamu: 250,
      mode_demo: true,
      batas_anggaran_pesta: 120_000_000,
      harga_per_tamu_rencana: 200_000,
      biaya_gedung_rencana: 25_000_000,
      kebutuhan_lain_rencana: 35_000_000,
      kandidat_simulasi: [],
      acuan_vendor_nyata: [],
      kombinasi_paket: [],
    });
    const klien = buatKlienLangsung(sesi(), minta);
    await klien.opsiVendor("r1", { kategori: "gedung", jumlah_tamu: 250 });

    const [url, init] = minta.mock.calls[0];
    expect(String(url)).toContain("/rencana/r1/opsi-vendor?kategori=gedung&jumlah_tamu=250");
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer token-uji");
  });

  it("klien contoh tidak membawa tautan rumah123 maupun batas_rahasia", async () => {
    const hasil = await buatKlienContoh(0).opsiVendor("contoh");
    const json = JSON.stringify(hasil);
    expect(json.toLowerCase()).not.toContain("rumah123");
    expect(json).not.toContain("batas_rahasia");
    expect(hasil.biaya_gedung_rencana).toBe(25_000_000);
    expect(hasil.kandidat_simulasi.length).toBeGreaterThan(0);
    expect(hasil.acuan_vendor_nyata.length).toBeGreaterThan(0);
    expect(hasil.kombinasi_paket.length).toBeGreaterThan(0);

    const hanyaGedung = await buatKlienContoh(0).opsiVendor("contoh", { kategori: "gedung" });
    expect(hanyaGedung.kandidat_simulasi.every((k) => k.kategori === "gedung")).toBe(true);
    expect(hanyaGedung.acuan_vendor_nyata.every((a) => a.kategori === "gedung")).toBe(true);
  });
});

describe("v2.4.0: pilihan vendor pada jalankanAgen dan jalankanAgenStream", () => {
  const id1 = "11111111-1111-4111-8111-111111111101";
  const id2 = "11111111-1111-4111-8111-111111111102";

  it("mendukung 2 vendor_ids unik dan menolak lebih dari 3 vendor_ids", async () => {
    expect(susunIsiAgen({ vendor_ids: [id1, id2, id1] })).toEqual({ vendor_ids: [id1, id2] });
    expect(() => susunIsiAgen({ vendor_ids: ["1", "2", "3", "4"] })).toThrow(GalatApi);

    const minta = jawabOk({ mode_cadangan: true });
    const klien = buatKlienLangsung(sesi(), minta);
    await klien.jalankanAgen("r1", { vendor_ids: [id1, id2] });
    expect(JSON.parse(String(minta.mock.calls[0][1]?.body))).toEqual({ vendor_ids: [id1, id2] });
  });

  it("mendukung vendor_pilihan (portal_vendor dan email_resend) di kedua overload jalankanAgenStream", async () => {
    const stream = jawabStream();
    const klien = buatKlienLangsung(sesi(), stream);
    const acara = vi.fn();

    await klien.jalankanAgenStream("r1", acara, {
      vendor_pilihan: { vendor_nama: "  Katering Melati  ", kategori: "katering", saluran: "portal_vendor" },
    });
    expect(JSON.parse(String(stream.mock.calls[0][1]?.body))).toEqual({
      vendor_pilihan: { vendor_nama: "Katering Melati", kategori: "katering", saluran: "portal_vendor" },
    });
    expect(acara).toHaveBeenCalledTimes(1);

    await klien.jalankanAgenStream("r1", {
      vendor_pilihan: {
        vendor_nama: "Gedung Melati",
        kategori: "gedung",
        saluran: "email_resend",
        email_tujuan: "  halo@melati.id  ",
      },
    });
    expect(JSON.parse(String(stream.mock.calls[1][1]?.body))).toEqual({
      vendor_pilihan: {
        vendor_nama: "Gedung Melati",
        kategori: "gedung",
        saluran: "email_resend",
        email_tujuan: "halo@melati.id",
      },
    });
  });

  it("menolak email_resend tanpa email_tujuan, nama terlalu pendek, dan vendor_ids + vendor_pilihan bersamaan", () => {
    expect(() =>
      susunIsiAgen({ vendor_pilihan: { vendor_nama: "Gedung Melati", saluran: "email_resend" } }),
    ).toThrowError(expect.objectContaining({ kode: "DATA_TIDAK_VALID" }));
    expect(() =>
      susunIsiAgen({ vendor_pilihan: { vendor_nama: "A", saluran: "portal_vendor" } }),
    ).toThrowError(expect.objectContaining({ kode: "DATA_TIDAK_VALID" }));
    expect(() =>
      susunIsiAgen({
        vendor_ids: [id1],
        vendor_pilihan: { vendor_nama: "Katering Melati", saluran: "portal_vendor" },
      }),
    ).toThrowError(expect.objectContaining({ kode: "DATA_TIDAK_VALID" }));
  });
});

describe("v2.4.0: urutan dan aturan pencentangan kandidat vendor", () => {
  const kandidat = (id: string, kategori: KandidatVendorSimulasi["kategori"], masuk: boolean | null, bersama = true): KandidatVendorSimulasi => ({
    id,
    nama: `Vendor ${id}`,
    kategori,
    kota_kab: "Kab. Bogor",
    simulasi: true,
    perkiraan_total_min: 50_000_000,
    perkiraan_total_maks: 60_000_000,
    masuk_kriteria: masuk,
    alasan_kriteria: "",
    bisa_ditanyai_bersama: bersama,
  });

  it("mengurutkan masuk kriteria, belum ada acuan, lalu lewat batas", () => {
    const daftar = [kandidat("lewat", "katering", false), kandidat("netral", "katering", null), kandidat("masuk", "katering", true)];
    expect(urutKandidatVendor(daftar).map((k) => k.id)).toEqual(["masuk", "netral", "lewat"]);
  });

  it("membatasi 1-3 katering simulasi bersama di mode demo dan melarang silang kategori atau >1 non-katering", () => {
    const k1 = kandidat("k1", "katering", true, true);
    const k2 = kandidat("k2", "katering", true, true);
    const k3 = kandidat("k3", "katering", true, true);
    const k4 = kandidat("k4", "katering", false, true);
    const g1 = kandidat("g1", "gedung", true, false);
    const g2 = kandidat("g2", "gedung", true, false);
    const semua = [k1, k2, k3, k4, g1, g2];

    expect(pilihanAwalKandidat(semua, true)).toEqual(["k1", "k2", "k3"]);
    expect(pilihanAwalKandidat(semua, false)).toEqual(["k1"]);

    expect(bisaPilihKandidat(k2, ["k1"], semua, true)).toBe(true);
    expect(bisaPilihKandidat(k4, ["k1", "k2", "k3"], semua, true)).toBe(false);
    expect(bisaPilihKandidat(g1, ["k1"], semua, true)).toBe(false);
    expect(bisaPilihKandidat(g2, ["g1"], semua, true)).toBe(false);
    expect(bisaPilihKandidat(k2, ["k1"], semua, false)).toBe(false);
  });
});
