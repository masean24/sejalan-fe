import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUKTI, orangDisorot } from "@/data/bukti";
import { CONTOH_CHAT } from "@/data/contoh-chat";
import { bacaTempelan, kunciTempelan, simpanTempelan, tambahTempelan, type Tempelan } from "@/data/tempelan";
import type { HasilManual, Kategori } from "@/data/tipe";
import { bandingkanVendor, tanpaIstilah } from "@/data/turunan";
import { menyebutPenuh, rapikanChatVendor } from "@/lib/teks-vendor";

const hasil = (nama: string, paket: number, tambahan: number, lain: { kategori?: Kategori; belumJelas?: number; bulan?: number } = {}): HasilManual => ({
  penawaran: { id: nama, vendor_nama: nama, kategori: lain.kategori ?? "katering", sumber: "manual", isi_asli: "", biaya: [] },
  mode_cadangan: false,
  vendor_penuh: false,
  terdeteksi_injeksi: false,
  total_biaya_terbongkar: paket + tambahan,
  dampak_kpr: { tambahanBulanMenunggu: lain.bulan ?? null, ringkasan: "" },
  skor_transparansi: {
    skor: 70,
    tingkat_risiko: "sedang",
    total_paket_utama: paket,
    total_biaya_tambahan: tambahan,
    jumlah_biaya_tersembunyi: 0,
    jumlah_perlu_ditanyakan: lain.belumJelas ?? 0,
    pertanyaan_wajib: [],
  },
});

describe("perbandingan vendor", () => {
  it("mengurutkan dari total sebenarnya dan menandai yang termurah di brosur", () => {
    const [p] = bandingkanVendor([hasil("Melati", 51_000_000, 15_210_000, { bulan: 4 }), hasil("Kenanga", 58_500_000, 1_000_000), hasil("Cempaka", 54_000_000, 8_100_000, { belumJelas: 1 })]);
    expect(p.vendor.map((v) => [v.nama, v.total])).toEqual([
      ["Kenanga", 59_500_000],
      ["Cempaka", 62_100_000],
      ["Melati", 66_210_000],
    ]);
    expect(p.termurahDiBrosur?.nama).toBe("Melati");
    expect(p.vendor[1].belumJelas).toBe(1);
    expect(p.vendor[2].bulanMundur).toBe(4);
  });

  it("hanya menyejajarkan vendor sejenis yang harganya terbaca", () => {
    const katering = hasil("A", 50_000_000, 0);
    expect(bandingkanVendor([])).toEqual([]);
    expect(bandingkanVendor([katering])).toEqual([]);
    expect(bandingkanVendor([katering, hasil("B", 20_000_000, 0, { kategori: "gedung" })])).toEqual([]);
    expect(bandingkanVendor([katering, { ...hasil("C", 0, 0), total_biaya_terbongkar: 0 }])).toEqual([]);
    expect(bandingkanVendor([katering, { ...hasil("D", 40_000_000, 0), skor_transparansi: undefined }])).toEqual([]);
  });
});

describe("perbandingan tersimpan di browser", () => {
  const isi = new Map<string, string>();
  beforeEach(() => {
    isi.clear();
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("localStorage", { getItem: (k: string) => isi.get(k) ?? null, setItem: (k: string, v: string) => void isi.set(k, v), removeItem: (k: string) => void isi.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  const kunci = kunciTempelan("aa-bb", 1);
  const nama = (daftar: Tempelan[]) => daftar.map((x) => `${x.kunci} ${x.hasil.penawaran.vendor_nama} ${x.hasil.total_biaya_terbongkar}`);

  it("hasil yang disimpan terbaca lagi, dan daftar kosong menghapus simpanannya", () => {
    simpanTempelan([{ kunci, hasil: hasil("Melati", 51_000_000, 15_210_000) }]);
    expect(nama(bacaTempelan())).toEqual(["aa-bb-1 Melati 66210000"]);
    simpanTempelan([]);
    expect(isi.size).toBe(0);
    expect(bacaTempelan()).toEqual([]);
  });

  it.each(["bukan json", "null", "{}", "[null]", '[{"kunci":"x"}]', '[{"kunci":"x","hasil":{"penawaran":{"id":"1"}}}]'])("simpanan rusak diabaikan: %s", (rusak) => {
    isi.set("sejalan.tempelan", rusak);
    expect(bacaTempelan()).toEqual([]);
  });

  it("vendor yang sama diganti, dan hasil dari versi lama dibuang", () => {
    let daftar: Tempelan[] = [];
    const tambah = (k: string, h: HasilManual) => (daftar = tambahTempelan(daftar, { kunci: k, hasil: h }));
    tambah(kunci, hasil("Melati", 50_000_000, 0));
    tambah(kunci, hasil("Kenanga", 58_500_000, 0));
    tambah(kunci, hasil("Melati", 51_000_000, 0));
    tambah(kunci, hasil("Melati", 9_000_000, 0, { kategori: "rias" }));
    expect(nama(daftar)).toEqual(["aa-bb-1 Kenanga 58500000", "aa-bb-1 Melati 51000000", "aa-bb-1 Melati 9000000"]);
    // rencana lain tidak ikut terhapus
    tambah(kunciTempelan("cc-dd", 3), hasil("Melati", 40_000_000, 0));
    tambah(kunciTempelan("aa-bb", 2), hasil("Cempaka", 54_000_000, 0));
    expect(nama(daftar)).toEqual(["cc-dd-3 Melati 40000000", "aa-bb-2 Cempaka 54000000"]);
  });

  it("menyimpan paling banyak delapan vendor", () => {
    const daftar = Array.from({ length: 12 }, (_, i) => hasil(`V${i}`, 1_000_000, 0)).reduce<Tempelan[]>((d, h) => tambahTempelan(d, { kunci, hasil: h }), []);
    expect(daftar).toHaveLength(8);
    expect(daftar.at(-1)?.hasil.penawaran.vendor_nama).toBe("V11");
  });
});

it("harga paket yang tidak dikenali backend tidak disebut biaya di luar brosur", () => {
  const [p] = bandingkanVendor([hasil("All in", 0, 63_000_000, { bulan: 13 }), hasil("Biasa", 60_000_000, 9_000_000, { bulan: 2 })]);
  expect(p.vendor[0]).toMatchObject({ nama: "All in", total: 63_000_000, paket: null, tambahan: null, bulanMundur: null });
  expect(p.termurahDiBrosur?.nama).toBe("Biasa");
});

describe("chat vendor", () => {
  it.each([
    ["paket Rp185.000/pax minimal 300 pax", "paket Rp185.000 per pax minimal 300 pax"],
    ["Rp 185.000 / orang", "Rp185.000 per orang"],
    ["185.000/tamu", "Rp185.000 per tamu"],
    ["185rb/pax", "185rb per pax"],
    ["185k/porsi", "185k per porsi"],
    ["Rp185.000 perpax", "Rp185.000 per pax"],
  ])("menulis ulang %s", (asal, rapi) => expect(rapikanChatVendor(asal)).toBe(rapi));

  it.each([
    ["Rp210.000 per orang all in, sudah termasuk pajak dan layanan.", "Rp210.000 per orang all in. Sudah termasuk pajak dan layanan."],
    ["Paket Rp200.000/pax include service 10%.", "Paket Rp200.000 per pax. Sudah termasuk service 10%."],
    ["Rp195.000/pax (termasuk PPN)", "Rp195.000 per pax. Sudah termasuk PPN)"],
  ])("memisahkan keterangan yang sudah termasuk: %s", (asal, rapi) => expect(rapikanChatVendor(asal)).toBe(rapi));

  it.each(["Lembur Rp1.750.000/jam.", "Harga belum termasuk pajak 11%.", "Rp50.000.000, belum termasuk PPN 11%.", "Harga tidak termasuk service charge.", "Sudah termasuk pajak.", "Harga ini sudah termasuk pajak dan layanan.", "Jam 10.00/11.00, 300 pax/undangan", "Service 11%. Genset Rp4.500.000.", "Rp200.000 per tamu"])("tidak mengubah %s", (teks) =>
    expect(rapikanChatVendor(teks)).toBe(teks));

  it("angka di chat tidak pernah berubah", () => {
    const angka = (t: string) => t.match(/\d+/g);
    for (const c of [...CONTOH_CHAT.map((x) => x.isi_chat_penawaran), "Rp1.250.000/pax, DP 50%/2 minggu, 0812/3456"]) expect(angka(rapikanChatVendor(c))).toEqual(angka(c));
  });

  it("jadwal penuh hanya dipercaya bila vendor menulisnya", () => {
    expect(menyebutPenuh("Maaf Kak, tanggal itu sudah penuh.")).toBe(true);
    expect(menyebutPenuh("We are fully booked")).toBe(true);
    for (const c of CONTOH_CHAT) expect(menyebutPenuh(c.isi_chat_penawaran)).toBe(false);
  });
});

it("jumlah orang yang disorot sesuai kata hampir", () => {
  for (const b of BUKTI) {
    const n = orangDisorot(b.persen);
    expect(n * 10).toBeGreaterThan(b.persen);
    expect(n * 10 - b.persen).toBeLessThan(5);
  }
});

it("istilah teknis dari backend tidak ikut tampil", () => {
  expect(tanpaIstilah("Agen Penjaga Hunian (Self-Correction)")).toBe("Agen Penjaga Hunian");
  expect(tanpaIstilah("Goal-Seeking Solver: sesuaikan ke 250 tamu (tanpa lembur) agar target hunian tetap ≤ 20 bulan")).toBe("Sesuaikan ke 250 tamu (tanpa lembur) supaya dana rumah siap paling lama 20 bulan");
  expect(tanpaIstilah("Audit biaya sebenarnya (+Rp15.000.000) melewati batas 20 bulan")).toBe("Biaya sebenarnya (+Rp15.000.000) melewati batas 20 bulan");
  expect(tanpaIstilah("Uji opsi efisiensi menengah (250 tamu)")).toBe("Coba pilihan yang lebih kecil (250 tamu)");
  expect(tanpaIstilah("Agen Mediator Pasangan (Zero-Knowledge)")).toBe("Agen Mediator Pasangan");
  expect(tanpaIstilah("Agen Auditor & Negosiator Vendor (Red-Team)")).toBe("Agen Auditor & Negosiator Vendor");
  expect(tanpaIstilah("Gedung (aula)")).toBe("Gedung (aula)");
});
