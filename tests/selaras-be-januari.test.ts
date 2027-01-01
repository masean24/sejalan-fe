import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { KalimatBalasan } from "@/app/penawaran/BandingkanVendor";
import { IsiRingkasan } from "@/app/persetujuan/LembarRingkasan";
import { buatKlienLangsung, pesanTunggu, type Klien, type Setuju } from "@/data/klien";
import { buatKlienContoh } from "@/data/klien-contoh";
import { alasanTanpaEmail, keadaanPilihVendor, pilihanSaluran, vendorDariPaket, vendorIdDraf } from "@/data/pesan-vendor";
import rekaman from "@/data/rekaman.json";
import { drafBasi, selaraskanVersi } from "@/data/selaras";
import type { Biaya, PesanVendor, Rencana, RingkasanKeluarga, Skenario, StatusRencana } from "@/data/tipe";
import { asalReferensi, pecahBalasan, pesanAktif } from "@/data/turunan";
import { emailSah } from "@/lib/email";

/** Perbaikan integrasi dengan sejalan-be PR #5 (1 Januari 2027). */

const skenario = rekaman.skenarioAwal as unknown as Skenario[];
const pesan = (x: Partial<PesanVendor>): PesanVendor => ({ ...(rekaman.pesan as unknown as PesanVendor), arah: "keluar", ...x });

/**
 * Meniru aturan versi di sejalan-be: saat versi naik, skenario kosong tetapi status dan draf lama tetap.
 * Persetujuan "ubah" memundurkan status, dan pesan vendor harus disebut nomornya.
 */
function backendMini(ubah: Partial<Rencana> & { status: StatusRencana }) {
  const r: Rencana = { ...(structuredClone(rekaman.rencana) as unknown as Rencana), versi: 2, skenario: [], persetujuan: [], pesan_vendor: [], ...ubah };
  const dipanggil: string[] = [];
  const klien = {
    rencana: async () => structuredClone(r),
    setujui: async (_: string, isi: Setuju) => {
      const dituju = isi.kelompok_id ?? isi.objek_id ?? null;
      dipanggil.push(`${isi.keputusan} ${isi.objek} ${dituju}`);
      expect(isi.versi).toBe(r.versi);
      if (isi.objek === "pesan_vendor") {
        if (dituju === null) throw new Error("Persetujuan pesan vendor harus menyebut pesan yang disetujui.");
        for (const p of r.pesan_vendor) if (p.id === dituju || p.kelompok_id === dituju) p.status = "ditolak";
        r.status = "MENYUSUN_PESAN";
      } else if (r.status === "MENUNGGU_KUNCI") r.status = "MEMERIKSA_BIAYA";
    },
    hitungSkenario: async () => {
      dipanggil.push("hitung");
      r.skenario = skenario.map((s) => ({ ...s, versi: r.versi }));
    },
  } as unknown as Klien;
  return { r, klien, dipanggil };
}

describe("P0: versi rencana naik di tengah jalan", () => {
  it("dari MENUNGGU_KUNCI, usulan akhir ditarik dan skenario dihitung, jadi halaman Setujui tidak kosong", async () => {
    const b = backendMini({ status: "MENUNGGU_KUNCI" });
    await selaraskanVersi(b.klien, "r", "calon_b");
    expect(b.dipanggil).toEqual(["ubah rencana_akhir null", "hitung"]);
    expect(b.r.status).toBe("MEMERIKSA_BIAYA");
    expect(b.r.skenario).toHaveLength(3);
  });

  it("dari MENUNGGU_IZIN_KIRIM, draf versi lama ditolak, jadi halaman Pesan tidak macet", async () => {
    const b = backendMini({ status: "MENUNGGU_IZIN_KIRIM", pesan_vendor: [pesan({ id: "lama", versi_rencana: 1 })] });
    expect(pesanAktif(b.r)).toBeUndefined();
    await selaraskanVersi(b.klien, "r", "calon_a");
    expect(b.dipanggil).toEqual(["ubah pesan_vendor lama", "hitung"]);
    expect(b.r.status).toBe("MENYUSUN_PESAN");
    expect(b.r.skenario).toHaveLength(3);
  });

  it("draf kelompok ditolak sekali lewat kelompoknya", async () => {
    const anggota = ["a", "b", "c"].map((id) => pesan({ id, versi_rencana: 1, kelompok_id: "k1" }));
    const b = backendMini({ status: "MENUNGGU_IZIN_KIRIM", pesan_vendor: anggota });
    await selaraskanVersi(b.klien, "r", "calon_a");
    expect(b.dipanggil).toEqual(["ubah pesan_vendor k1", "hitung"]);
  });

  it("dari MENUNGGU_BALASAN, skenario dihitung tanpa menyentuh pesan yang sudah terkirim", async () => {
    const b = backendMini({ status: "MENUNGGU_BALASAN", pesan_vendor: [pesan({ id: "kirim", versi_rencana: 1, status: "terkirim" })] });
    await selaraskanVersi(b.klien, "r", "calon_a");
    expect(b.dipanggil).toEqual(["hitung"]);
    expect(b.r.status).toBe("MENUNGGU_BALASAN");
    expect(b.r.pesan_vendor[0].status).toBe("terkirim");
  });

  it.each(["MENUNGGU_BATAS", "MENYUSUN_PESAN", "MEMERIKSA_BIAYA"] as const)("dari %s, skenario dihitung lagi", async (status) => {
    const b = backendMini({ status });
    await selaraskanVersi(b.klien, "r", "calon_a");
    expect(b.dipanggil).toEqual(["hitung"]);
    expect(b.r.status).toBe(status);
  });

  it("tidak melakukan apa pun bila versinya sudah lengkap, masih DRAF, atau terkunci", async () => {
    const lengkap = skenario.map((s) => ({ ...s, versi: 2 }));
    for (const ubah of [{ status: "MENUNGGU_KUNCI", skenario: lengkap }, { status: "DRAF" }, { status: "TERKUNCI" }] as const) {
      const b = backendMini(ubah);
      await selaraskanVersi(b.klien, "r", "calon_a");
      expect(b.dipanggil).toEqual([]);
    }
  });

  it("draf yang masih berlaku tidak ikut ditarik", () => {
    const { r } = backendMini({ status: "MENUNGGU_IZIN_KIRIM", pesan_vendor: [pesan({ id: "lama", versi_rencana: 1 }), pesan({ id: "baru", versi_rencana: 2 })] });
    expect(drafBasi(r)).toEqual([]);
  });
});

describe("P1: pilihan vendor saat agen gagal", () => {
  const dasar = { menulis: true, adaOpsi: true, sibuk: null, galatAgen: null, agenTerputus: false };

  it.each(["Format email vendor tidak valid.", "Terlalu banyak permintaan. Tunggu 45 detik, lalu coba lagi."])("tetap tampil dengan alasannya: %s", (galatAgen) => {
    expect(keadaanPilihVendor({ ...dasar, galatAgen })).toEqual({ pilihSendiri: true, tampil: true, ditolak: galatAgen });
  });

  it("disembunyikan selama agen bekerja, atau saat sambungan putus dan agen mungkin masih bekerja", () => {
    expect(keadaanPilihVendor({ ...dasar, sibuk: "agen" }).tampil).toBe(false);
    expect(keadaanPilihVendor({ ...dasar, galatAgen: "Sambungan terputus.", agenTerputus: true })).toMatchObject({ pilihSendiri: true, tampil: false, ditolak: null });
    expect(keadaanPilihVendor({ ...dasar, adaOpsi: false })).toMatchObject({ pilihSendiri: false, tampil: false });
  });

  it.each(["nama@vendor.id", " halo.kami+nikah@katering-melati.co.id "])("menerima email %s", (x) => expect(emailSah(x)).toBe(true));
  it.each(["a@@b.com", "a@b..c", "a@b..com", "a.@b.com", ".a@b.com", "a@-b.com", "a@b.c", "a b@c.com", "tanpa-domain", ""])("menolak email %s seperti backend", (x) => expect(emailSah(x)).toBe(false));
});

describe("P1: saluran di Mode Nyata dan rencana contoh", () => {
  const nilai = (x: ReturnType<typeof pilihanSaluran>) => x.filter((p) => !p.mati).map((p) => p.nilai);

  it("vendor simulasi hanya ditawarkan di rencana contoh", () => {
    expect(pilihanSaluran(true, null).map((p) => p.nilai)).toEqual(["portal_vendor", "email_resend"]);
    expect(nilai(pilihanSaluran(false, "contoh"))).toEqual(["simulasi", "portal_vendor"]);
  });

  it("email mati sampai Mode Nyata, server siap, dan pasangan bergabung", () => {
    const siap = { modeNyata: true, pasanganGabung: true, emailAktif: true };
    expect(alasanTanpaEmail(siap)).toBeNull();
    expect(alasanTanpaEmail({ ...siap, pasanganGabung: false })).toBe("pasangan");
    expect(alasanTanpaEmail({ ...siap, modeNyata: false })).toBe("contoh");
    expect(alasanTanpaEmail({ ...siap, emailAktif: false })).toBe("server");
    expect(nilai(pilihanSaluran(true, "pasangan"))).toEqual(["portal_vendor"]);
    expect(nilai(pilihanSaluran(true, null))).toEqual(["portal_vendor", "email_resend"]);
  });

  it("nomor vendor lama tidak ikut saat nama atau salurannya diganti", () => {
    const vendor = [
      { id: "v1", nama: "Rasa Asri", kategori: "katering" as const },
      { id: "v2", nama: "Aula Teduh", kategori: "gedung" as const },
    ];
    const lama = pesan({ vendor_id: "v1", vendor_nama_bebas: null, saluran: "simulasi" });
    expect(vendorIdDraf(lama, { vendor_nama_bebas: "Rasa Asri", saluran: "simulasi" }, vendor)).toBe("v1");
    expect(vendorIdDraf(lama, { vendor_nama_bebas: "Katering Melati", saluran: "simulasi" }, vendor)).toBeUndefined();
    expect(vendorIdDraf(lama, { vendor_nama_bebas: "Rasa Asri", saluran: "portal_vendor" }, vendor)).toBeUndefined();
    // vendor simulasi yang dikenal dibalas oleh vendor itu sendiri
    expect(vendorIdDraf(lama, { vendor_nama_bebas: "Aula Teduh", saluran: "simulasi" }, vendor)).toBe("v2");
    expect(vendorIdDraf(undefined, { vendor_nama_bebas: "Katering Melati", saluran: "portal_vendor" }, vendor)).toBeUndefined();
  });

  it("baris kombinasi paket menjadi nama dan jenis vendor", () => {
    expect(vendorDariPaket({ kategori: "katering", nama_item: "Jagarasa Catering - Prasmanan Reguler (300 tamu)" })).toEqual({ nama: "Jagarasa Catering - Prasmanan Reguler", kategori: "katering" });
    expect(vendorDariPaket({ kategori: "wo", nama_item: "WO Hari-H" })).toEqual({ nama: "WO Hari-H", kategori: "wo" });
    expect(vendorDariPaket({ kategori: "jenis_baru", nama_item: "X" }).kategori).toBe("lain");
  });
});

describe("P2: balasan vendor dan ringkasan keluarga", () => {
  const biaya = (id: string, kutipan: string, nilai: number | null = null): Biaya => ({ id, jenis: id, nilai, kutipan, perlu_ditanyakan: nilai === null });
  const KALIMAT = "Biaya listrik pemanas dan kebersihan menyesuaikan kondisi gedung di hari H ya Kak.";

  it("dua biaya dengan kutipan yang sama menempel di satu kalimat", () => {
    const isi = `Prasmanan kami Rp150.000 per tamu. ${KALIMAT}`;
    const p = pecahBalasan(isi, [biaya("listrik", KALIMAT), biaya("kebersihan", KALIMAT)]);
    expect(p.map((x) => x.teks)).toEqual(["Prasmanan kami Rp150.000 per tamu.", KALIMAT]);
    expect(p[1].biaya.map((b) => b.id)).toEqual(["listrik", "kebersihan"]);

    const tampil = renderToStaticMarkup(createElement(KalimatBalasan, { isi, biaya: [biaya("listrik_pemanas", KALIMAT), biaya("kebersihan", KALIMAT)] }));
    expect(tampil.split(KALIMAT)).toHaveLength(2);
    expect(tampil).toContain("Listrik pemanas: ");
    expect(tampil).toContain("Kebersihan: ");
  });

  it("kutipan yang melintasi dua kalimat hanya ditambahkan sekali", () => {
    const kutipan = "Genset Rp3.000.000. Lembur Rp500.000.";
    const p = pecahBalasan(`${kutipan} Terima kasih.`, [biaya("genset", kutipan, 3_000_000), biaya("lembur", kutipan, 500_000)]);
    expect(p.filter((x) => x.biaya.length)).toEqual([{ teks: kutipan, biaya: [expect.objectContaining({ id: "genset" }), expect.objectContaining({ id: "lembur" })] }]);
  });

  it("ringkasan keluarga hanya memuat vendor yang masuk hitungan", async () => {
    const r = await buatKlienContoh(0).ringkasanKeluarga("contoh");
    const temuan = (vendor_nama: string, dihitung?: boolean) => ({ vendor_nama, kategori: "katering" as const, sumber: "simulasi", dihitung, biaya: [biaya("katering", "k", 60_000_000)] });
    const ringkasan: RingkasanKeluarga = { ...r, temuan_penawaran_vendor: [temuan("Katering Dipakai", true), temuan("Katering Lain", false), temuan("Chat Tempelan")] };
    const tampil = renderToStaticMarkup(createElement(IsiRingkasan, { ringkasan }));
    expect(tampil).toContain("Katering Dipakai");
    expect(tampil).not.toContain("Katering Lain");
    expect(tampil).not.toContain("Chat Tempelan");

    const kosong = renderToStaticMarkup(createElement(IsiRingkasan, { ringkasan: { ...ringkasan, temuan_penawaran_vendor: [temuan("Katering Lain", false)] } }));
    expect(kosong).not.toContain("Rincian penawaran vendor");
  });
});

describe("kontrak API v2.4.0 setelah PR #5", () => {
  const sesi = () => ({ token: async () => "token-uji", segarkan: async () => "token-uji" });
  const jawab = (data: unknown) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: true, data })));
  const alamat = (minta: ReturnType<typeof jawab>, ke = 0) => decodeURIComponent(String(minta.mock.calls[ke][0]).replaceAll("+", " "));

  it("opsiVendor meneruskan kota yang sedang dipilih", async () => {
    const minta = jawab({});
    await buatKlienLangsung(sesi(), minta).opsiVendor("r1", { kategori: "gedung", jumlah_tamu: 200, kota_kab: "Kota Depok" });
    expect(alamat(minta)).toContain("/rencana/r1/opsi-vendor?kategori=gedung&jumlah_tamu=200&kota_kab=Kota Depok");
  });

  it("komparasi uang muka menyertakan pilihan pasangan hanya bila berbeda dari 10, 15, dan 20%", async () => {
    const minta = jawab({});
    const klien = buatKlienLangsung(sesi(), minta);
    for (const bp of [2500, 1200, 1500, undefined]) await klien.komparasi("r1", bp);
    expect([0, 1, 2, 3].map((i) => alamat(minta, i).split("/komparasi-dp")[1])).toEqual(["?daftar_dp_bp=1000,1500,2000,2500", "?daftar_dp_bp=1000,1200,1500,2000", "", ""]);
  });

  it("pencarian harga pasar memakai alamat publik, tanpa token pasangan", async () => {
    const minta = jawab({ ringkasan: "", sumber: [] });
    await buatKlienLangsung(sesi(), minta).cariReferensi("promo bunga KPR terbaru", "bunga_kpr");
    expect(alamat(minta)).toContain("/referensi/cari?kueri=promo bunga KPR terbaru&topik=bunga_kpr");
    expect(new Headers(minta.mock.calls[0][1]?.headers).has("Authorization")).toBe(false);
    expect(asalReferensi({ topik: "bunga_kpr", mode_cadangan: false }).label).toBe("Dari web dan catatan Sejalan");
    expect(asalReferensi({ topik: "vendor_pesta", mode_cadangan: false })).toEqual({ label: "Dari pencarian web", dariWeb: true });
    expect(asalReferensi({ topik: "vendor_pesta", mode_cadangan: true }).label).toBe("Dari catatan Sejalan");
  });

  it("galat di tengah stream memakai status dari server, dan 500 bila server lama tidak mengirimnya", async () => {
    const stream = (data: object) => vi.fn<typeof fetch>(async () => new Response(`event: galat\ndata: ${JSON.stringify(data)}\n\n`, { headers: { "Content-Type": "text/event-stream" } }));
    const jalankan = (data: object) => buatKlienLangsung(sesi(), stream(data)).jalankanAgenStream("r1");
    await expect(jalankan({ ok: false, kode: "BATAS_PEMAKAIAN", pesan: "Batas hari ini habis.", status: 429 })).rejects.toMatchObject({ kode: "BATAS_PEMAKAIAN", status: 429 });
    await expect(jalankan({ ok: false, kode: "KESALAHAN_SERVER", pesan: "Gagal." })).rejects.toMatchObject({ status: 500 });
  });

  it("detak dari server di tengah stream diabaikan", async () => {
    const acara = vi.fn();
    const isi = `: ping\n\nevent: pikiran_agen\ndata: {"pesan":"Menghitung"}\n\n: ping\n\nevent: selesai\ndata: {"mode_cadangan":false}\n\n`;
    const klien = buatKlienLangsung(sesi(), async () => new Response(isi, { headers: { "Content-Type": "text/event-stream" } }));
    await expect(klien.jalankanAgenStream("r1", acara)).resolves.toEqual({ mode_cadangan: false });
    expect(acara.mock.calls.map(([a]) => a.tipe)).toEqual(["pikiran_agen", "selesai"]);
  });

  it("429 menyebut lama menunggu dari Retry-After, di jalur biasa dan stream", async () => {
    const penuh = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: false, kode: "BATAS_PEMAKAIAN", pesan: "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi." }), { status: 429, headers: { "Retry-After": "45" } }));
    const klien = buatKlienLangsung(sesi(), penuh);
    const harapan = { status: 429, message: "Terlalu banyak permintaan. Tunggu 45 detik, lalu coba lagi." };
    await expect(klien.rencana("r1", null)).rejects.toMatchObject(harapan);
    await expect(klien.jalankanAgenStream("r1")).rejects.toMatchObject(harapan);
  });

  it("kalimat tunggu tetap benar untuk bentuk lain", () => {
    expect(pesanTunggu("Terlalu banyak kode yang salah. Tunggu beberapa menit, lalu coba lagi.", "540")).toBe("Terlalu banyak kode yang salah. Tunggu 9 menit, lalu coba lagi.");
    expect(pesanTunggu("Batas pemakaian AI hari ini tercapai.", "61")).toBe("Batas pemakaian AI hari ini tercapai. Coba lagi dalam 2 menit.");
    for (const aneh of [null, "0", "Wed, 01 Jan 2027 00:00:00 GMT"]) expect(pesanTunggu("Tunggu sebentar.", aneh)).toBe("Tunggu sebentar.");
  });
});

describe("rekaman contoh tanpa backend", () => {
  const [rasa, aula] = rekaman.vendor;
  const sampaiMenulis = async () => {
    const k = buatKlienContoh(0);
    await k.jalankanAgen("contoh");
    const setuju = async (objek: Setuju["objek"], objek_id?: string) => {
      for (const pihak_id of ["calon_a", "calon_b"]) await k.setujui("contoh", { pihak_id, versi: 1, objek, objek_id, keputusan: "setuju" });
    };
    await setuju("batas_pesta");
    return { k, setuju };
  };

  it("harga katering mengikuti jumlah tamu, dan alasannya cocok dengan tandanya", async () => {
    const k = buatKlienContoh(0);
    const harga = async (jumlah_tamu: number) => (await k.opsiVendor("contoh", { kategori: "katering", jumlah_tamu })).kandidat_simulasi[0];
    expect(await harga(300)).toMatchObject({ perkiraan_total_min: 60_000_000, masuk_kriteria: true });
    expect(await harga(200)).toMatchObject({ perkiraan_total_min: 40_000_000, perkiraan_total_maks: 40_000_000 });
    expect(await harga(400)).toMatchObject({ perkiraan_total_min: 80_000_000, masuk_kriteria: false, alasan_kriteria: "Estimasi total pesta (Rp140.000.000) melewati batas anggaran Rp120.000.000." });
    expect((await k.opsiVendor("contoh", { kota_kab: "Kota Depok" })).acuan_vendor_nyata).toEqual([]);
  });

  it("draf dan balasan mengikuti vendor yang dipilih", async () => {
    const { k, setuju } = await sampaiMenulis();
    await k.jalankanAgenStream("contoh", () => {}, { vendor_ids: [aula.id] });
    const draf = (await k.rencana("contoh", null)).pesan_vendor.at(-1)!;
    expect(draf).toMatchObject({ vendor_id: aula.id, vendor_nama_bebas: aula.nama });
    expect(draf.isi).toContain("sewa venue/gedung");
    await setuju("pesan_vendor", draf.id);
    await k.kirimPesan(draf.id);
    await k.jalankanAgen("contoh");
    const [balasan] = await k.penawaran("contoh");
    expect(balasan).toMatchObject({ vendor_nama: aula.nama, kategori: "gedung", pesan_id: draf.id });
    expect((await k.rencana("contoh", null)).skenario.map((s) => s.biaya_pesta)).toEqual([111_000_000, 121_000_000, 131_000_000]);
    expect((await k.rumahTerdekat("contoh")).pilihan.map((p) => p.biaya_pesta)).toEqual([111_000_000, 121_000_000, 131_000_000]);
  });

  it("nama yang diketik sendiri dipakai, dan jenis tanpa rekaman ditolak dengan jelas", async () => {
    const { k } = await sampaiMenulis();
    await expect(k.jalankanAgen("contoh", { vendor_pilihan: { vendor_nama: "WO Kita", kategori: "wo" } })).rejects.toMatchObject({ kode: "DATA_CONTOH", status: 400 });
    await expect(k.jalankanAgen("contoh", { vendor_pilihan: { vendor_nama: "Melati", saluran: "portal_vendor" } })).rejects.toMatchObject({ kode: "DATA_CONTOH" });
    await k.jalankanAgen("contoh", { vendor_pilihan: { vendor_nama: "Katering Melati", kategori: "katering", saluran: "simulasi" } });
    const draf = (await k.rencana("contoh", null)).pesan_vendor.at(-1)!;
    expect(draf).toMatchObject({ vendor_id: null, vendor_nama_bebas: "Katering Melati" });
    expect(draf.isi).toContain("Halo Katering Melati");
    expect(draf.isi).not.toContain(rasa.nama);
  });

  it("memilih vendor lain menarik draf lama, dan persetujuannya tidak terbawa", async () => {
    const { k, setuju } = await sampaiMenulis();
    await k.jalankanAgen("contoh", { vendor_ids: [rasa.id] });
    const lama = (await k.rencana("contoh", null)).pesan_vendor.at(-1)!;
    await setuju("pesan_vendor", lama.id);
    await k.setujui("contoh", { pihak_id: "calon_a", versi: 1, objek: "pesan_vendor", objek_id: lama.id, keputusan: "ubah" });
    expect((await k.rencana("contoh", null)).status).toBe("MENYUSUN_PESAN");
    await k.jalankanAgen("contoh", { vendor_ids: [aula.id] });
    const baru = (await k.rencana("contoh", null)).pesan_vendor.at(-1)!;
    expect(baru.id).not.toBe(lama.id);
    await expect(k.kirimPesan(baru.id)).rejects.toMatchObject({ kode: "BELUM_DISETUJUI" });
  });
});
