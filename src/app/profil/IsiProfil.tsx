"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { barisMasukan, isianDari, periksaIsian, ubahan } from "@/data/isian-profil";
import { WILAYAH, gantiCaraBeli, kprDariKatalog, tenorMaks } from "@/data/katalog";
import { useDataRencana, type Perubahan } from "@/data/rencana";
import type { JenisHunian, KondisiRumah, ProfilDana } from "@/data/tipe";
import { LABEL_KONDISI_RUMAH, LABEL_SKEMA_HUNIAN, isianLengkap, sudahSampai } from "@/data/turunan";
import { AktivitasAgen } from "@/komponen/kerangka/AktivitasAgen";
import { IsiHalaman, KepalaHalaman } from "@/komponen/kerangka/KepalaHalaman";
import { PerluRencana } from "@/komponen/kerangka/PerluRencana";
import { CatatanAi } from "@/komponen/ui/CatatanAi";
import { IsianAngka, IsianPilihan, IsianTeks, KesalahanKolom, idKolom } from "@/komponen/ui/Isian";
import { Kartu } from "@/komponen/ui/Kartu";
import { Muncul } from "@/komponen/ui/Muncul";
import { Tombol } from "@/komponen/ui/Tombol";
import { rupiahSingkat } from "@/lib/format";
import { DataKalian } from "./DataKalian";
import { KatalogRumahPanel } from "./KatalogRumahPanel";
import { MasukanPihak, PANEL_MASUKAN, type DrafMasukan } from "./MasukanPihak";
import { ModeNyataKartu } from "./ModeNyataKartu";
import { PerkiraanGedungPanel } from "./PerkiraanGedungPanel";

/** Isian di bawah "Atur lebih rinci". Sudah punya nilai awal, jadi tidak wajib dibuka. */
const KOLOM_RINCI = ["tipe_rumah", "tenor_tahun", "tenor_bulan"];

/** Kolom pesta yang langsung dipakai daftar harga gedung. Ubahan lain baru ikut dinilai setelah disimpan. */
const KOLOM_PRATINJAU = ["kota_kab", "target_tamu", "biaya_gedung"];

const JUDUL = "Kondisi kalian";
const MAKS_RUPIAH = 100_000_000_000;
const PILIHAN_WILAYAH = WILAYAH.map((w) => ({ nilai: w, label: w }));

const SKEMA_HUNIAN: { nilai: JenisHunian; label: string }[] = [
  { nilai: "biasa", label: LABEL_SKEMA_HUNIAN.biasa },
  { nilai: "subsidi", label: LABEL_SKEMA_HUNIAN.subsidi },
  { nilai: "cash_bertahap", label: LABEL_SKEMA_HUNIAN.cash_bertahap },
  { nilai: "cash_keras", label: LABEL_SKEMA_HUNIAN.cash_keras },
];

const KONDISI_RUMAH: { nilai: KondisiRumah; label: string }[] = [
  { nilai: "baru_developer", label: LABEL_KONDISI_RUMAH.baru_developer },
  { nilai: "rumah_jadi", label: LABEL_KONDISI_RUMAH.rumah_jadi },
  { nilai: "rumah_second", label: LABEL_KONDISI_RUMAH.rumah_second },
  { nilai: "indent", label: LABEL_KONDISI_RUMAH.indent },
];

type Ubah<T> = { ubah: Partial<T>; dasar: Partial<T> };

/**
 * Isian di atas angka dari server. Yang disimpan hanya bagian yang diubah, jadi ketikan
 * tetap ada walau penyimpanan gagal di tengah jalan atau pasangan mengubah angka lain.
 * `dasar` mencatat angka yang dilihat pengguna saat mulai mengubah, untuk mengenali bentrok.
 */
function useIsian<T extends object>(awal: T) {
  const kosong: Ubah<T> = { ubah: {}, dasar: {} };
  const [isi, setIsi] = useState<Ubah<T>>(kosong);
  const gabung = (u: Partial<T>): T => ({ ...awal, ...u });
  const nilai = gabung(isi.ubah);
  return {
    nilai,
    ubah: ubahan(awal, nilai),
    dasar: isi.dasar,
    ganti: (f: (s: T) => T) =>
      setIsi((s) => {
        const ubah = ubahan(awal, f(gabung(s.ubah)));
        const dasar = Object.fromEntries((Object.keys(ubah) as (keyof T)[]).map((k) => [k, k in s.dasar ? s.dasar[k] : awal[k]])) as Partial<T>;
        return { ubah, dasar };
      }),
    bersihkan: () => setIsi(kosong),
  };
}

export function IsiProfil() {
  return (
    <PerluRencana judul={JUDUL} kembali="/" tema="profil">
      <Muatan />
    </PerluRencana>
  );
}

function Muatan() {
  const { data } = useDataRencana();
  return <Formulir key={data.rencana.id} />;
}

function Formulir() {
  const { data, contoh, modeNyata, sibuk, simpan, bukaVersiBaru, aturUlang } = useDataRencana();
  const router = useRouter();
  const r = data.rencana;
  const server = isianDari(r);
  const isianPesta = useIsian(server.pesta);
  const isianProfil = useIsian(server.profil);
  const isianKpr = useIsian(server.kpr);
  const { nilai: pesta, ganti: setPesta } = isianPesta;
  const { nilai: profil, ganti: setProfil } = isianProfil;
  const { nilai: kpr, ganti: setKpr } = isianKpr;
  /** Satu draf per pihak, supaya ketikan peran sebelumnya ikut tersimpan setelah ganti peran. */
  const [draf, setDraf] = useState<Record<string, DrafMasukan>>({});
  const [dicoba, setDicoba] = useState(false);
  const [rinci, setRinci] = useState(false);

  const terkunci = r.status === "TERKUNCI";
  const mati = terkunci || contoh || sibuk !== null;
  const lengkap = isianLengkap(r);

  function perubahan(): Perubahan {
    const ada = (o: object) => Object.keys(o).length > 0;
    const p: Perubahan = { dasar: { pesta: isianPesta.dasar, profil: isianProfil.dasar, kpr: isianKpr.dasar } };
    if (ada(isianPesta.ubah)) p.pesta = isianPesta.ubah;
    if (ada(isianProfil.ubah) || !r.profil_dana) p.profil = isianProfil.ubah;
    if (ada(isianKpr.ubah)) p.kpr = isianKpr.ubah;
    const masukan = Object.values(draf)
      .filter((d) => r.pihak.some((x) => x.id === d.pihakId))
      .map((d) => ({ pihak_id: d.pihakId, wajib: barisMasukan(d.wajib), bisa_ditawar: barisMasukan(d.bisaDitawar), batas_rahasia: d.batas }));
    if (masukan.length) p.masukan = masukan;
    return p;
  }
  const p = perubahan();
  const berubah = Boolean(p.pesta || p.profil || p.kpr || p.masukan);
  const danaBelumDisimpan = Object.keys({ ...isianPesta.ubah, ...isianProfil.ubah, ...isianKpr.ubah }).some((k) => !KOLOM_PRATINJAU.includes(k));
  const kurang = dicoba && berubah && !mati ? periksaIsian({ pesta, profil, kpr, masukan: p.masukan }) : [];

  function bersihkan() {
    isianPesta.bersihkan();
    isianProfil.bersihkan();
    isianKpr.bersihkan();
    setDraf({});
    setDicoba(false);
  }

  async function lanjut(dariAtas = false) {
    setDicoba(true);
    const salah = berubah ? periksaIsian({ pesta, profil, kpr, masukan: p.masukan }) : [];
    if (salah.length) {
      if (salah.some((k) => KOLOM_RINCI.includes(k.kolom))) setRinci(true);
      // daftar kesalahannya ada di akhir formulir, jadi tidak terlihat dari tombol di atas
      if (dariAtas) keKolom(salah[0].kolom);
      return;
    }
    // hitungan versi ini bisa belum ada bila penyimpanan sebelumnya terputus
    const belumDihitung = !contoh && r.status !== "DRAF" && !terkunci && !r.skenario.length;
    if ((berubah || belumDihitung) && !(await simpan(p))) return;
    bersihkan();
    router.push(berubah && sudahSampai(r, "MEMERIKSA_BIAYA") ? "/penawaran" : "/skenario");
  }

  function keKolom(kolom: string) {
    if (KOLOM_RINCI.includes(kolom)) setRinci(true);
    requestAnimationFrame(() => {
      // masukan milik peran lain tidak sedang tampil, jadi yang dituju pemilih pengisinya
      const el = document.getElementById(idKolom(kolom)) ?? document.getElementById(PANEL_MASUKAN);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    });
  }

  const ringkasRinci = [
    `Tipe ${kpr.tipe_rumah ?? "45/72"}`,
    `biaya awal ${rupiahSingkat(kpr.biaya_awal)}`,
    kpr.biaya_renovasi ? `renovasi ${rupiahSingkat(kpr.biaya_renovasi)}` : "",
    kpr.jenis === "cash_bertahap" ? `cicilan developer ${kpr.tenor_bulan ?? 36} bulan` : kpr.jenis === "cash_keras" ? "" : `tenor ${kpr.tenor_tahun} tahun`,
  ]
    .filter(Boolean)
    .join(", ");
  const rupiah = { satuan: "rupiah" as const, maks: MAKS_RUPIAH, disabled: mati };
  const dana = (k: keyof ProfilDana) => ({ ...rupiah, kolom: k, nilai: profil[k], onUbah: (n: number) => setProfil((s) => ({ ...s, [k]: n })) });
  return (
    <KesalahanKolom value={Object.fromEntries(kurang.map((k) => [k.kolom, k.pesan]))}>
      <KepalaHalaman judul={JUDUL} kembali="/" tema="profil" pil={<AktivitasAgen />} />
      <IsiHalaman>
        {terkunci || contoh ? (
          <div className="flex flex-col gap-3 rounded-kartu bg-merek-pucat p-4 md:flex-row md:items-center md:px-5">
            <p className="flex-1">{contoh ? "Ini rekaman contoh, jadi angkanya tidak bisa diubah." : "Rencana sudah terkunci. Buat versi baru untuk mengubah angka."}</p>
            {contoh ? (
              <Tombol onClick={() => void lanjut()}>Pakai angka ini</Tombol>
            ) : (
              <Tombol jenis="garis" disabled={sibuk !== null} onClick={() => void bukaVersiBaru()}>
                Buat versi baru
              </Tombol>
            )}
          </div>
        ) : null}

        {lengkap ? null : (
          <p className="rounded-kartu bg-merek-pucat p-4 md:px-5">
            <span className="font-semibold">Isi dana dan rencana rumah kalian dulu.</span> Jumlah tamu dan biaya pesta di bawah masih perkiraan awal, jadi sesuaikan dengan rencana kalian.
          </p>
        )}

        <ModeNyataKartu
          pintas={
            terkunci || modeNyata
              ? undefined
              : {
                  angka: [
                    { label: "Tabungan", nilai: rupiahSingkat(profil.tabungan) },
                    { label: "Pesta", nilai: `${pesta.target_tamu} tamu` },
                    { label: "Harga rumah", nilai: rupiahSingkat(kpr.harga_rumah) },
                  ],
                  onLanjut: () => void lanjut(true),
                }
          }
        />

        <div className="flex flex-col gap-4 lg:flex-row lg:gap-7">
          <div className="flex flex-col gap-4 lg:w-[60%] lg:shrink-0 md:gap-7">
            <Kartu judul="Dana">
              <CatatanAi awal="Angka dan masukan kalian di halaman ini" />
              <div className="kisi-isian gap-x-3 gap-y-4 md:gap-x-5">
                <IsianAngka label="Tabungan" {...dana("tabungan")} />
                <IsianAngka label="Dana darurat" {...dana("dana_darurat")} />
                <IsianAngka label="Setoran per bulan" {...dana("setoran_bulanan")} />
                <IsianAngka label="Gaji gabungan" {...dana("gaji_gabungan")} />
                <IsianAngka label="Cicilan lain" {...dana("cicilan_lain")} />
                <IsianAngka label="Batas menunggu dana rumah" satuan="bulan" maks={240} disabled={mati} nilai={pesta.batas_tunggu_bulan} onUbah={(n) => setPesta((s) => ({ ...s, batas_tunggu_bulan: n }))} />
              </div>
            </Kartu>
            <Kartu judul="Pesta">
              <div className="kisi-isian gap-x-3 gap-y-4 md:gap-x-5">
                <IsianAngka kolom="target_tamu" label="Jumlah tamu" satuan="tamu" maks={5000} disabled={mati} nilai={pesta.target_tamu} onUbah={(n) => setPesta((s) => ({ ...s, target_tamu: n }))} />
                <IsianPilihan label="Lokasi" pilihan={PILIHAN_WILAYAH} disabled={mati} nilai={pesta.kota_kab} onUbah={(n) => setPesta((s) => ({ ...s, kota_kab: n }))} />
                <IsianAngka label="Harga per tamu" {...rupiah} nilai={pesta.harga_per_tamu} onUbah={(n) => setPesta((s) => ({ ...s, harga_per_tamu: n }))} />
                <IsianAngka kolom="biaya_gedung" label="Sewa venue / gedung" {...rupiah} nilai={pesta.biaya_gedung ?? 0} onUbah={(n) => setPesta((s) => ({ ...s, biaya_gedung: n }))} />
                <IsianAngka label="Kebutuhan lain (dekor, WO, rias, dll.)" {...rupiah} nilai={pesta.kebutuhan_lain} onUbah={(n) => setPesta((s) => ({ ...s, kebutuhan_lain: n }))} />
              </div>
              {isianPesta.ubah.biaya_gedung !== undefined ? (
                <p className="t-kecil text-teks-redup">Mengubah sewa venue / gedung akan menaikkan versi rencana dan mengulang persetujuan.</p>
              ) : null}
              <PerkiraanGedungPanel kota={pesta.kota_kab} tamu={pesta.target_tamu} danaBelumDisimpan={danaBelumDisimpan} mati={mati} onPakai={(n) => setPesta((s) => ({ ...s, biaya_gedung: n }))} />
            </Kartu>
            <Kartu judul="Rencana rumah">
              <p className="text-teks-redup">Dipakai untuk melihat dampak pesta ke rencana beli rumah (KPR, cash bertahap, atau tunai). Ini simulasi, bukan anjuran membeli rumah.</p>
              <KatalogRumahPanel wilayah={pesta.kota_kab} mati={mati} harga={kpr.harga_rumah} onPilih={(rumah, harga) => setKpr((s) => kprDariKatalog(s, rumah, harga))} />
              <div className="kisi-isian gap-x-3 gap-y-4 md:gap-x-5">
                <IsianPilihan
                  label="Cara beli"
                  pilihan={SKEMA_HUNIAN}
                  disabled={mati}
                  nilai={kpr.jenis}
                  onUbah={(jenis) => setKpr((s) => gantiCaraBeli(s, jenis))}
                />
                <IsianPilihan
                  label="Kondisi rumah"
                  pilihan={KONDISI_RUMAH}
                  disabled={mati}
                  nilai={kpr.kondisi_rumah ?? "baru_developer"}
                  onUbah={(kondisi_rumah) => setKpr((s) => ({ ...s, kondisi_rumah }))}
                />
                <IsianAngka kolom="harga_rumah" label="Harga rumah" {...rupiah} nilai={kpr.harga_rumah} onUbah={(n) => setKpr((s) => ({ ...s, harga_rumah: n }))} />
                {kpr.jenis !== "cash_keras" ? (
                  <IsianAngka label="Uang muka" satuan="%" maks={100} disabled={mati} nilai={Math.trunc(kpr.uang_muka_bp / 100)} onUbah={(n) => setKpr((s) => ({ ...s, uang_muka_bp: n * 100 }))} />
                ) : null}
              </div>
              <details open={rinci} onToggle={(e) => setRinci(e.currentTarget.open)} className="rounded-kontrol border border-garis">
                <summary className="flex min-h-13 cursor-pointer flex-col justify-center px-4 py-2.5">
                  <span className="font-semibold">Atur lebih rinci</span>
                  <span className="t-kecil text-teks-redup">{ringkasRinci}</span>
                </summary>
                <div className="kisi-isian gap-x-3 gap-y-4 p-4 pt-2 md:gap-x-5">
                  <IsianTeks
                    kolom="tipe_rumah"
                    label="Tipe / ukuran"
                    maks={60}
                    disabled={mati}
                    nilai={kpr.tipe_rumah ?? "45/72"}
                    contoh="Mis. 45/72 atau Apartemen 2BR"
                    onUbah={(tipe_rumah) => setKpr((s) => ({ ...s, tipe_rumah }))}
                  />
                  <IsianAngka label="Biaya awal (BPHTB & akta)" {...rupiah} nilai={kpr.biaya_awal} onUbah={(n) => setKpr((s) => ({ ...s, biaya_awal: n }))} />
                  <IsianAngka
                    label={kpr.kondisi_rumah === "rumah_second" ? "Estimasi biaya renovasi" : "Biaya renovasi (opsional)"}
                    {...rupiah}
                    nilai={kpr.biaya_renovasi ?? 0}
                    onUbah={(n) => setKpr((s) => ({ ...s, biaya_renovasi: n }))}
                  />
                  {kpr.jenis === "cash_bertahap" ? (
                    <IsianAngka
                      kolom="tenor_bulan"
                      label="Lama cicilan developer"
                      satuan="bulan"
                      maks={120}
                      disabled={mati}
                      nilai={kpr.tenor_bulan ?? 36}
                      onUbah={(n) => setKpr((s) => ({ ...s, tenor_bulan: n }))}
                    />
                  ) : kpr.jenis !== "cash_keras" ? (
                    <IsianAngka kolom="tenor_tahun" label="Tenor KPR" satuan="tahun" maks={tenorMaks(kpr.jenis)} disabled={mati} nilai={kpr.tenor_tahun} onUbah={(n) => setKpr((s) => ({ ...s, tenor_tahun: n }))} />
                  ) : null}
                </div>
              </details>
            </Kartu>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-4 md:gap-7">
            <Muncul sebagai="section" tunda={0.08} className="flex flex-col gap-3.5 rounded-kartu bg-band p-5 text-di-atas-band md:gap-[18px] md:p-7">
              <p className="text-band-redup">Dana darurat yang dijaga</p>
              <p className="t-angka">{rupiahSingkat(profil.dana_darurat)}</p>
              <div aria-hidden className="flex h-6 gap-1">
                <span className="min-w-1 rounded-l-lg rounded-r-[3px] bg-band-redup transition-[flex-grow] duration-500 ease-out" style={{ flexGrow: Math.max(0, profil.tabungan - profil.dana_darurat), flexBasis: 0 }} />
                <span className="min-w-1 rounded-l-[3px] rounded-r-lg bg-aksen transition-[flex-grow] duration-500 ease-out" style={{ flexGrow: profil.dana_darurat, flexBasis: 0 }} />
              </div>
              <p className="t-kecil text-band-redup">Dari tabungan {rupiahSingkat(profil.tabungan)}. Pesta tidak boleh memakainya.</p>
            </Muncul>
            <MasukanPihak draf={draf} onUbah={(d) => setDraf((s) => ({ ...s, [d.pihakId]: d }))} mati={mati} />
            {kurang.length ? (
              <div role="alert" className="rounded-kontrol bg-buruk-pucat p-4">
                <p className="font-semibold">Lengkapi dulu sebelum lanjut:</p>
                <ul className="t-kecil">
                  {kurang.map((k) => (
                    <li key={k.kolom}>
                      <button type="button" onClick={() => keKolom(k.kolom)} className="min-h-11 text-left underline underline-offset-2">
                        {k.pesan}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Tombol penuh disabled={sibuk !== null} onClick={() => void lanjut()}>
              {sibuk === "simpan" ? "Menyimpan..." : "Susun skenario"}
            </Tombol>
            {modeNyata ? null : (
              <Tombol jenis="garis" penuh disabled={sibuk !== null} onClick={async () => (await aturUlang()) && bersihkan()}>
                Mulai ulang contoh
              </Tombol>
            )}
            <DataKalian />
          </div>
        </div>
      </IsiHalaman>
    </KesalahanKolom>
  );
}
