/**
 * Bentuk data dari backend sejalan-be, kontrak versi 2.4.0
 * (GET /api/kontrak). Hanya bagian yang dipakai website.
 * Uang = bilangan bulat rupiah. Persen dan bunga = basis poin (700 = 7%).
 */

export type StatusRencana =
  | "DRAF"
  | "MENUNGGU_BATAS"
  | "MENYUSUN_PESAN"
  | "MENUNGGU_IZIN_KIRIM"
  | "MENUNGGU_BALASAN"
  | "MEMERIKSA_BIAYA"
  | "MENUNGGU_KUNCI"
  | "TERKUNCI";

export type Peran = "calon_a" | "calon_b" | "keluarga";
export type Calon = Exclude<Peran, "keluarga">;
export type Objek = "batas_pesta" | "pesan_vendor" | "rencana_akhir";
export type Keputusan = "setuju" | "ubah" | "tolak";
export type Kategori = "gedung" | "katering" | "wo" | "dekorasi" | "dokumentasi" | "rias" | "lain";
export type JenisHunian = "biasa" | "subsidi" | "cash_bertahap" | "cash_keras";
export type KondisiRumah = "baru_developer" | "rumah_jadi" | "rumah_second" | "indent";
export type SaluranPesan = "simulasi" | "portal_vendor" | "email_resend";
export type ArahPesan = "keluar" | "masuk";
export type NamaSubAgen = "penjaga_hunian" | "mediator_pasangan" | "auditor_vendor";
export type NadaNegosiasi = "sopan_tegas" | "hemat_maksimal" | "minta_rincian";

export type Pihak = {
  id: string;
  peran: Peran;
  nama: string;
  terhubung_perangkat?: boolean;
  /** batas_rahasia hanya ada pada pihak yang sedang dibuka; backend menghapus milik pihak lain. */
  masukan: { wajib: string[]; bisa_ditawar: string[]; batas_rahasia?: number | null } | null;
};

export type ProfilDana = {
  tabungan: number;
  dana_darurat: number;
  setoran_bulanan: number;
  gaji_gabungan: number;
  cicilan_lain: number;
};

export type RencanaKpr = {
  jenis: JenisHunian;
  kondisi_rumah?: KondisiRumah;
  tipe_rumah?: string;
  harga_rumah: number;
  biaya_awal: number;
  biaya_renovasi?: number;
  uang_muka_bp: number;
  tenor_tahun: number;
  tenor_bulan?: number | null;
  bunga_promo_bp: number;
  lama_promo_tahun: number;
  bunga_lanjut_bp: number;
  batas_rasio_bp: number;
};

export type PengaturanPesta = {
  target_tamu: number;
  harga_per_tamu: number;
  biaya_gedung?: number;
  kebutuhan_lain: number;
  kota_kab: string;
  batas_tunggu_bulan: number;
};

export type UjiBunga = { kenaikanBp: number; cicilanLanjut: number; rasioLanjutBp: number | null; lewatBatasRasio: boolean };
export type Benturan = { kode: string; pihak_terkait: string; penjelasan: string };

export type Skenario = {
  id: string;
  versi: number;
  label: string;
  jumlah_tamu: number;
  biaya_pesta: number;
  sisa_dana: number;
  bulan_menunggu: number | null;
  cicilan_awal: number;
  cicilan_lanjut: number;
  rasio_bp: number | null;
  alasan: string;
  detail_hitung: {
    biaya_brosur: number;
    biaya_gedung?: number;
    biaya_tambahan: number;
    sanggup_dibayar: boolean;
    lewat_batas_tunggu: boolean;
    lewat_batas_rasio_kpr: boolean;
    dampak_kausal: { ringkasan: string; bulanSebelum: number | null; bulanSesudah: number | null };
    uji_kejut_bunga: UjiBunga[];
    benturan: Benturan[];
  };
};

export type Persetujuan = { pihak_id: string; versi: number; objek: Objek; objek_id: string | null; keputusan: Keputusan };

export type PesanVendor = {
  id: string;
  vendor_id: string | null;
  versi_rencana: number;
  jumlah_tamu: number;
  isi: string;
  status: "draf" | "terkirim" | "ditolak";
  arah?: ArahPesan;
  putaran?: number;
  saluran?: SaluranPesan;
  email_tujuan?: string | null;
  vendor_nama_bebas?: string | null;
  /** Nomor dari layanan email. null berarti layanan email tidak pernah menerima pesannya. */
  email_message_id?: string | null;
  /** Sama untuk pesan-pesan yang ditanyakan bersama ke beberapa vendor simulasi. */
  kelompok_id?: string | null;
  dibuat?: string;
  dikirim_pada?: string | null;
};

export type Rencana = PengaturanPesta & {
  id: string;
  status: StatusRencana;
  versi: number;
  jumlah_susun_ulang: number;
  /** Vendor yang dipakai di hitungan setelah beberapa vendor dibandingkan. */
  vendor_terpilih?: string | null;
  mode_demo?: boolean;
  peran_saya?: Calon | null;
  pihak: Pihak[];
  profil_dana: ProfilDana | null;
  rencana_kpr: RencanaKpr | null;
  skenario: Skenario[];
  persetujuan: Persetujuan[];
  pesan_vendor: PesanVendor[];
};

export type RingkasanDaftarRencana = {
  id: string;
  status: StatusRencana;
  versi: number;
  kota_kab: string;
  target_tamu: number;
  mode_demo?: boolean;
  dibuat?: string;
};

export type Biaya = {
  id: string;
  jenis: string;
  nilai: number | null;
  kutipan: string;
  perlu_ditanyakan: boolean;
  /** true bila vendor mengganti angka ini di balasan yang lebih baru. */
  digantikan?: boolean;
};

/** Jawaban POST /pesan/:id/kirim. `email` hanya terisi untuk saluran email. */
export type HasilKirim = {
  status?: string;
  email?: { terkirim: boolean; alasan?: string } | null;
  /** true bila kode portal yang aktif dibuat untuk vendor lain. */
  perlu_kode_portal_baru?: boolean;
};

export type Penawaran = {
  id: string;
  /** Pesan yang dijawab, atau pesan masuk yang memuat penawaran ini. */
  pesan_id?: string | null;
  diterima_pada?: string;
  vendor_nama: string;
  kategori: Kategori;
  sumber: "simulasi" | "manual" | "portal_vendor" | "email_resend";
  isi_asli: string;
  biaya: Biaya[];
  /** true bila balasan ini masuk hitungan biaya sebenarnya. Kosong di data contoh. */
  dihitung?: boolean;
};

export type Vendor = { id: string; nama: string; kategori: Kategori };

export type StatusKatering = "pasti" | "belum_pasti" | "mencurigakan" | "tanpa_harga" | "penuh";

/** Satu katering di perbandingan. Semua angka dan urutannya dari backend. */
export type KateringDibandingkan = {
  /** Pesan permintaan harganya. Dipakai saat memilih katering ini. */
  pesan_id: string;
  vendor_nama: string;
  penawaran_id: string | null;
  status: StatusKatering;
  bisa_dipilih: boolean;
  harga_per_tamu: number | null;
  harga_paket: number | null;
  biaya_tambahan: number;
  total: number | null;
  /** Kutipan biaya yang disebut vendor tanpa angka. */
  belum_jelas: string[];
  catatan: string[];
  terpilih: boolean;
  diusulkan: boolean;
};

/** Harga usaha sungguhan di kota yang sama. Mereka tidak ikut ditanyai. */
export type AcuanHargaKatering = {
  kota_kab: string;
  min_per_tamu: number;
  maks_per_tamu: number;
  sumber: { nama_item: string; harga_min: number; harga_maks: number; status: string; sumber_url: string | null; diambil_pada: string | null }[];
  catatan: string;
};

/** Balasan beberapa katering simulasi yang ditanyai bersama. Berbeda dari chat vendor yang ditempel sendiri. */
export type PerbandinganKatering = {
  ada_perbandingan: true;
  kelompok_id: string;
  jumlah_tamu: number;
  kota_kab: string;
  versi: number;
  vendor_terpilih: string | null;
  vendor_diusulkan: string | null;
  alasan_usulan: string;
  daftar: KateringDibandingkan[];
  acuan_harga: AcuanHargaKatering | null;
  draf_tawaran: string | null;
};

export type Komparasi = {
  batas_rasio_bp: number;
  perbandingan: {
    uang_muka_bp: number;
    bulan_menunggu: number | null;
    cicilan_setelah_promo: number;
    rasio_setelah_promo_bp: number | null;
    lewat_batas_rasio: boolean;
    uji_kejut_bunga: UjiBunga[];
  }[];
};

export type ItemKomparasiSkemaRumah = {
  jenis: JenisHunian;
  label: string;
  ringkasan_skema: string;
  uang_muka_bp: number;
  dana_awal_total: number;
  pinjaman: number;
  tenor_bulan: number;
  bulan_menunggu: number | null;
  cicilan_awal: number;
  cicilan_lanjut: number;
  rasio_lanjut_bp: number | null;
  total_bayar_estimasi: number;
  total_bunga_estimasi: number;
  lewat_batas_tunggu: boolean;
  lewat_batas_rasio: boolean;
  layak_keseluruhan: boolean;
  uji_kejut_bunga: UjiBunga[];
  kelebihan: string[];
  risiko: string[];
};

export type KomparasiSkemaRumah = {
  rencana_id: string;
  kota_kab: string;
  harga_rumah: number;
  kondisi_rumah: KondisiRumah;
  tipe_rumah: string;
  biaya_renovasi: number;
  biaya_pesta_acuan: number;
  rekomendasi_terbaik: JenisHunian;
  perbandingan: ItemKomparasiSkemaRumah[];
};

export type ItemKatalogRumah = {
  kota_kab: string;
  kecamatan_contoh: string;
  tipe_rumah: string;
  luas_bangunan_m2: number;
  luas_tanah_m2: number;
  kamar_tidur: number;
  kamar_mandi: number;
  kondisi: KondisiRumah;
  harga_min: number;
  harga_maks: number;
  estimasi_biaya_awal_bp: number;
  estimasi_renovasi_min: number;
  cocok_skema: JenisHunian[];
  status: string;
  sumber_url?: string;
  diambil_pada?: string;
  catatan: string;
};

export type SumberReferensiPasar = {
  judul: string;
  url: string;
  domain: string;
};

export type TopikReferensi = "rumah" | "vendor_pesta" | "bunga_kpr" | "umum";

/** Jawaban GET /referensi/cari. `mode_cadangan` berarti pencarian webnya gagal, jadi isinya dari catatan Sejalan. */
export type HasilReferensi = {
  kueri: string;
  topik: TopikReferensi;
  ringkasan: string;
  sumber: SumberReferensiPasar[];
  mode_cadangan: boolean;
  diambil_pada: string;
};

/** Rumah katalog yang sudah dihitung backend dengan dana pasangan. */
export type RumahTerdekat = ItemKatalogRumah & {
  skema: JenisHunian;
  harga_acuan: number;
  biaya_awal: number;
  dana_awal: number;
  bulan_menunggu: number | null;
  cicilan_awal: number;
  cicilan_lanjut: number;
  rasio_lanjut_bp: number | null;
  lewat_batas_tunggu: boolean;
  lewat_batas_rasio: boolean;
};

export type HasilRumahTerdekat = {
  rencana_id: string;
  versi: number;
  kota_kab: string;
  batas_tunggu_bulan: number;
  batas_rasio_bp: number;
  uang_muka_bp: number;
  jumlah_katalog: number;
  pilihan: {
    skenario_id: string | null;
    jumlah_tamu: number;
    biaya_pesta: number;
    jumlah_terjangkau: number;
    rumah: RumahTerdekat[];
    /** Diisi hanya bila tidak ada yang terjangkau. */
    paling_mendekati: RumahTerdekat | null;
  }[];
};

export type HasilKatalogRumah = {
  jumlah: number;
  status_ketersediaan: string;
  daftar: ItemKatalogRumah[];
};

export type CekSubsidi = {
  hasil: "mungkin_memenuhi" | "tidak_memenuhi" | "perlu_dicek";
  alasan: string[];
  sumberUrl: string | null;
  diambilPada: string | null;
  catatanPenting: string;
};

export type LangkahAgen = {
  id: string;
  langkah_ke: number;
  sub_tugas: string;
  alat: string;
  hasil: { sumber_pemicu?: "tool_call_llm" | "orkestrator_deterministik" } | null;
  durasi_ms: number;
  galat: string | null;
  mode_cadangan: boolean;
  dibuat: string;
};

export type SkorTransparansi = {
  skor: number;
  tingkat_risiko: "rendah" | "sedang" | "tinggi" | "bahaya_injeksi";
  /** Harga paket yang ditulis vendor, sebelum biaya di luar brosur. */
  total_paket_utama?: number;
  total_biaya_tambahan: number;
  jumlah_biaya_tersembunyi: number;
  jumlah_perlu_ditanyakan: number;
  pertanyaan_wajib: string[];
};

export type JejakKoreksi = {
  iterasi: number;
  strategi: string;
  biaya_sebelum: number;
  biaya_sesudah: number;
  bulan_sebelum: number | null;
  bulan_sesudah: number | null;
  lolos_batas: boolean;
};

export type DewanAgen = {
  penjaga_hunian: {
    judul: string;
    status: "aman" | "waspada" | "bahaya";
    ringkasan: string;
    temuan_angka: string[];
    rekomendasi_utama: string;
  };
  mediator_pasangan: {
    judul: string;
    privasi_terjaga: true;
    ringkasan: string;
    dijaga_wajib: string[];
    kompromi_ditawarkan: string[];
    benturan_terdeteksi: number;
  };
  auditor_vendor: {
    judul: string;
    skor_transparansi?: number;
    tingkat_risiko?: SkorTransparansi["tingkat_risiko"];
    perisai_injeksi_aktif: boolean;
    ringkasan: string;
    pertanyaan_wajib: string[];
  };
};

export type AksiDisarankan = {
  id: string;
  label: string;
  deskripsi: string;
  jenis: "api_mutasi" | "salin_teks";
  method?: "PUT" | "POST";
  endpoint?: string;
  payload?: Record<string, unknown>;
  teks_salin?: string;
};

export type HasilAgen = {
  rencana_id?: string;
  status_awal?: StatusRencana;
  status_akhir?: StatusRencana;
  versi?: number;
  ringkasan?: string;
  penyedia_ai?: "agnes" | "gemini" | "cadangan_deterministik";
  mode_cadangan: boolean;
  dewan_agen?: DewanAgen;
  aksi_disarankan?: AksiDisarankan[];
  data?: {
    jejak_koreksi?: JejakKoreksi[];
    /** Alasan agen hanya menyiapkan satu pesan, walau diminta menanyai beberapa vendor. */
    catatan?: string | null;
    audit_vendor?: { skor_transparansi?: SkorTransparansi | null; terdeteksi_injeksi?: boolean; draf_balasan_wa?: string | null };
    [k: string]: unknown;
  };
};

export type HasilKopilot = {
  rencana_id: string;
  status_rencana: StatusRencana;
  versi: number;
  pertanyaan: string;
  jawaban: string;
  penyedia_ai: "agnes" | "gemini" | "cadangan_deterministik";
  mode_cadangan: boolean;
  alat_dipanggil: {
    alat: string;
    durasi_ms: number;
    sumber_pemicu: "tool_call_llm" | "orkestrator_deterministik";
  }[];
  sumber_referensi?: SumberReferensiPasar[];
  aksi_disarankan: AksiDisarankan[];
  data_simulasi: Record<string, unknown>;
};

export type AcaraStreamAgen = {
  id: string;
  tipe:
    | "langkah_mulai"
    | "sub_agen"
    | "pikiran_agen"
    | "panggil_alat"
    | "hasil_alat"
    | "perisai_keamanan"
    | "revisi_mandiri"
    | "gerbang_manusia"
    | "selesai"
    | "galat";
  data: Record<string, unknown>;
  waktu: number;
};

export type HasilManual = {
  penawaran: Penawaran;
  mode_cadangan: boolean;
  vendor_penuh: boolean;
  terdeteksi_injeksi: boolean;
  skor_transparansi?: SkorTransparansi;
  draf_balasan_wa?: string | null;
  /** Harga paket ditambah semua biaya yang nilainya terbaca. */
  total_biaya_terbongkar?: number;
  dampak_kpr?: { tambahanBulanMenunggu: number | null; ringkasan: string } | null;
};

export type UndanganPasangan = {
  rencana_id: string;
  pihak_id: string;
  nama: string;
  kode: string;
  jalur_gabung: string;
  catatan: string;
  berlaku_sampai?: string;
};

export type TautanKeluarga = {
  pihak_id: string;
  nama: string;
  kode: string;
  berlaku_sampai: string;
  catatan: string;
};

export type InfoPortalVendor = {
  rencana_id: string;
  kode_portal: string;
  jalur_portal: string;
  email_resend?: { aktif: boolean };
};

export type RuangPortalVendor = {
  rencana_id: string;
  kota_kab: string;
  target_tamu: number;
  nama_pasangan: string;
  /** true hanya untuk rencana contoh. Vendor sungguhan tidak melihat alat uji. */
  mode_demo?: boolean;
  /** Vendor yang dituju pasangan. Bila terisi, nama vendor tidak perlu diketik. */
  vendor_nama?: string | null;
  status: StatusRencana;
  pesan: {
    id: string;
    arah: ArahPesan;
    putaran: number;
    saluran: SaluranPesan;
    vendor_nama_bebas: string | null;
    jumlah_tamu: number;
    isi: string;
    status: string;
    dibuat: string;
  }[];
};

export type RingkasanKeluarga = {
  judul: string;
  rencana_id: string;
  status: StatusRencana;
  versi: number;
  kota_kab: string;
  target_tamu: number;
  biaya_gedung?: number;
  batas_tunggu_bulan: number;
  pihak: Pihak[];
  skenario: Skenario[];
  temuan_penawaran_vendor: {
    vendor_nama: string;
    kategori: Kategori;
    sumber: string;
    /** false untuk chat tempelan dan vendor yang tidak dipakai di hitungan. */
    dihitung?: boolean;
    biaya: Biaya[];
  }[];
  persetujuan_versi_terkini: Persetujuan[];
  catatan_privasi: string;
  dibuat_pada: string;
};

/** Harga brosur vendor itu sendiri ditulis sebagai satu angka. Bila brosurnya tidak ada, isinya kisaran harga sejenis di kotanya. */
export type KandidatVendorSimulasi = {
  id: string;
  nama: string;
  kategori: Kategori;
  kota_kab: string;
  simulasi: boolean;
  perkiraan_total_min: number | null;
  perkiraan_total_maks: number | null;
  masuk_kriteria: boolean | null;
  alasan_kriteria: string;
  bisa_ditanyai_bersama: boolean;
};

export type AcuanVendorNyata = {
  nama_item: string;
  kategori: Kategori;
  satuan: string;
  harga_min: number;
  harga_maks: number;
  perkiraan_total_min: number;
  perkiraan_total_maks: number;
  masuk_kriteria: boolean | null;
  alasan_kriteria: string;
  status: string;
  sumber_url: string;
  diambil_pada: string;
  catatan: string;
};

export type KombinasiPaket = {
  nama_paket: string;
  estimasi_min: number;
  estimasi_maks: number;
  sesuai_batas: boolean;
  rincian: {
    kategori: string;
    nama_item: string;
    perkiraan: number;
    status: string;
    sumber_url: string;
    catatan: string;
  }[];
};

export type OpsiVendor = {
  rencana_id: string;
  kota_kab: string;
  jumlah_tamu: number;
  mode_demo: boolean;
  batas_anggaran_pesta: number | null;
  harga_per_tamu_rencana: number;
  biaya_gedung_rencana: number;
  kebutuhan_lain_rencana: number;
  kandidat_simulasi: KandidatVendorSimulasi[];
  acuan_vendor_nyata: AcuanVendorNyata[];
  kombinasi_paket: KombinasiPaket[];
};

export type VendorPilihanAgen = {
  vendor_nama: string;
  kategori?: Kategori;
  saluran?: SaluranPesan;
  email_tujuan?: string;
};

export type OpsiJalankanAgen = {
  jumlah_vendor?: number;
  vendor_ids?: string[];
  vendor_pilihan?: VendorPilihanAgen;
};
