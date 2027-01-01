"use client";

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { ALAMAT_API } from "@/konfigurasi";
import { rapikanChatVendor } from "@/lib/teks-vendor";
import { isianDari, kolomBentrok, sasaranSaran, saranTawar, type UbahanIsian } from "./isian-profil";
import { GalatApi, KODE_TERPUTUS, buatKlienLangsung, type BuatRencanaBaru, type FilterKatalog, type FilterOpsiVendor, type Klien, type Masukan } from "./klien";
import { klienTanpaNama } from "./nama-peran";
import { KUNCI_RENCANA_AKTIF, PEMBUKA_TAMU_BARU, ambilDenganAwal, ambilIsi, buka, sasaranAwal, simpanSasaran, type Sasaran } from "./pembuka";
import { vendorIdDraf } from "./pesan-vendor";
import { selaraskanVersi } from "./selaras";
import { keluarSesi, sesiBaruSajaBerganti, sesiTamu, siapkanPustakaLogin, tamuBaru, tokenTersimpan } from "./sesi";
import { bacaTempelan, kunciTempelan, simpanTempelan, tambahTempelan } from "./tempelan";
import type {
  AcaraStreamAgen,
  AksiDisarankan,
  Calon,
  CekSubsidi,
  DewanAgen,
  HasilAgen,
  HasilKatalogRumah,
  HasilKopilot,
  HasilManual,
  HasilRumahTerdekat,
  InfoPortalVendor,
  JejakKoreksi,
  Kategori,
  Keputusan,
  Komparasi,
  KomparasiSkemaRumah,
  LangkahAgen,
  NadaNegosiasi,
  Objek,
  OpsiJalankanAgen,
  OpsiVendor,
  Penawaran,
  PerbandinganKatering,
  PesanVendor,
  Rencana,
  RingkasanDaftarRencana,
  RingkasanKeluarga,
  SaluranPesan,
  SkorTransparansi,
  TautanKeluarga,
  UndanganPasangan,
  Vendor,
} from "./tipe";
import { ditujuPesan, isianLengkap, kabarSetuju, pesanAktif, pihakDenganPeran, setujuBerdua, sudahSampai, sudahSetuju, type Dituju } from "./turunan";

/**
 * Satu-satunya penghubung halaman dengan backend. Setelah setiap tindakan, rencana
 * dimuat ulang dari server, jadi versi dan persetujuan di layar selalu yang terbaru.
 */

export type DataRencana = {
  rencana: Rencana;
  penawaran: Penawaran[];
  riwayat: LangkahAgen[];
  vendor: Vendor[];
  komparasi: Komparasi | null;
  komparasiSkema: KomparasiSkemaRumah | null;
  /** Rumah yang masih terjangkau setelah tiap skenario pesta. Null sebelum skenario ada. */
  rumahTerdekat: HasilRumahTerdekat | null;
  /** Daftar rumah masih dicari. Pencariannya paling lama, jadi isi lain tampil lebih dulu. */
  rumahMenyusul: boolean;
  subsidi: CekSubsidi | null;
  /** Hitungan KPR masih diambil. Hanya saat rencana pertama dibuka, supaya isi utamanya tampil lebih dulu. */
  hitunganMenyusul: boolean;
  /** Balasan beberapa katering yang ditanyai bersama. null bila hanya satu vendor yang ditanyai. */
  banding: PerbandinganKatering | null;
  /** Waktu data ini diambil dari server, dalam milidetik. */
  dimuat: number;
};

type Hitungan = Pick<DataRencana, "komparasi" | "komparasiSkema" | "subsidi" | "vendor">;
const HITUNGAN_KOSONG: Hitungan = { komparasi: null, komparasiSkema: null, subsidi: null, vendor: [] };
/** Sudut pandang rencana contoh setiap kali website dimuat. */
const PERAN_AWAL: Calon = "calon_b";

/** Hanya yang diubah pengguna. Sisanya diambil dari server saat menyimpan, supaya perubahan pasangan tidak tertimpa. */
export type Perubahan = UbahanIsian & { masukan?: Masukan[] };

export type DrafPesan = { isi: string; saluran: SaluranPesan; vendor_nama_bebas: string; email_tujuan?: string };

/** Pertanyaan terakhir ke agen. Disimpan di sini supaya jawabannya tetap ada saat pindah halaman. */
export type TanyaJawab = { pertanyaan: string; jawaban: HasilKopilot | null; dihentikan: boolean };

type NilaiRencana = {
  data: DataRencana | null;
  daftarRencana: RingkasanDaftarRencana[];
  /** true bila website memakai rekaman contoh, bukan backend. */
  contoh: boolean;
  peran: Calon;
  /** true bila sedang dalam Mode Nyata 2 perangkat (peran terkunci pada akun perangkat). */
  modeNyata: boolean;
  /** Nama tindakan yang sedang berjalan. */
  sibuk: string | null;
  galat: string | null;
  /** Hasil tindakan terakhir, untuk dibacakan pembaca layar. */
  kabar: string;
  galatMuat: string | null;
  galatAgen: string | null;
  /** true bila sambungan putus saat agen bekerja, jadi agen mungkin tetap selesai di server. */
  agenTerputus: boolean;
  modeCadangan: boolean;
  acaraLive: AcaraStreamAgen[];
  dewanAgen: DewanAgen | null;
  aksiDisarankan: AksiDisarankan[];
  jejakKoreksi: JejakKoreksi[];
  skorTransparansi: SkorTransparansi | null;
  drafBalasanWa: string | null;
  infoPortal: InfoPortalVendor | null;
  /** Email yang baru saja gagal dikirim walau pesannya tercatat terkirim. Setelah dimuat ulang, lihat `emailBelumSampai`. */
  emailGagal: { pesanId: string; alasan: string } | null;
  /** Alasan agen hanya menyiapkan satu pesan, walau diminta menanyai beberapa vendor. */
  catatanVendor: string | null;
  mulai: () => void;
  segarkanDiam: () => Promise<void>;
  /** Muat ulang atas permintaan pengguna. Kegagalannya diberitahukan. */
  segarkan: () => Promise<boolean>;
  tutupGalat: () => void;
  gantiPeran: (peran: Calon) => Promise<boolean>;
  pilihRencana: (rencanaId: string) => Promise<boolean>;
  mulaiRencanaNyata: (isi: BuatRencanaBaru) => Promise<boolean>;
  buatUndanganPasangan: () => Promise<UndanganPasangan | null>;
  buatTautanKeluarga: (nama?: string) => Promise<TautanKeluarga | null>;
  buatKodePortalVendor: () => Promise<InfoPortalVendor | null>;
  ambilKatalogRumah: (filter?: FilterKatalog) => Promise<HasilKatalogRumah | null>;
  ambilOpsiVendor: (filter?: FilterOpsiVendor) => Promise<OpsiVendor | null>;
  ambilRingkasanKeluarga: () => Promise<RingkasanKeluarga | null>;
  /** Tanpa `opsi`, permintaan terakhir diulang. Draf yang belum dikirim ditarik dulu bila `opsi` disebut. */
  jalankanAgen: (opsi?: number | OpsiJalankanAgen) => Promise<boolean>;
  /** Lupakan permintaan agen yang gagal, supaya pilihan vendornya bisa diganti. */
  ubahPilihanVendor: () => void;
  /** Tarik draf yang belum dikirim, lalu buka lagi pilihan vendornya. */
  pilihVendorLain: (pesan: PesanVendor) => Promise<boolean>;
  /** Hitung skenario untuk versi ini dan tarik draf pesan versi lama. Dipakai halaman yang isinya belum ada. */
  hitungUlang: () => Promise<boolean>;
  tanyaJawab: TanyaJawab | null;
  tanyaKopilot: (pertanyaan: string, nada?: NadaNegosiasi) => Promise<void>;
  /** Berhenti menunggu jawaban agen. */
  hentikanKopilot: () => void;
  terapkanAksi: (aksi: AksiDisarankan) => Promise<boolean>;
  simpan: (p: Perubahan) => Promise<boolean>;
  setujui: (objek: Objek, objekId?: Dituju) => Promise<boolean>;
  /** Setujui untuk berdua, khusus demo satu perangkat: mencatat persetujuan calon yang belum setuju. Tidak berlaku di Mode Nyata. */
  lewatiPersetujuan: (objek: Objek, objekId?: Dituju) => Promise<boolean>;
  kirimPesan: (pesanId: string) => Promise<boolean>;
  /** Kirim semua pesan di kelompok yang sudah disetujui berdua. */
  kirimKelompok: (kelompokId: string) => Promise<boolean>;
  /** Keluarkan satu vendor dari kelompok sebelum dikirim. Vendor lain tetap menunggu izin. */
  keluarkanVendor: (pesan: PesanVendor) => Promise<boolean>;
  /** Pakai katering ini di hitungan. Hasilnya jumlah persetujuan akhir yang ikut batal, atau null bila gagal. */
  pilihKatering: (pesanId: string) => Promise<number | null>;
  /** Isi atau tujuan yang berubah menjadi draf baru, jadi persetujuannya diulang. */
  gantiPesan: (isi: DrafPesan) => Promise<boolean>;
  buatDrafNego: (isi?: { penawaran_id?: string; nada?: NadaNegosiasi; catatan_tambahan?: string; saluran?: SaluranPesan; email_tujuan?: string }) => Promise<boolean>;
  kunci: () => Promise<boolean>;
  /** Penawaran tempelan yang dihitung dengan angka rencana saat ini. Tetap ada setelah dimuat ulang, dan kosong lagi begitu rencana berubah versi. */
  bandingan: HasilManual[];
  hapusBandingan: (penawaranId: string) => void;
  bedahManual: (isi: { vendor_nama: string; kategori: Kategori; isi_chat_penawaran: string }) => Promise<HasilManual | null>;
  bukaVersiBaru: () => Promise<boolean>;
  aturUlang: () => Promise<boolean>;
  /** Hapus rencana permanen, lalu muat ulang halaman. */
  hapusRencana: () => Promise<boolean>;
  /** Lupakan sesi di browser ini, lalu kembali ke beranda. */
  keluarPerangkat: () => Promise<boolean>;
};

const Konteks = createContext<NilaiRencana | null>(null);
const pesanGalat = (e: unknown) => (e instanceof GalatApi ? e.message : "Ada kendala di halaman ini. Coba lagi.");

let klienBersama: Promise<Klien> | null = null;
/** Klien dan rencana dibuka sekali per kunjungan, termasuk saat React memasang komponen dua kali. */
export function ambilKlien() {
  klienBersama ??= (ALAMAT_API ? Promise.resolve(buatKlienLangsung(sesiTamu, ambilDenganAwal)) : import("./klien-contoh").then((m) => m.buatKlienContoh())).then(klienTanpaNama);
  return klienBersama;
}

/**
 * Dipanggil begitu kode halaman rencana selesai diunduh, sebelum React siap. Hanya pustaka login yang diunduh:
 * sesi tamu tidak dibuat di sini, karena halamannya belum tentu jadi dibuka.
 */
export function siapkanSesi() {
  if (typeof window !== "undefined" && ALAMAT_API && !tokenTersimpan()) siapkanPustakaLogin();
}

export function simpanRencanaAktifLokal(id: string) {
  try {
    sessionStorage.setItem(KUNCI_RENCANA_AKTIF, id);
  } catch {
    // abaikan bila storage tidak tersedia
  }
}

function lupakanRencanaAktifLokal() {
  simpanSasaran(null);
  simpanTempelan([]);
  try {
    sessionStorage.removeItem(KUNCI_RENCANA_AKTIF);
  } catch {
    // abaikan bila storage tidak tersedia
  }
}

/** Pindah dengan memuat ulang halaman, supaya tidak ada angka lama yang tertinggal di memori. Janjinya sengaja tidak selesai. */
function pindahBersih(alamat: string) {
  lupakanRencanaAktifLokal();
  window.location.assign(alamat);
  return new Promise<never>(() => undefined);
}

function bacaRencanaAktifLokal(): string | null {
  try {
    return sessionStorage.getItem(KUNCI_RENCANA_AKTIF);
  } catch {
    return null;
  }
}

export function PenyediaRencana({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DataRencana | null>(null);
  const [daftarRencana, setDaftarRencana] = useState<RingkasanDaftarRencana[]>([]);
  const [peran, setPeran] = useState<Calon>(PERAN_AWAL);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [galatAgen, setGalatAgen] = useState<string | null>(null);
  const [agenTerputus, setAgenTerputus] = useState(false);
  const [modeCadangan, setModeCadangan] = useState(false);
  const [kabar, setKabar] = useState("");
  const [acaraLive, setAcaraLive] = useState<AcaraStreamAgen[]>([]);
  const [dewanAgen, setDewanAgen] = useState<DewanAgen | null>(null);
  const [saranAksi, setSaranAksi] = useState<{ kunci: string; aksi: AksiDisarankan[] }>({ kunci: "", aksi: [] });
  const [jejakKoreksi, setJejakKoreksi] = useState<JejakKoreksi[]>([]);
  const [skorTransparansi, setSkorTransparansi] = useState<SkorTransparansi | null>(null);
  const [drafBalasanWa, setDrafBalasanWa] = useState<string | null>(null);
  const [tanyaJawab, setTanyaJawab] = useState<TanyaJawab | null>(null);
  const [infoPortal, setInfoPortal] = useState<InfoPortalVendor | null>(null);
  const [emailGagal, setEmailGagal] = useState<NilaiRencana["emailGagal"]>(null);
  const [catatanVendor, setCatatanVendor] = useState<string | null>(null);
  const [tempelan, setTempelan] = useState(bacaTempelan);
  useEffect(() => simpanTempelan(tempelan), [tempelan]);

  const idRencana = useRef<string | null>(null);
  const terkini = useRef<{ data: DataRencana | null; peran: Calon }>({ data: null, peran: PERAN_AWAL });
  const berjalan = useRef<Promise<unknown> | null>(null);
  const nomorMuat = useRef(0);
  const penghenti = useRef<AbortController | null>(null);
  /** Opsi permintaan agen yang terakhir dipakai, supaya "Coba lagi" mengulang permintaan yang sama. */
  const opsiAgenTerakhir = useRef<number | OpsiJalankanAgen | undefined>(undefined);
  /** Pencarian rumah yang sedang berjalan, supaya pemuatan berikutnya tidak mengulanginya. */
  const cariRumah = useRef("");
  /** Versi server yang bentroknya sudah diberitahukan. Menyimpan lagi berarti pengguna tetap memakai angkanya. */
  const bentrokDiberitahu = useRef("");

  const muat = useCallback(async (klien: Klien, untuk: Calon, paksaId?: string): Promise<Rencana> => {
    const nomor = ++nomorMuat.current;

    // Di Mode Nyata, perangkat otomatis terkunci pada peran miliknya sendiri.
    const sudutPandang = (r: Rencana): { peran: Calon; pihakId: string | null } => {
      const milik: Calon = r.mode_demo === false && r.peran_saya ? r.peran_saya : untuk;
      return { peran: milik, pihakId: r.mode_demo === false ? null : pihakDenganPeran(r, milik).id };
    };

    // Isi rencana diminta bersamaan dengan daftarnya. Saat pertama dibuka, rencananya ditebak dari kunjungan terakhir.
    const terbuka = terkini.current.data?.rencana;
    const tujuan = paksaId ?? idRencana.current;
    const pembuka = tujuan
      ? buka(klien, { id: tujuan, pihakId: terbuka?.id === tujuan ? sudutPandang(terbuka).pihakId : null })
      : ALAMAT_API && (await tamuBaru())
        ? PEMBUKA_TAMU_BARU
        : buka(klien, sasaranAwal());
    let galatDaftar: unknown = null;
    const daftar = await pembuka.daftar.catch((e: unknown) => {
      galatDaftar = e;
      return null;
    });
    if (daftar) setDaftarRencana(daftar);

    // Rencana yang dituju baru menjadi rencana aktif setelah isinya berhasil dimuat
    let id = paksaId ?? idRencana.current;
    let dibuat: Sasaran | null = null;
    if (!id) {
      const tersimpan = bacaRencanaAktifLokal();
      if (tersimpan && (!daftar || daftar.some((x) => x.id === tersimpan))) id = tersimpan;
      // tanpa daftar, rencana lain bisa terbuka tanpa disadari
      else if (!daftar) throw galatDaftar;
      else {
        dibuat = await klien.bukaRencana(daftar);
        id = dibuat.id;
      }
    }
    const idTujuan = id;

    /** Hitungan yang hanya berubah bila versi rencana berubah. */
    const ambilHitungan = async (r: Rencana): Promise<Hitungan> => {
      const lengkap = isianLengkap(r);
      const [komparasi, komparasiSkema, subsidi, vendor] = await Promise.all([
        lengkap ? klien.komparasi(idTujuan, r.rencana_kpr?.uang_muka_bp) : null,
        lengkap && ALAMAT_API ? klien.komparasiSkemaRumah(idTujuan).catch(() => null) : null,
        lengkap ? klien.subsidi(r) : null,
        klien.vendor(r.kota_kab),
      ]);
      return { komparasi, komparasiSkema, subsidi, vendor };
    };

    const lama = terkini.current.data?.rencana.id === id ? terkini.current.data : null;
    const tertebak = pembuka.sasaran?.id === id ? pembuka.isi : null;
    const dilihat: Sasaran = (tertebak ? pembuka.sasaran : dibuat) ?? { id, pihakId: null };
    const [pertama, penawaran, riwayat] = await (tertebak ?? ambilIsi(klien, dilihat));
    const { peran: peranEfektif, pihakId } = sudutPandang(pertama);
    const samaVersi = lama !== null && lama.rencana.versi === pertama.versi && lama.komparasi !== null;
    // sudut pandang yang belum pas tidak memuat batas dana milik sendiri, jadi rencananya diambil lagi
    const sudahPas = dilihat.pihakId === pihakId;
    // Saat pertama dibuka, hitungan menyusul. Nama vendor di draf pesan tidak boleh menyusul karena ikut disunting.
    const susulkan = !lama && !pertama.pesan_vendor.some((p) => p.vendor_id && !p.vendor_nama_bebas);
    const adaKelompok = sudahSampai(pertama, "MENUNGGU_KUNCI") && pertama.pesan_vendor.some((p) => p.kelompok_id && p.status === "terkirim");
    const [rencana, awal, banding] = await Promise.all([
      sudahPas ? pertama : klien.rencana(id, pihakId),
      susulkan ? HITUNGAN_KOSONG : samaVersi ? lama : ambilHitungan(pertama),
      adaKelompok ? klien.perbandinganKatering(id) : null,
    ]);
    const { komparasi, komparasiSkema, subsidi, vendor } = susulkan || rencana.versi === pertama.versi ? awal : await ambilHitungan(rencana);

    // skenario bisa baru muncul tanpa versi berubah, yaitu setelah agen selesai menghitung
    const kunciRumah = (r: Rencana) => [r.id, r.versi, ...r.skenario.map((s) => s.id)].join();
    const kunci = kunciRumah(rencana);
    const rumahLama = lama && kunciRumah(lama.rencana) === kunci ? lama : null;
    const rumahTerdekat = rumahLama?.rumahTerdekat ?? null;
    const perluRumah = !rumahTerdekat && isianLengkap(rencana) && rencana.skenario.length > 0;
    // pencarian yang pernah gagal diulang diam-diam, tanpa menampilkan tempat kosongnya lagi
    const rumahMenyusul = perluRumah && (rumahLama?.rumahMenyusul ?? true);
    // pemuatan yang lebih baru sudah berjalan, jadi hasil lama ini tidak boleh menimpanya
    if (nomor !== nomorMuat.current) return rencana;
    const sebelumnya = terkini.current.data;
    idRencana.current = id;
    if (paksaId) simpanRencanaAktifLokal(id);
    // setelah dimuat ulang, rencana contoh selalu dibuka lagi sebagai calon B
    if (!lama) simpanSasaran({ id, pihakId: rencana.mode_demo === false ? null : pihakDenganPeran(rencana, PERAN_AWAL).id });
    const baru: DataRencana = { rencana, penawaran, riwayat, komparasi, komparasiSkema, rumahTerdekat, rumahMenyusul, subsidi, vendor, hitunganMenyusul: susulkan, banding, dimuat: Date.now() };
    terkini.current = { data: baru, peran: peranEfektif };
    setData(baru);
    setPeran(peranEfektif);
    if (susulkan) {
      const susul = (h: Partial<Hitungan>) => {
        const d = terkini.current.data;
        // rencana sudah berubah atau dimuat ulang, jadi hitungannya sudah diurus pemuatan yang lebih baru
        if (!d?.hitunganMenyusul || d.rencana.id !== id || d.rencana.versi !== rencana.versi) return;
        const lengkap: DataRencana = { ...d, ...h, hitunganMenyusul: false };
        terkini.current = { ...terkini.current, data: lengkap };
        setData(lengkap);
      };
      void ambilHitungan(rencana).then(susul, () => susul({}));
    }
    if (perluRumah && cariRumah.current !== kunci) {
      cariRumah.current = kunci;
      void klien
        .rumahTerdekat(id)
        .catch(() => null)
        .then((hasil) => {
          if (cariRumah.current === kunci) cariRumah.current = "";
          const d = terkini.current.data;
          // rencana sudah berubah selama rumahnya dicari, jadi hasil ini milik angka lama
          if (!d || kunciRumah(d.rencana) !== kunci) return;
          const lengkap: DataRencana = { ...d, rumahTerdekat: hasil, rumahMenyusul: false };
          terkini.current = { ...terkini.current, data: lengkap };
          setData(lengkap);
        });
    }
    // status sudah maju, misalnya agen selesai di server walau sambungannya putus
    if (lama && lama.rencana.status !== rencana.status) setGalatAgen(null);
    if (!sebelumnya && sesiBaruSajaBerganti()) {
      setTempelan([]);
      setGalat("Sesi lama di perangkat ini sudah berakhir, jadi rencana sebelumnya tidak bisa dibuka lagi di sini. Yang tampil sekarang rencana contoh yang baru.");
    }
    return rencana;
  }, []);

  /** Jalankan satu tindakan pada satu waktu, lalu muat ulang rencana dari server. */
  const kerjakan = useCallback(
    async (nama: string, kerja: (klien: Klien, d: DataRencana) => Promise<unknown>, saatGagal: (pesan: string, e: unknown) => void = setGalat) => {
      if (berjalan.current) return false;
      const tugas = (async () => {
        const klien = await ambilKlien();
        const d = terkini.current.data;
        if (!d) return false;
        try {
          await kerja(klien, d);
          await muat(klien, terkini.current.peran);
          return true;
        } catch (e) {
          saatGagal(pesanGalat(e), e);
          // status di server bisa sudah berubah walau tindakan gagal
          await muat(klien, terkini.current.peran).catch(() => undefined);
          return false;
        }
      })();
      berjalan.current = tugas;
      setSibuk(nama);
      setGalat(null);
      setKabar("");
      try {
        return await tugas;
      } finally {
        berjalan.current = null;
        setSibuk(null);
      }
    },
    [muat],
  );

  const mulai = useCallback(() => {
    if (terkini.current.data || berjalan.current) return;
    const tugas = ambilKlien().then((k) => muat(k, terkini.current.peran));
    berjalan.current = tugas;
    setGalatMuat(null);
    tugas.catch((e) => setGalatMuat(pesanGalat(e))).finally(() => {
      berjalan.current = null;
    });
  }, [muat]);

  /** Muat ulang diam-diam untuk sinkronisasi 2 perangkat atau menunggu balasan live Portal Vendor. */
  const segarkanDiam = useCallback(async () => {
    if (berjalan.current || !idRencana.current) return;
    try {
      const klien = await ambilKlien();
      await muat(klien, terkini.current.peran);
    } catch (e) {
      // gangguan sementara diabaikan, tetapi sesi yang berakhir tidak akan pulih sendiri
      if (e instanceof GalatApi && e.kode === "SESI_BERAKHIR") setGalat(e.message);
    }
  }, [muat]);

  /** Saran memuat angka dari versi saat saran itu dibuat, jadi hanya berlaku untuk versi itu. */
  const simpanSaran = useCallback((aksi: AksiDisarankan[], versi?: number) => {
    const r = terkini.current.data?.rencana;
    if (r) setSaranAksi({ kunci: `${r.id}-${versi ?? r.versi}`, aksi });
  }, []);

  const terapkanHasilAgen = useCallback((h: HasilAgen) => {
    setModeCadangan(Boolean(h.mode_cadangan));
    if (h.dewan_agen) setDewanAgen(h.dewan_agen);
    if (h.aksi_disarankan) simpanSaran(h.aksi_disarankan, h.versi);
    setCatatanVendor(h.data?.catatan ?? null);
    if (h.data?.jejak_koreksi) setJejakKoreksi(h.data.jejak_koreksi);
    const audit = h.data?.audit_vendor;
    if (audit) {
      const skor = audit.skor_transparansi ?? null;
      // backend menandai perintah tersembunyi terpisah dari tingkat risikonya
      setSkorTransparansi(skor && audit.terdeteksi_injeksi ? { ...skor, tingkat_risiko: "bahaya_injeksi" } : skor);
      setDrafBalasanWa(audit.draf_balasan_wa ?? null);
    }
  }, [simpanSaran]);

  const kosongkanHasilAgen = useCallback(() => {
    setDewanAgen(null);
    setSaranAksi({ kunci: "", aksi: [] });
    setJejakKoreksi([]);
    setSkorTransparansi(null);
    setDrafBalasanWa(null);
    setTanyaJawab(null);
    setInfoPortal(null);
    setCatatanVendor(null);
    setAcaraLive([]);
  }, []);

  const ambilOpsiVendor = useCallback(async (filter?: FilterOpsiVendor): Promise<OpsiVendor | null> => {
    const d = terkini.current.data;
    if (!d) return null;
    try {
      const klien = await ambilKlien();
      return await klien.opsiVendor(d.rencana.id, filter);
    } catch {
      return null;
    }
  }, []);

  const modeNyata = data?.rencana.mode_demo === false;
  const kunciHitungan = data ? kunciTempelan(data.rencana.id, data.rencana.versi) : "";
  const bandingan = useMemo(() => tempelan.filter((x) => x.kunci === kunciHitungan).map((x) => x.hasil), [tempelan, kunciHitungan]);

  const aksiDisarankan = useMemo(() => (saranAksi.kunci === kunciHitungan ? saranAksi.aksi : []), [saranAksi, kunciHitungan]);

  const nilai = useMemo<NilaiRencana>(() => {
    const kirim = async (klien: Klien, pesanId: string) => {
      const h = await klien.kirimPesan(pesanId);
      setEmailGagal(h?.email && !h.email.terkirim ? { pesanId, alasan: h.email.alasan ?? "" } : null);
      return h;
    };
    const suara = (klien: Klien, r: Rencana, objek: Objek, dituju: Dituju, keputusan: Keputusan, oleh: Calon = terkini.current.peran) => {
      const sasaran = dituju !== null && typeof dituju === "object" ? { kelompok_id: dituju.kelompokId } : { objek_id: dituju };
      return klien.setujui(r.id, { pihak_id: pihakDenganPeran(r, oleh).id, versi: r.versi, objek, ...sasaran, keputusan });
    };
    /** Langkah yang menyusul begitu kedua calon setuju. */
    const sesudahSetuju = async (klien: Klien, id: string, objek: Objek, objekId: Dituju) => {
      const r = await klien.rencana(id, null);
      setKabar(kabarSetuju(r, terkini.current.peran, objek, objekId));
      if (!setujuBerdua(r, objek, objekId)) return;
      // Hanya satu vendor simulasi di mode contoh yang langsung terkirim. Selain itu, pengguna menekan tombol kirim sendiri.
      if (objek === "pesan_vendor" && typeof objekId === "string" && r.status === "MENUNGGU_IZIN_KIRIM") {
        const pesan = r.pesan_vendor.find((x) => x.id === objekId);
        if (r.mode_demo !== false && (pesan?.saluran ?? "simulasi") === "simulasi") {
          setSibuk("kirim");
          await kirim(klien, objekId);
        }
      }
      if (objek === "rencana_akhir" && r.status === "MENUNGGU_KUNCI") await klien.kunci(r.id, r.versi);
    };

    return {
      data,
      daftarRencana,
      contoh: !ALAMAT_API,
      peran,
      modeNyata,
      sibuk,
      galat,
      kabar,
      galatMuat,
      galatAgen,
      agenTerputus,
      modeCadangan,
      acaraLive,
      dewanAgen,
      aksiDisarankan,
      jejakKoreksi,
      skorTransparansi,
      drafBalasanWa,
      infoPortal,
      emailGagal,
      catatanVendor,
      mulai,
      segarkanDiam,
      segarkan: () => kerjakan("segarkan", async () => undefined),
      tutupGalat: () => setGalat(null),
      gantiPeran: (untuk) =>
        kerjakan("peran", async (klien, d) => {
          if (d.rencana.mode_demo === false) return;
          await muat(klien, untuk);
        }),
      pilihRencana: (rencanaId) =>
        kerjakan("pilih", async (klien) => {
          await muat(klien, "calon_a", rencanaId);
          kosongkanHasilAgen();
        }),
      mulaiRencanaNyata: (isi) =>
        kerjakan("buat_nyata", async (klien) => {
          const baru = await klien.buatRencanaBaru({ ...isi, contoh: false });
          kosongkanHasilAgen();
          // rencananya sudah ada di server, jadi tetap dituju walau pemuatan pertamanya gagal
          idRencana.current = baru.id;
          simpanRencanaAktifLokal(baru.id);
          await muat(klien, "calon_a", baru.id);
        }),
      buatUndanganPasangan: async () => {
        let hasil: UndanganPasangan | null = null;
        await kerjakan("undangan", async (klien, d) => {
          hasil = await klien.undanganPasangan(d.rencana.id);
        });
        return hasil;
      },
      buatTautanKeluarga: async (nama = "Keluarga") => {
        let hasil: TautanKeluarga | null = null;
        await kerjakan("tautan_keluarga", async (klien, d) => {
          hasil = await klien.tautanKeluarga(d.rencana.id, nama);
        });
        return hasil;
      },
      buatKodePortalVendor: async () => {
        let hasil: InfoPortalVendor | null = null;
        await kerjakan("portal_vendor", async (klien, d) => {
          hasil = await klien.buatKodePortalVendor(d.rencana.id);
          setInfoPortal(hasil);
        });
        return hasil;
      },
      ambilKatalogRumah: async (filter) => {
        try {
          const klien = await ambilKlien();
          return await klien.katalogRumah(filter);
        } catch {
          // daftar yang tampil tetap rekaman terakhir, lengkap dengan tanggalnya
          return null;
        }
      },
      ambilOpsiVendor,
      ambilRingkasanKeluarga: async () => {
        const d = terkini.current.data;
        if (!d) return null;
        try {
          const klien = await ambilKlien();
          return await klien.ringkasanKeluarga(d.rencana.id);
        } catch (e) {
          setGalat(pesanGalat(e));
          return null;
        }
      },
      ubahPilihanVendor: () => {
        opsiAgenTerakhir.current = undefined;
        setGalatAgen(null);
        setAgenTerputus(false);
      },
      pilihVendorLain: (pesan) =>
        kerjakan("vendor_lain", async (klien, d) => {
          await suara(klien, d.rencana, "pesan_vendor", ditujuPesan(pesan), "ubah");
          opsiAgenTerakhir.current = undefined;
          setCatatanVendor(null);
          setGalatAgen(null);
          setKabar("Pesan ditarik. Pilih vendor yang mau ditanyai.");
        }),
      hitungUlang: () =>
        kerjakan("hitung", async (klien, d) => {
          await selaraskanVersi(klien, d.rencana.id, terkini.current.peran);
          setKabar("Rencana sudah memakai angka terbaru.");
        }),
      jalankanAgen: (opsi) => {
        if (opsi !== undefined) opsiAgenTerakhir.current = opsi;
        setCatatanVendor(null);
        setGalatAgen(null);
        setAgenTerputus(false);
        setAcaraLive([]);
        return kerjakan(
          "agen",
          async (klien, d) => {
            const lamaDraf = d.rencana.status === "MENUNGGU_IZIN_KIRIM" ? pesanAktif(d.rencana) : undefined;
            if (opsi !== undefined && lamaDraf) await suara(klien, d.rencana, "pesan_vendor", ditujuPesan(lamaDraf), "ubah");
            const menyusun = d.rencana.status === "MENYUSUN_PESAN" || lamaDraf !== undefined;
            const h = await klien.jalankanAgenStream(
              d.rencana.id,
              (acara) => {
                setAcaraLive((lalu) => [...lalu.slice(-40), acara]);
              },
              menyusun ? opsiAgenTerakhir.current : undefined,
            );
            opsiAgenTerakhir.current = undefined;
            terapkanHasilAgen(h);
            // Skenario pertama dihitung ulang dari isian pasangan, supaya angka yang keliru ditulis AI tidak pernah tampil.
            if (ALAMAT_API && d.rencana.status === "DRAF") await klien.hitungSkenario(d.rencana.id).catch(() => undefined);
          },
          (pesan, e) => {
            const terputus = e instanceof GalatApi && e.kode === KODE_TERPUTUS;
            // pilihan yang ditolak server tidak boleh ikut terkirim lagi di permintaan berikutnya
            if (!terputus) opsiAgenTerakhir.current = undefined;
            setGalatAgen(pesan);
            setAgenTerputus(terputus);
          },
        );
      },
      tanyaJawab,
      hentikanKopilot: () => penghenti.current?.abort(),
      tanyaKopilot: async (pertanyaan, nada = "sopan_tegas") => {
        const d = terkini.current.data;
        if (!d) return;
        const batal = new AbortController();
        penghenti.current = batal;
        setTanyaJawab({ pertanyaan, jawaban: null, dihentikan: false });
        setAcaraLive([]);
        setSibuk("kopilot");
        setGalat(null);
        setKabar("");
        try {
          const klien = await ambilKlien();
          const pihakSaya = pihakDenganPeran(d.rencana, terkini.current.peran).id;
          const hasil = await klien.tanyaKopilotStream(
            d.rencana.id,
            pertanyaan,
            { sebagai_pihak_id: pihakSaya, nada_negosiasi: nada },
            (a) => setAcaraLive((lalu) => [...lalu.slice(-40), a]),
            batal.signal,
          );
          setTanyaJawab({ pertanyaan, jawaban: hasil, dihentikan: false });
          if (hasil.aksi_disarankan.length) simpanSaran(hasil.aksi_disarankan, hasil.versi);
          setKabar("Jawaban agen sudah tampil.");
          await muat(klien, terkini.current.peran);
        } catch (e) {
          if (batal.signal.aborted) {
            setTanyaJawab({ pertanyaan, jawaban: null, dihentikan: true });
            setKabar("Pencarian jawaban dihentikan.");
          } else if (e instanceof GalatApi && e.kode === KODE_TERPUTUS) {
            setGalat(`${e.message} Pertanyaanmu masih ada di kolom. Periksa internet, lalu tekan Tanyakan lagi.`);
          } else setGalat(pesanGalat(e));
        } finally {
          penghenti.current = null;
          setSibuk(null);
        }
      },
      terapkanAksi: (aksi) =>
        kerjakan("aksi", async (klien, d) => {
          const { id } = d.rencana;
          const bagian = sasaranSaran(aksi, id);
          const tawar = saranTawar(aksi, id);
          if (!bagian && !tawar) throw new GalatApi("SARAN_TIDAK_DIKENAL", "Saran ini tidak bisa diterapkan. Ubah angkanya sendiri di Profil.");
          // saran mengirim satu bagian utuh, jadi tidak boleh menimpa angka yang baru diubah pasangan
          const { versi } = await klien.rencana(id, null);
          if (versi !== d.rencana.versi) throw new GalatApi("VERSI_BERUBAH", "Rencana baru saja berubah, jadi saran ini tidak dipakai. Lihat angka terbaru, lalu minta saran lagi.", 409);
          if (tawar) {
            await klien.jalankanMutasiMentah("POST", `/api/rencana/${id}/pesan/nego`, aksi.payload);
            // draf yang sama tidak perlu dibuat dua kali
            setSaranAksi((s) => ({ ...s, aksi: s.aksi.filter((x) => x.id !== aksi.id) }));
            setKabar("Draf tawaran sudah siap di halaman Pesan.");
            return;
          }
          await klien.jalankanMutasiMentah("PUT", `/api/rencana/${id}/${bagian}`, aksi.payload);
          await selaraskanVersi(klien, id, terkini.current.peran);
          setKabar("Saran sudah diterapkan. Angka rencana diperbarui.");
        }),
      simpan: (p) =>
        kerjakan("simpan", async (klien, { rencana: { id } }) => {
          const terbaru = await klien.rencana(id, null);
          const server = isianDari(terbaru);
          const bentrok = kolomBentrok(p, server);
          const kunciBentrok = `${id}-${terbaru.versi}-${bentrok.join()}`;
          if (bentrok.length && bentrokDiberitahu.current !== kunciBentrok) {
            bentrokDiberitahu.current = kunciBentrok;
            throw new GalatApi("VERSI_BERUBAH", `Sementara kamu mengisi, bagian ini juga diubah dari perangkat lain: ${bentrok.join(", ")}. Isianmu belum disimpan. Tekan sekali lagi bila tetap ingin memakai isianmu.`, 409);
          }
          let gagal: unknown = null;
          try {
            if (p.pesta) {
              const isiPesta = { ...server.pesta, ...p.pesta };
              if (terbaru.biaya_gedung === undefined && p.pesta.biaya_gedung === undefined) delete isiPesta.biaya_gedung;
              await klien.simpanPesta(id, isiPesta);
            }
            if (p.profil) await klien.simpanProfil(id, { ...server.profil, ...p.profil });
            if (p.kpr) await klien.simpanKpr(id, { ...server.kpr, ...p.kpr });
            for (const m of p.masukan ?? []) await klien.simpanMasukan(id, m);
          } catch (e) {
            // bagian sebelumnya bisa sudah tersimpan dan menaikkan versi, jadi hitungannya tetap diperbarui
            gagal = e;
          }
          setGalatAgen(null);
          opsiAgenTerakhir.current = undefined;
          // versi naik: langkah yang sudah lewat diulang memakai angka baru
          await selaraskanVersi(klien, id, terkini.current.peran);
          if (gagal) throw gagal;
        }),
      setujui: (objek, objekId = null) =>
        kerjakan("setujui", async (klien, d) => {
          await suara(klien, d.rencana, objek, objekId, "setuju");
          await sesudahSetuju(klien, d.rencana.id, objek, objekId);
        }),
      lewatiPersetujuan: (objek, objekId = null) =>
        kerjakan("lewati", async (klien, { rencana: r }) => {
          if (r.mode_demo === false) throw new GalatApi("TIDAK_BERWENANG", "Di Mode Nyata, pasangan menyetujui dari perangkatnya sendiri.", 403);
          for (const p of ["calon_a", "calon_b"] as const) if (!sudahSetuju(r, p, objek, objekId)) await suara(klien, r, objek, objekId, "setuju", p);
          await sesudahSetuju(klien, r.id, objek, objekId);
        }),
      kirimPesan: (pesanId) =>
        kerjakan("kirim", async (klien, { rencana: r }) => {
          const h = await kirim(klien, pesanId);
          const lewatPortal = r.pesan_vendor.find((x) => x.id === pesanId)?.saluran === "portal_vendor";
          if (!lewatPortal || (infoPortal && !h?.perlu_kode_portal_baru)) return;
          // pesannya sudah terkirim. Bila kodenya gagal dibuat, tombol "Ganti kode portal" masih ada
          setInfoPortal(await klien.buatKodePortalVendor(r.id).catch(() => null));
        }),
      kirimKelompok: (kelompokId) => kerjakan("kirim", (klien, d) => klien.kirimKelompok(d.rencana.id, kelompokId)),
      keluarkanVendor: (pesan) =>
        kerjakan("keluarkan", async (klien, d) => {
          await suara(klien, d.rencana, "pesan_vendor", pesan.id, "tolak");
          setKabar(`${pesan.vendor_nama_bebas ?? "Vendor"} dikeluarkan. Pesannya tidak dikirim.`);
        }),
      pilihKatering: async (pesanId) => {
        let batal: number | null = null;
        const beres = await kerjakan("katering", async (klien, d) => {
          batal = (await klien.pilihKatering(d.rencana.id, pesanId, d.rencana.versi)).persetujuan_dibatalkan;
          // skor, saran, dan jejak dari agen masih membahas katering yang lama
          setDewanAgen(null);
          setSaranAksi({ kunci: "", aksi: [] });
          setJejakKoreksi([]);
          setSkorTransparansi(null);
          setDrafBalasanWa(null);
        });
        return beres ? batal : null;
      },
      gantiPesan: (draf) =>
        kerjakan("pesan", async (klien, { rencana: r, vendor }) => {
          const p = pesanAktif(r);
          await klien.buatPesan(r.id, {
            vendor_id: vendorIdDraf(p, draf, vendor),
            ...draf,
            jumlah_tamu: p?.jumlah_tamu ?? r.target_tamu,
          });
        }),
      buatDrafNego: (isi = {}) =>
        kerjakan("nego", async (klien, d) => {
          await klien.buatDrafNego(d.rencana.id, isi);
        }),
      kunci: () =>
        kerjakan("kunci", async (klien, { rencana: r }) => {
          await klien.kunci(r.id, r.versi);
          setKabar("Rencana sudah terkunci.");
        }),
      bedahManual: async (isi) => {
        let hasil: HasilManual | null = null;
        await kerjakan("manual", async (klien, d) => {
          const h = await klien.penawaranManual(d.rencana.id, { ...isi, isi_chat_penawaran: rapikanChatVendor(isi.isi_chat_penawaran) });
          hasil = h;
          setTempelan((lalu) => tambahTempelan(lalu, { kunci: kunciTempelan(d.rencana.id, d.rencana.versi), hasil: h }));
        });
        return hasil;
      },
      bandingan,
      hapusBandingan: (penawaranId) => setTempelan((lalu) => lalu.filter((x) => x.hasil.penawaran.id !== penawaranId)),
      bukaVersiBaru: () => kerjakan("versi", (klien, d) => klien.bukaVersiBaru(d.rencana.id)),
      aturUlang: () => {
        setGalatAgen(null);
        setModeCadangan(false);
        kosongkanHasilAgen();
        return kerjakan("ulang", async (klien, d) => {
          await klien.aturUlang(d.rencana.id);
          setTempelan([]);
          // pihak dibuat ulang di server, jadi pengenal lama tidak berlaku
          idRencana.current = null;
          terkini.current = { ...terkini.current, data: null };
        });
      },
      hapusRencana: () =>
        kerjakan("hapus", async (klien, d) => {
          await klien.hapusRencana(d.rencana.id);
          await pindahBersih("/profil");
        }),
      keluarPerangkat: () =>
        kerjakan("keluar", async () => {
          await keluarSesi();
          await pindahBersih("/");
        }),
    };
  }, [
    data,
    daftarRencana,
    peran,
    modeNyata,
    sibuk,
    galat,
    kabar,
    galatMuat,
    galatAgen,
    agenTerputus,
    modeCadangan,
    acaraLive,
    dewanAgen,
    aksiDisarankan,
    jejakKoreksi,
    skorTransparansi,
    drafBalasanWa,
    tanyaJawab,
    infoPortal,
    emailGagal,
    catatanVendor,
    bandingan,
    mulai,
    segarkanDiam,
    kerjakan,
    muat,
    terapkanHasilAgen,
    simpanSaran,
    kosongkanHasilAgen,
    ambilOpsiVendor,
  ]);

  return <Konteks.Provider value={nilai}>{children}</Konteks.Provider>;
}

export function useRencana() {
  const n = useContext(Konteks);
  if (!n) throw new Error("useRencana harus dipakai di dalam PenyediaRencana");
  return n;
}

/** Untuk isi halaman di dalam PerluRencana, yang datanya pasti sudah ada. */
export function useDataRencana() {
  const n = useRencana();
  if (!n.data) throw new Error("useDataRencana harus dipakai di dalam PerluRencana");
  return { ...n, data: n.data };
}

/** Di mode nyata, perangkat kedua hanya mengambil alih bila perangkat pertama tidak menjalankan agen. */
const TUNDA_PERANGKAT_KEDUA_MS = 30_000;

/** Jalankan agen sekali saat halaman dibuka dan rencana memang menunggu giliran agen. */
export function useAgenOtomatis(giliran: boolean) {
  const { jalankanAgen, galatAgen, agenTerputus, sibuk, modeNyata, peran } = useRencana();
  const jalan = useEffectEvent(() => void jalankanAgen());
  const siap = giliran && !galatAgen && !sibuk;
  const tunda = modeNyata && peran === "calon_b";
  // sambungan putus: agen mungkin tetap selesai di server, jadi statusnya dipantau, bukan dijalankan ulang
  usePantau(giliran && galatAgen !== null && agenTerputus);
  useEffect(() => {
    if (!siap) return;
    if (!tunda) return jalan();
    const id = setTimeout(() => jalan(), TUNDA_PERANGKAT_KEDUA_MS);
    return () => clearTimeout(id);
  }, [siap, tunda]);
}

/** Muat ulang diam-diam selama masih ada yang ditunggu, misalnya balasan vendor atau pasangan di perangkat lain. */
export function usePantau(menunggu: boolean) {
  const { segarkanDiam } = useRencana();
  useEffect(() => {
    if (!menunggu) return;
    const id = setInterval(() => void segarkanDiam(), 4000);
    return () => clearInterval(id);
  }, [menunggu, segarkanDiam]);
}
