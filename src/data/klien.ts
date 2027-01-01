import type {
  AcaraStreamAgen,
  CekSubsidi,
  HasilAgen,
  HasilKatalogRumah,
  HasilRumahTerdekat,
  HasilKirim,
  HasilKopilot,
  HasilManual,
  HasilReferensi,
  InfoPortalVendor,
  JenisHunian,
  Kategori,
  Keputusan,
  Komparasi,
  KomparasiSkemaRumah,
  KondisiRumah,
  LangkahAgen,
  NadaNegosiasi,
  Objek,
  OpsiJalankanAgen,
  OpsiVendor,
  Penawaran,
  PengaturanPesta,
  PerbandinganKatering,
  ProfilDana,
  Pihak,
  Rencana,
  RencanaKpr,
  RingkasanDaftarRencana,
  RingkasanKeluarga,
  RuangPortalVendor,
  SaluranPesan,
  TautanKeluarga,
  TopikReferensi,
  UndanganPasangan,
  Vendor,
} from "./tipe";

/** Galat dari backend. `pesan` sudah berbahasa Indonesia dan boleh ditampilkan langsung. */
export class GalatApi extends Error {
  constructor(
    readonly kode: string,
    pesan: string,
    readonly status = 0,
  ) {
    super(pesan);
    this.name = "GalatApi";
  }
}

export type Masukan = { pihak_id: string; wajib: string[]; bisa_ditawar: string[]; batas_rahasia?: number | null };
export type Setuju = { pihak_id: string; versi: number; objek: Objek; objek_id?: string | null; kelompok_id?: string; keputusan: Keputusan };
export type BuatRencanaBaru = {
  contoh?: boolean;
  kota_kab?: string;
  batas_tunggu_bulan?: number;
  target_tamu?: number;
  harga_per_tamu?: number;
  biaya_gedung?: number;
  kebutuhan_lain?: number;
  nama_calon_a?: string;
  nama_calon_b?: string;
};
export type FilterKatalog = {
  kota_kab?: string;
  kondisi?: KondisiRumah;
  skema?: JenisHunian;
  harga_maks?: number;
};
export type FilterOpsiVendor = {
  kategori?: Kategori;
  jumlah_tamu?: number;
  /** Kota yang sedang dipilih di formulir, walau belum disimpan. Kosong berarti kota rencana. */
  kota_kab?: string;
};

/** Validasi dan susun body untuk POST /agen/jalankan dan /agen/stream agar kompatibel dengan kontrak v2.4.0. */
export function susunIsiAgen(opsi?: number | OpsiJalankanAgen): Record<string, unknown> {
  if (typeof opsi === "number") return opsi > 1 ? { jumlah_vendor: opsi } : {};
  if (!opsi) return {};
  if (opsi.vendor_ids?.length && opsi.vendor_pilihan) {
    throw new GalatApi("DATA_TIDAK_VALID", "Pilih salah satu: vendor simulasi atau vendor pilihan sendiri.", 400);
  }
  if (opsi.vendor_ids?.length) {
    const ids = [...new Set(opsi.vendor_ids)];
    if (ids.length > 3) {
      throw new GalatApi("DATA_TIDAK_VALID", "Pilih paling banyak 3 vendor sekaligus.", 400);
    }
    return { vendor_ids: ids };
  }
  if (opsi.vendor_pilihan) {
    const vendor_nama = opsi.vendor_pilihan.vendor_nama.trim();
    const email_tujuan = opsi.vendor_pilihan.email_tujuan?.trim();
    if (vendor_nama.length < 2) {
      throw new GalatApi("DATA_TIDAK_VALID", "Nama vendor minimal 2 huruf.", 400);
    }
    if (opsi.vendor_pilihan.saluran === "email_resend" && !email_tujuan) {
      throw new GalatApi("DATA_TIDAK_VALID", "Alamat email vendor wajib diisi untuk pengiriman lewat email.", 400);
    }
    return {
      vendor_pilihan: {
        vendor_nama,
        ...(opsi.vendor_pilihan.kategori ? { kategori: opsi.vendor_pilihan.kategori } : {}),
        ...(opsi.vendor_pilihan.saluran ? { saluran: opsi.vendor_pilihan.saluran } : {}),
        ...(opsi.vendor_pilihan.saluran === "email_resend" && email_tujuan ? { email_tujuan } : {}),
      },
    };
  }
  return (opsi.jumlah_vendor ?? 1) > 1 ? { jumlah_vendor: opsi.jumlah_vendor } : {};
}

/** Semua yang dibutuhkan website dari backend. Dipenuhi oleh backend asli dan oleh data contoh. */
export interface Klien {
  /** Rencana terakhir milik sesi ini, atau rencana contoh yang baru. `daftar` diisi bila sudah diambil. */
  /** Rencana paling baru, atau rencana contoh yang dibuat bila belum ada. `pihakId` milik calon B, hanya diketahui saat rencananya baru dibuat. */
  bukaRencana(daftar?: { id: string }[]): Promise<{ id: string; pihakId: string | null }>;
  daftarRencana(): Promise<RingkasanDaftarRencana[]>;
  buatRencanaBaru(isi: BuatRencanaBaru): Promise<{ id: string }>;
  undanganPasangan(id: string): Promise<UndanganPasangan>;
  gabungPasangan(kode: string, namaBaru?: string): Promise<{ rencana_id: string; pihak_id: string; peran: "calon_b"; nama: string }>;
  tautanKeluarga(id: string, nama?: string): Promise<TautanKeluarga>;
  kirimMasukanKeluarga(kode: string, wajib: string[], bisaDitawar: string[]): Promise<{ rencana_id: string; nama: string }>;
  rencana(id: string, sebagai: string | null): Promise<Rencana>;
  simpanPesta(id: string, isi: PengaturanPesta): Promise<unknown>;
  simpanProfil(id: string, isi: ProfilDana): Promise<unknown>;
  simpanKpr(id: string, isi: RencanaKpr): Promise<unknown>;
  simpanMasukan(id: string, isi: Masukan): Promise<unknown>;
  hitungSkenario(id: string): Promise<unknown>;
  /** `uangMukaBp` ikut dibandingkan bila berbeda dari 10, 15, dan 20%. */
  komparasi(id: string, uangMukaBp?: number): Promise<Komparasi>;
  komparasiSkemaRumah(id: string): Promise<KomparasiSkemaRumah>;
  katalogRumah(filter?: FilterKatalog): Promise<HasilKatalogRumah>;
  /** Pencarian harga pasar di web. Alamatnya publik, jadi kuerinya tidak boleh memuat angka atau nama pasangan. */
  cariReferensi(kueri: string, topik: TopikReferensi, wilayah?: string): Promise<HasilReferensi>;
  rumahTerdekat(id: string): Promise<HasilRumahTerdekat>;
  opsiVendor(id: string, filter?: FilterOpsiVendor): Promise<OpsiVendor>;
  ringkasanKeluarga(id: string): Promise<RingkasanKeluarga>;
  subsidi(r: Rencana): Promise<CekSubsidi>;
  vendor(kota: string): Promise<Vendor[]>;
  buatPesan(
    id: string,
    isi: { vendor_id?: string | null; vendor_nama_bebas?: string; email_tujuan?: string; saluran?: SaluranPesan; isi: string; jumlah_tamu: number },
  ): Promise<unknown>;
  buatDrafNego(
    id: string,
    isi?: { penawaran_id?: string; nada?: NadaNegosiasi; catatan_tambahan?: string; saluran?: SaluranPesan; email_tujuan?: string },
  ): Promise<{ putaran: number }>;
  /** Penerima dan salurannya diambil backend dari draf yang disetujui. */
  kirimPesan(pesanId: string): Promise<HasilKirim | undefined>;
  /** Mengirim semua pesan di satu kelompok sekaligus. Vendor simulasi langsung membalas. */
  kirimKelompok(id: string, kelompokId: string): Promise<unknown>;
  /** null bila pasangan hanya bertanya ke satu vendor. */
  perbandinganKatering(id: string): Promise<PerbandinganKatering | null>;
  /** Mengganti katering yang dipakai di hitungan. Persetujuan akhir untuk katering lama ikut batal. */
  pilihKatering(id: string, pesanId: string, versi: number): Promise<{ persetujuan_dibatalkan: number }>;
  /** false bila server belum bisa mengirim email sungguhan. */
  emailAktif(): Promise<boolean>;
  buatKodePortalVendor(id: string): Promise<InfoPortalVendor>;
  ambilRuangPortalVendor(kode: string): Promise<RuangPortalVendor>;
  balasPortalVendor(isi: { kode: string; vendor_nama: string; kategori: Kategori; isi_balasan: string }): Promise<unknown>;
  penawaran(id: string): Promise<Penawaran[]>;
  penawaranManual(id: string, isi: { vendor_nama: string; kategori: Kategori; isi_chat_penawaran: string }): Promise<HasilManual>;
  setujui(id: string, isi: Setuju): Promise<unknown>;
  kunci(id: string, versi: number): Promise<unknown>;
  bukaVersiBaru(id: string): Promise<unknown>;
  aturUlang(id: string): Promise<unknown>;
  /** Hapus permanen beserta isinya. Hanya pembuat rencana. */
  hapusRencana(id: string): Promise<unknown>;
  /** `opsi` menerima angka `jumlah_vendor` lama atau objek `OpsiJalankanAgen` (`vendor_ids` / `vendor_pilihan`). */
  jalankanAgen(id: string, opsi?: number | OpsiJalankanAgen): Promise<HasilAgen>;
  jalankanAgenStream(
    id: string,
    onAcaraAtauOpsi?: ((a: AcaraStreamAgen) => void) | OpsiJalankanAgen,
    opsi?: number | OpsiJalankanAgen,
  ): Promise<HasilAgen>;
  tanyaKopilot(id: string, pertanyaan: string, opsi?: { sebagai_pihak_id?: string | null; nada_negosiasi?: NadaNegosiasi }): Promise<HasilKopilot>;
  tanyaKopilotStream(
    id: string,
    pertanyaan: string,
    opsi?: { sebagai_pihak_id?: string | null; nada_negosiasi?: NadaNegosiasi },
    onAcara?: (a: AcaraStreamAgen) => void,
    hentikan?: AbortSignal,
  ): Promise<HasilKopilot>;
  jalankanMutasiMentah(method: "PUT" | "POST", endpointApi: string, payload?: Record<string, unknown>): Promise<unknown>;
  riwayat(id: string): Promise<LangkahAgen[]>;
}

/** next.config.ts meneruskan alamat ini ke backend, jadi browser tidak terkena batasan CORS. */
const PANGKAL = "/api-sejalan";
const BATAS_WAKTU_MS = 90_000;

/** Lama menunggu dari header `Retry-After`, ditulis menggantikan "sebentar" di kalimat backend. */
export function pesanTunggu(pesan: string, retryAfter: string | null): string {
  const detik = /^\d+$/.test(retryAfter ?? "") ? Number(retryAfter) : 0;
  if (!detik) return pesan;
  const lama = detik < 60 ? `${detik} detik` : `${Math.ceil(detik / 60)} menit`;
  const ganti = pesan.replace(/tunggu (?:sebentar|beberapa menit)/i, (t) => `${t.slice(0, 6)} ${lama}`);
  return ganti === pesan ? `${pesan} Coba lagi dalam ${lama}.` : ganti;
}

/** Permintaan ke agen sudah berangkat tetapi jawabannya tidak lengkap. Agen bisa jadi tetap selesai di server. */
export const KODE_TERPUTUS = "SAMBUNGAN_TERPUTUS";
const terputus = () => new GalatApi(KODE_TERPUTUS, "Sambungan terputus saat agen bekerja.");

export type Sesi = { token: () => Promise<string>; segarkan: () => Promise<string> };

/** Batas waktu, digabung dengan tombol berhenti bila ada. `AbortSignal.any` belum ada di sebagian browser yang didukung. */
function batasWaktu(hentikan?: AbortSignal): AbortSignal {
  const batas = AbortSignal.timeout(BATAS_WAKTU_MS);
  if (!hentikan) return batas;
  const gabungan = new AbortController();
  for (const s of [batas, hentikan]) {
    if (s.aborted) gabungan.abort(s.reason);
    else s.addEventListener("abort", () => gabungan.abort(s.reason), { once: true });
  }
  return gabungan.signal;
}

/** Pembaca SSE generik dari Response.body (menangani potongan chunk dan CRLF/LF). */
async function bacaStreamSse<T>(res: Response, onAcara?: (a: AcaraStreamAgen) => void): Promise<T | null> {
  if (!res.body) return null;
  const pembaca = res.body.getReader();
  const dekoder = new TextDecoder();
  let sisa = "";
  let hasilAkhir: T | null = null;
  let nomor = 0;

  const prosesBlok = (blok: string) => {
    const baris = blok.split(/\r?\n/);
    let event = "pesan";
    let id = "";
    const dataBaris: string[] = [];
    for (const b of baris) {
      if (b.startsWith("event:")) event = b.slice(6).trim();
      else if (b.startsWith("id:")) id = b.slice(3).trim();
      else if (b.startsWith("data:")) dataBaris.push(b.slice(5).trim());
    }
    if (!dataBaris.length) return;
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(dataBaris.join("\n")) as Record<string, unknown>;
    } catch {
      return;
    }
    nomor += 1;
    const acara: AcaraStreamAgen = {
      id: id || `${Date.now()}-${nomor}`,
      tipe: event as AcaraStreamAgen["tipe"],
      data,
      waktu: Date.now(),
    };
    onAcara?.(acara);
    if (event === "galat") {
      throw new GalatApi(
        String(data.kode ?? "KESALAHAN_SERVER"),
        String(data.pesan ?? "Agen mengalami kendala saat memproses."),
        typeof data.status === "number" ? data.status : 500,
      );
    }
    if (event === "selesai") {
      hasilAkhir = data as unknown as T;
    }
  };

  while (true) {
    const { done, value } = await pembaca.read();
    if (value) sisa += dekoder.decode(value, { stream: !done });
    const potongan = sisa.split(/\r?\n\r?\n/);
    sisa = done ? "" : (potongan.pop() ?? "");
    for (const p of potongan) {
      if (p.trim()) prosesBlok(p);
    }
    if (done) {
      if (sisa.trim()) prosesBlok(sisa);
      break;
    }
  }
  return hasilAkhir;
}

/** Uang muka yang selalu dibandingkan. */
const DP_BAKU_BP = [1000, 1500, 2000];

export function buatKlienLangsung(sesi: Sesi, ambil: typeof fetch = (...a) => fetch(...a)): Klien {
  const galatDari = (res: Response, j: { kode?: string; pesan?: string } | null, bawaan: string) =>
    new GalatApi(j?.kode ?? "KESALAHAN_SERVER", res.status === 429 ? pesanTunggu(j?.pesan ?? "Terlalu banyak permintaan.", res.headers.get("retry-after")) : (j?.pesan ?? bawaan), res.status);

  async function panggil<T>(
    metode: string,
    jalur: string,
    isi?: unknown,
    kepala: Record<string, string> = {},
    ulang = true,
    publik = false,
  ): Promise<T> {
    const token = publik ? null : ulang ? await sesi.token() : await sesi.segarkan();
    let res: Response;
    try {
      res = await ambil(`${PANGKAL}${jalur}`, {
        method: metode,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(isi === undefined ? {} : { "Content-Type": "application/json" }),
          ...kepala,
        },
        body: isi === undefined ? undefined : JSON.stringify(isi),
        signal: AbortSignal.timeout(BATAS_WAKTU_MS),
      });
    } catch (e) {
      const lama = e instanceof DOMException && e.name === "TimeoutError";
      throw new GalatApi("TIDAK_TERSAMBUNG", lama ? "Server terlalu lama menjawab. Coba lagi." : "Server tidak bisa dihubungi. Periksa internet, lalu coba lagi.");
    }
    // sesi kedaluwarsa: masuk ulang sekali, lalu ulangi permintaan yang sama
    if (!publik && res.status === 401 && ulang) return panggil(metode, jalur, isi, kepala, false, false);
    const j = (await res.json().catch(() => null)) as { ok?: boolean; data?: T; kode?: string; pesan?: string } | null;
    if (!j?.ok) throw galatDari(res, j, "Server sedang bermasalah. Coba lagi beberapa saat.");
    return j.data as T;
  }

  async function panggilStream<T>(
    jalur: string,
    isi: unknown,
    fallbackJalur: string,
    onAcara?: (a: AcaraStreamAgen) => void,
    hentikan?: AbortSignal,
    ulang = true,
  ): Promise<T> {
    const token = ulang ? await sesi.token() : await sesi.segarkan();
    let res: Response;
    try {
      res = await ambil(`${PANGKAL}${jalur}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify(isi),
        signal: batasWaktu(hentikan),
      });
    } catch {
      // permintaan bisa sudah sampai di server, jadi tidak dikirim ulang otomatis
      throw terputus();
    }
    if (res.status === 401 && ulang) return panggilStream<T>(jalur, isi, fallbackJalur, onAcara, hentikan, false);
    const tipe = res.headers.get("content-type") ?? "";
    if (!res.ok || !tipe.includes("text/event-stream")) {
      const j = (await res.json().catch(() => null)) as { ok?: boolean; data?: T; kode?: string; pesan?: string } | null;
      if (j?.ok) return j.data as T;
      if (j || res.status === 429) throw galatDari(res, j, "Agen sedang bermasalah.");
      // alamat stream tidak dikenal berarti agen pasti belum berjalan, jadi aman memakai jalur biasa
      if (res.status === 404 || res.status === 405) return panggil<T>("POST", fallbackJalur, isi);
      throw terputus();
    }
    const selesai = await bacaStreamSse<T>(res, onAcara).catch((e: unknown) => {
      throw e instanceof GalatApi ? e : terputus();
    });
    if (selesai === null) throw terputus();
    return selesai;
  }

  const r = (id: string, akhir = "") => `/rencana/${id}${akhir}`;
  return {
    async bukaRencana(sudahAda) {
      const daftar = sudahAda ?? (await panggil<{ daftar: { id: string }[] }>("GET", "/rencana")).daftar;
      if (daftar[0]) return { id: daftar[0].id, pihakId: null };
      const baru = await panggil<{ id: string; pihak?: Pihak[] }>("POST", "/rencana", { contoh: true });
      return { id: baru.id, pihakId: baru.pihak?.find((p) => p.peran === "calon_b")?.id ?? null };
    },
    daftarRencana: async () => (await panggil<{ daftar: RingkasanDaftarRencana[] }>("GET", "/rencana")).daftar,
    buatRencanaBaru: (isi) => panggil("POST", "/rencana", isi),
    undanganPasangan: (id) => panggil("POST", r(id, "/undangan-pasangan"), {}),
    gabungPasangan: (kode, namaBaru) =>
      panggil("POST", "/rencana/gabung", namaBaru ? { kode, nama_baru: namaBaru } : { kode }),
    tautanKeluarga: (id, nama = "Keluarga") => panggil("POST", r(id, "/tautan-keluarga"), { nama, masa_berlaku_jam: 72 }),
    kirimMasukanKeluarga: (kode, wajib, bisaDitawar) =>
      panggil("POST", "/keluarga/masukan", { kode, wajib, bisa_ditawar: bisaDitawar }, {}, true, true),
    rencana: (id, sebagai) => panggil("GET", r(id, sebagai ? `?sebagai=${sebagai}` : "")),
    simpanPesta: (id, isi) => panggil("PUT", r(id, "/pesta"), isi),
    simpanProfil: (id, isi) => panggil("PUT", r(id, "/profil"), isi),
    simpanKpr: (id, isi) => panggil("PUT", r(id, "/kpr"), isi),
    simpanMasukan: (id, isi) => panggil("PUT", r(id, "/masukan"), isi),
    hitungSkenario: (id) => panggil("POST", r(id, "/skenario"), {}),
    komparasi: (id, uangMukaBp) => {
      const tambahan = uangMukaBp !== undefined && !DP_BAKU_BP.includes(uangMukaBp);
      const q = new URLSearchParams(tambahan ? { daftar_dp_bp: [...DP_BAKU_BP, uangMukaBp].sort((a, b) => a - b).join() } : {});
      return panggil("GET", r(id, `/komparasi-dp${tambahan ? `?${q}` : ""}`));
    },
    komparasiSkemaRumah: (id) => panggil("GET", r(id, "/komparasi-skema-rumah")),
    katalogRumah: (filter) => {
      const q = new URLSearchParams();
      if (filter?.kota_kab) q.set("kota_kab", filter.kota_kab);
      if (filter?.kondisi) q.set("kondisi", filter.kondisi);
      if (filter?.skema) q.set("skema", filter.skema);
      if (filter?.harga_maks) q.set("harga_maks", String(filter.harga_maks));
      const qs = q.toString();
      return panggil("GET", `/rumah/katalog${qs ? `?${qs}` : ""}`, undefined, {}, true, true);
    },
    cariReferensi: (kueri, topik, wilayah) =>
      panggil("GET", `/referensi/cari?${new URLSearchParams({ kueri, topik, ...(wilayah ? { wilayah } : {}) })}`, undefined, {}, true, true),
    rumahTerdekat: (id) => panggil("GET", r(id, "/rumah-terdekat")),
    opsiVendor: (id, filter) => {
      const q = new URLSearchParams();
      if (filter?.kategori) q.set("kategori", filter.kategori);
      if (filter?.jumlah_tamu !== undefined) q.set("jumlah_tamu", String(filter.jumlah_tamu));
      if (filter?.kota_kab) q.set("kota_kab", filter.kota_kab);
      const qs = q.toString();
      return panggil("GET", r(id, `/opsi-vendor${qs ? `?${qs}` : ""}`));
    },
    ringkasanKeluarga: (id) => panggil("GET", r(id, "/ringkasan-keluarga")),
    subsidi: (x) => {
      const q = new URLSearchParams({
        wilayah: x.kota_kab,
        gaji_gabungan: String(x.profil_dana?.gaji_gabungan ?? 0),
        harga_rumah: String(x.rencana_kpr?.harga_rumah ?? 0),
      });
      return panggil("GET", `/kpr/subsidi?${q}`);
    },
    vendor: async (kota) => (await panggil<{ daftar: Vendor[] }>("GET", `/vendor?${new URLSearchParams({ kota_kab: kota })}`)).daftar,
    buatPesan: (id, isi) => panggil("POST", r(id, "/pesan"), isi),
    buatDrafNego: (id, isi = {}) => panggil("POST", r(id, "/pesan/nego"), isi),
    // satu kunci per pesan: menekan dua kali atau memuat ulang halaman tidak mengirim dua kali
    kirimPesan: (pesanId) =>
      panggil("POST", `/pesan/${pesanId}/kirim`, undefined, { "Idempotency-Key": `kirim-${pesanId}` }),
    kirimKelompok: (id, kelompokId) =>
      panggil("POST", r(id, `/kelompok-pesan/${kelompokId}/kirim`), undefined, { "Idempotency-Key": `kirim-${kelompokId}` }),
    perbandinganKatering: async (id) => {
      const h = await panggil<PerbandinganKatering | { ada_perbandingan: false }>("GET", r(id, "/perbandingan-vendor"));
      return h.ada_perbandingan ? h : null;
    },
    pilihKatering: (id, pesanId, versi) => panggil("POST", r(id, "/vendor-terpilih"), { pesan_id: pesanId, versi }),
    emailAktif: async () =>
      Boolean((await panggil<{ email_resend?: { aktif?: boolean } }>("GET", "/kesehatan", undefined, {}, true, true)).email_resend?.aktif),
    buatKodePortalVendor: (id) => panggil("POST", r(id, "/portal-vendor/kode"), {}),
    // Kode lewat header, karena alamat permintaan tersimpan di log server. Disandikan, sebab header menolak huruf di luar Latin.
    ambilRuangPortalVendor: (kode) => panggil("GET", "/portal-vendor/ruang", undefined, { "X-Kode-Portal": encodeURIComponent(kode) }, true, true),
    balasPortalVendor: (isi) => panggil("POST", "/portal-vendor/balas", isi, {}, true, true),
    penawaran: async (id) => (await panggil<{ daftar: Penawaran[] }>("GET", r(id, "/penawaran"))).daftar,
    penawaranManual: (id, isi) => panggil("POST", r(id, "/penawaran-manual"), isi),
    setujui: (id, isi) => panggil("POST", r(id, "/persetujuan"), isi),
    kunci: (id, versi) => panggil("POST", r(id, "/kunci"), { versi }),
    bukaVersiBaru: (id) => panggil("POST", r(id, "/buka-versi-baru"), {}),
    aturUlang: (id) => panggil("POST", r(id, "/atur-ulang"), {}),
    hapusRencana: (id) => panggil("DELETE", r(id)),
    jalankanAgen: async (id, opsi) => panggil("POST", r(id, "/agen/jalankan"), susunIsiAgen(opsi)),
    jalankanAgenStream: async (id, onAcaraAtauOpsi, opsi) => {
      const onAcara = typeof onAcaraAtauOpsi === "function" ? onAcaraAtauOpsi : undefined;
      const arg = typeof onAcaraAtauOpsi === "function" ? opsi : onAcaraAtauOpsi;
      return panggilStream(r(id, "/agen/stream"), susunIsiAgen(arg), r(id, "/agen/jalankan"), onAcara);
    },
    tanyaKopilot: (id, pertanyaan, opsi) => panggil("POST", r(id, "/agen/tanya"), { pertanyaan, ...opsi }),
    tanyaKopilotStream: (id, pertanyaan, opsi, onAcara, hentikan) =>
      panggilStream(r(id, "/agen/tanya/stream"), { pertanyaan, ...opsi }, r(id, "/agen/tanya"), onAcara, hentikan),
    jalankanMutasiMentah: (method, endpointApi, payload) => {
      const bersih = endpointApi.startsWith("/api/") ? endpointApi.slice(4) : endpointApi;
      return panggil(method, bersih, payload ?? {});
    },
    riwayat: async (id) => (await panggil<{ daftar: LangkahAgen[] }>("GET", r(id, "/riwayat-agen"))).daftar,
  };
}
