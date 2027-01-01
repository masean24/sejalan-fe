import { describe, expect, it, vi } from "vitest";
import { GalatApi, buatKlienLangsung } from "@/data/klien";
import { buatKlienContoh } from "@/data/klien-contoh";
import { KONDISI, PILIHAN_PESTA, SIMULASI_KPR } from "@/data/contoh";
import { klienTanpaNama } from "@/data/nama-peran";
import rekaman from "@/data/rekaman.json";
import type { Calon, Penawaran, PesanVendor, Rencana } from "@/data/tipe";
import { benturanUnik, biayaTambahan, pecahBalasan, pesanAktif, setujuBerdua, skenarioSepakat, skenarioTarget, skenarioUsulan, sudahSetuju, susunThread } from "@/data/turunan";

const jawab = (isi: unknown, status = 200) => new Response(JSON.stringify(isi), { status });
const sesi = () => ({ token: vi.fn(async () => "lama"), segarkan: vi.fn(async () => "baru") });

describe("klien backend", () => {
  it("meneruskan pesan galat dari backend apa adanya", async () => {
    const k = buatKlienLangsung(sesi(), async () => jawab({ ok: false, kode: "BELUM_DISETUJUI", pesan: "Raka belum setuju." }, 409));
    await expect(k.kunci("x", 1)).rejects.toMatchObject({ kode: "BELUM_DISETUJUI", message: "Raka belum setuju.", status: 409 });
  });

  it("nama orang dari backend diganti sebutan peran, termasuk di pesan galat", async () => {
    const asli = buatKlienContoh(0);
    const k = klienTanpaNama({
      ...asli,
      riwayat: async () => [{ ...rekaman.riwayat[0], sub_tugas: "Menunggu Dina dan Raka, bukan Dinasti" }] as Awaited<ReturnType<typeof asli.riwayat>>,
      kunci: async () => Promise.reject(new GalatApi("BELUM_DISETUJUI", "Raka belum setuju.", 409)),
    });
    const { id } = await k.bukaRencana();
    await k.jalankanAgen(id);
    const r = await k.rencana(id, null);
    expect(r.pihak.filter((p) => p.peran !== "keluarga").map((p) => p.nama)).toEqual(["Perempuan", "Laki-Laki"]);
    expect(JSON.stringify(r)).not.toMatch(/Dina|Raka/);
    expect((await k.riwayat(id))[0].sub_tugas).toBe("Menunggu Perempuan dan Laki-Laki, bukan Dinasti");
    await expect(k.kunci(id, 1)).rejects.toMatchObject({ kode: "BELUM_DISETUJUI", message: "Laki-Laki belum setuju.", status: 409 });
  });

  it("masuk ulang tepat sekali saat sesi kedaluwarsa", async () => {
    const s = sesi();
    const token: string[] = [];
    const k = buatKlienLangsung(s, async (_, init) => {
      token.push(new Headers(init?.headers).get("Authorization") ?? "");
      return jawab({ ok: false, kode: "TIDAK_BERWENANG", pesan: "Sesi habis." }, 401);
    });
    await expect(k.riwayat("x")).rejects.toBeInstanceOf(GalatApi);
    expect(token).toEqual(["Bearer lama", "Bearer baru"]);
    expect(s.segarkan).toHaveBeenCalledTimes(1);
  });

  it("server mati atau jawaban rusak menjadi pesan yang bisa dibaca", async () => {
    const mati = buatKlienLangsung(sesi(), async () => Promise.reject(new TypeError("fetch failed")));
    await expect(mati.riwayat("x")).rejects.toMatchObject({ kode: "TIDAK_TERSAMBUNG" });
    const rusak = buatKlienLangsung(sesi(), async () => new Response("<html>502</html>", { status: 502 }));
    await expect(rusak.riwayat("x")).rejects.toMatchObject({ kode: "KESALAHAN_SERVER", status: 502 });
  });

  it("kunci idempoten sama untuk pesan yang sama", async () => {
    const kunci: (string | null)[] = [];
    const k = buatKlienLangsung(sesi(), async (_, init) => {
      kunci.push(new Headers(init?.headers).get("Idempotency-Key"));
      return jawab({ ok: true, data: {} });
    });
    await k.kirimPesan("p1");
    await k.kirimPesan("p1");
    await k.kirimPesan("p2");
    expect(kunci).toEqual(["kirim-p1", "kirim-p1", "kirim-p2"]);
  });

  it("memakai rencana yang sudah ada sebelum membuat yang baru", async () => {
    const jalur: string[] = [];
    const k = buatKlienLangsung(sesi(), async (url, init) => {
      jalur.push(`${init?.method} ${url}`);
      return jawab({ ok: true, data: { daftar: [{ id: "ada" }] } });
    });
    expect(await k.bukaRencana()).toEqual({ id: "ada", pihakId: null });
    expect(jalur).toEqual(["GET /api-sejalan/rencana"]);
  });
});

describe("alur contoh dari rekaman backend", () => {
  it("berjalan dari draf sampai terkunci dengan dua persetujuan di setiap gerbang", async () => {
    const k = buatKlienContoh(0);
    const baca = () => k.rencana("contoh", null);
    const suara = async (pihak: Calon, objek: "batas_pesta" | "pesan_vendor" | "rencana_akhir", objek_id: string | null = null) =>
      k.setujui("contoh", { pihak_id: pihak, versi: (await baca()).versi, objek, objek_id, keputusan: "setuju" });

    await k.jalankanAgen("contoh");
    let r = await baca();
    expect(r.status).toBe("MENUNGGU_BATAS");
    expect(skenarioTarget(r)?.jumlah_tamu).toBe(300);
    expect(benturanUnik(r.skenario)).toEqual([]);

    await suara("calon_a", "batas_pesta");
    r = await baca();
    expect(sudahSetuju(r, "calon_a", "batas_pesta")).toBe(true);
    expect(setujuBerdua(r, "batas_pesta")).toBe(false);
    await suara("calon_b", "batas_pesta");
    await k.jalankanAgen("contoh");

    const pesan = pesanAktif(await baca());
    expect(pesan?.status).toBe("draf");
    await suara("calon_a", "pesan_vendor", pesan!.id);
    await expect(k.kirimPesan(pesan!.id)).rejects.toMatchObject({ kode: "BELUM_DISETUJUI" });
    await suara("calon_b", "pesan_vendor", pesan!.id);
    await k.kirimPesan(pesan!.id);
    await k.jalankanAgen("contoh");

    r = await baca();
    expect(skenarioTarget(r)).toMatchObject({ biaya_pesta: 135_000_000, bulan_menunggu: 23 });
    const usulan = skenarioUsulan(r)!;
    expect(usulan).toMatchObject({ jumlah_tamu: 250, biaya_pesta: 120_000_000, bulan_menunggu: 20 });

    // tanpa pilihan yang aman, agen tidak mengusulkan apa pun
    const kurang = r.skenario.map((s) => ({ ...s, detail_hitung: { ...s.detail_hitung, sanggup_dibayar: false } }));
    expect(skenarioUsulan({ ...r, skenario: kurang })).toBeUndefined();

    // menyetujui pilihan berbeda belum berarti sepakat
    await suara("calon_a", "rencana_akhir", usulan.id);
    await suara("calon_b", "rencana_akhir", r.skenario[0].id);
    expect(skenarioSepakat(await baca())).toBeUndefined();
    await suara("calon_b", "rencana_akhir", usulan.id);
    expect(skenarioSepakat(await baca())?.id).toBe(usulan.id);
    await k.kunci("contoh", r.versi);
    expect((await baca()).status).toBe("TERKUNCI");

    // versi baru membuat semua persetujuan lama tidak berlaku
    await k.bukaVersiBaru("contoh");
    r = await baca();
    expect(r.versi).toBe(2);
    expect(setujuBerdua(r, "batas_pesta")).toBe(false);
  });

  it("batas rahasia tidak ada di rekaman dan tidak bocor ke pihak lain", async () => {
    expect(JSON.stringify(rekaman)).not.toContain("batas_rahasia");
    const r = await buatKlienContoh(0).rencana("contoh", "calon_a");
    expect(JSON.stringify(r)).not.toContain("batas_rahasia");
  });
});

describe("persetujuan versi", () => {
  it("persetujuan versi lama tidak dihitung", async () => {
    const k = buatKlienContoh(0);
    const r = await k.rencana("contoh", null);
    r.persetujuan = [{ pihak_id: "calon_a", versi: 1, objek: "batas_pesta", objek_id: null, keputusan: "setuju" }];
    expect(sudahSetuju(r, "calon_a", "batas_pesta")).toBe(true);
    expect(sudahSetuju({ ...r, versi: 2 }, "calon_a", "batas_pesta")).toBe(false);
  });
});

describe("balasan vendor", () => {
  const { isi_asli, biaya } = rekaman.penawaran;

  it("menempelkan setiap biaya pada kalimat asalnya, tanpa memotong angka rupiah", () => {
    const p = pecahBalasan(isi_asli, biaya);
    expect(p.map((x) => x.teks).join(" ")).toBe(isi_asli);
    expect(p.flatMap((x) => x.biaya.map((b) => b.jenis))).toEqual(["katering", "layanan_pajak", "listrik", "lembur"]);
  });

  it("harga paket utama bukan biaya tambahan", () => {
    expect(biayaTambahan(biaya).map((b) => b.jenis)).toEqual(["layanan_pajak", "listrik", "lembur"]);
    const jumlah = (jenis: string) => biayaTambahan([{ id: "1", jenis, nilai: 1, kutipan: "", perlu_ditanyakan: false }]).length;
    expect(["Paket katering", "Biaya katering per tamu", "sewa_gedung"].map(jumlah)).toEqual([0, 0, 0]);
    expect(["Charge katering luar", "Pajak", "Listrik tambahan", "Biaya lembur"].map(jumlah)).toEqual([1, 1, 1, 1]);
  });

  it("menyamakan 6 jenis biaya pokok backend dan tidak menyembunyikan biaya tambahan", () => {
    const jumlah = (jenis: string) => biayaTambahan([{ id: "1", jenis, nilai: 1, kutipan: "", perlu_ditanyakan: false }]).length;
    const pokok = ["katering", "sewa_gedung", "paket_wo", "dekorasi", "dokumentasi", "rias_pengantin", " SEWA_GEDUNG "];
    expect(pokok.map(jumlah)).toEqual(pokok.map(() => 0));

    const tambahan = [
      "transport_dekorasi",
      "kebersihan_gedung",
      "makan_kru_katering",
      "bongkar_pasang_dekorasi",
      "parkir_gedung",
      "sewa_sound",
      "dekorasi_mobil",
    ];
    expect(tambahan.map(jumlah)).toEqual(tambahan.map(() => 1));
  });

  it("dua biaya di satu kalimat tetap tampil keduanya", () => {
    const b = (id: string, kutipan: string) => ({ id, jenis: id, nilai: 1000, kutipan, perlu_ditanyakan: false });
    const p = pecahBalasan("Genset Rp1.000 dan parkir Rp1.000.", [b("genset", "Genset Rp1.000"), b("parkir", "parkir Rp1.000")]);
    expect(p.map((x) => x.biaya.map((b) => b.id))).toEqual([["genset", "parkir"]]);
  });
});

describe("percakapan dengan vendor", () => {
  const pesan = (id: string, isi: Partial<PesanVendor>) => ({ id, arah: "keluar", status: "terkirim", putaran: 1, isi: id, ...isi }) as PesanVendor;
  const tawaran = (id: string, isi: Partial<Penawaran>) => ({ id, vendor_nama: "Rasa Asri", isi_asli: `isi ${id}`, sumber: "simulasi", biaya: [], ...isi }) as unknown as Penawaran;
  const susun = (pesan_vendor: PesanVendor[], penawaran: Penawaran[]) => susunThread({ pesan_vendor } as Rencana, penawaran);

  it("balasan putaran pertama diambil dari penawaran, putaran berikutnya dari pesan masuk", () => {
    const hasil = susun(
      [pesan("k1", {}), pesan("k2", { putaran: 2 }), pesan("m2", { arah: "masuk", putaran: 2, vendor_nama_bebas: "Vendor B" })],
      [tawaran("p2", { pesan_id: "m2" }), tawaran("p1", { pesan_id: "k1" })],
    );
    expect(hasil.map((b) => [b.jenis, b.id, b.putaran])).toEqual([["keluar", "k1", 1], ["masuk", "p1", 1], ["keluar", "k2", 2], ["masuk", "m2", 2]]);
    expect(hasil[1]).toMatchObject({ vendor: "Rasa Asri", isi: "isi p1" });
    expect(hasil[3]).toMatchObject({ vendor: "Vendor B", penawaran: { id: "p2" } });
  });

  it("draf dan penawaran yang ditempel manual tidak ikut", () => {
    const hasil = susun([pesan("k1", {}), pesan("d2", { status: "draf", putaran: 2 })], [tawaran("p1", { pesan_id: "k1", sumber: "manual" })]);
    expect(hasil.map((b) => b.id)).toEqual(["k1"]);
  });
});

describe("angka contoh di beranda", () => {
  it("sama dengan rekaman jawaban backend", () => {
    const { profil_dana } = rekaman.rencana;
    expect(KONDISI).toEqual({ tabungan: profil_dana.tabungan, danaDarurat: profil_dana.dana_darurat });
    for (const p of PILIHAN_PESTA) {
      expect(rekaman.skenarioAkhir.find((s) => s.jumlah_tamu === p.tamu)).toMatchObject({ biaya_pesta: p.biaya, sisa_dana: p.sisa });
    }
    expect(rekaman.komparasi.perbandingan.find((k) => k.uang_muka_bp === SIMULASI_KPR.uangMukaBp)).toMatchObject({
      bulan_menunggu: SIMULASI_KPR.bulanSiap,
      cicilan_masa_promo: SIMULASI_KPR.cicilanPromo,
      cicilan_setelah_promo: SIMULASI_KPR.cicilanLanjut,
    });
  });
});
