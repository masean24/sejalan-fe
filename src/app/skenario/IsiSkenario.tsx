"use client";

import { Building2, Check, CircleHelp, Sparkles, TriangleAlert, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAgenOtomatis, useDataRencana } from "@/data/rencana";
import type { CekSubsidi, Komparasi, KomparasiSkemaRumah, RencanaKpr, StatusRencana } from "@/data/tipe";
import { LABEL_KONDISI_RUMAH, LABEL_SKEMA_HUNIAN, benturanUnik, biayaGedungTampil, isianLengkap, keteranganBunga, pihakDenganPeran, setujuBerdua, skenarioTarget, sudahSetuju } from "@/data/turunan";
import { AgenGagal } from "@/komponen/kerangka/AgenGagal";
import { AgenBekerja } from "@/komponen/kerangka/AgenBerjalan";
import { AktivitasAgen } from "@/komponen/kerangka/AktivitasAgen";
import { IsiHalaman, KepalaHalaman } from "@/komponen/kerangka/KepalaHalaman";
import { DaftarAksiDisarankan, KartuDewanAgen } from "@/komponen/kerangka/LiveAgenPanel";
import { PerluHitungUlang } from "@/komponen/kerangka/PerluHitungUlang";
import { PerluRencana } from "@/komponen/kerangka/PerluRencana";
import { PilSetuju } from "@/komponen/kerangka/PilStatus";
import { BarisNilai, Garis, Kartu } from "@/komponen/ui/Kartu";
import { CATATAN_SKIP, TombolSetuju, TombolSkip, useBisaSkip } from "@/komponen/ui/Persetujuan";
import { BatangTumbuh, Muncul } from "@/komponen/ui/Muncul";
import { Pil } from "@/komponen/ui/Pil";
import { TautanTombol, Tombol } from "@/komponen/ui/Tombol";
import { persenDariBp, rupiahSingkat } from "@/lib/format";
import { CekPasar } from "./CekPasar";
import { RumahDicari, RumahTerjangkau } from "./RumahTerjangkau";

const JUDUL = "Pilih besar pesta";

type Ajakan = { teks: string; tombol: string; ke: string };
const AJAKAN_PESAN: Ajakan = { teks: "Kalian berdua sudah setuju. Agen boleh menyusun pesan ke vendor.", tombol: "Lanjut ke pesan vendor", ke: "/pesan" };
/** Setelah pesan terkirim, angka yang berubah tidak perlu disetujui lagi di halaman ini. Langkah berikutnya ada di halaman lain. */
const AJAKAN_LANJUT: Partial<Record<StatusRencana, Ajakan>> = {
  MENUNGGU_BALASAN: { teks: "Pesan ke vendor sudah terkirim. Balasannya nanti dihitung dengan angka ini.", tombol: "Buka pesan vendor", ke: "/pesan" },
  MEMERIKSA_BIAYA: { teks: "Angka ini belum memuat biaya dari balasan vendor. Agen menghitungnya lagi di Penawaran.", tombol: "Buka penawaran", ke: "/penawaran" },
  MENUNGGU_KUNCI: { teks: "Biaya dari vendor sudah dihitung. Kalian tinggal menyetujui rencana akhirnya.", tombol: "Lanjut ke persetujuan", ke: "/persetujuan" },
  TERKUNCI: { teks: "Rencana kalian sudah terkunci.", tombol: "Lihat rencana", ke: "/persetujuan" },
};

export function IsiSkenario() {
  return (
    <PerluRencana judul={JUDUL} kembali="/profil" tema="skenario">
      <Muatan />
    </PerluRencana>
  );
}

function Muatan() {
  const { data, galatAgen } = useDataRencana();
  const giliranAgen = data.rencana.status === "DRAF";
  const lengkap = isianLengkap(data.rencana);
  useAgenOtomatis(giliranAgen && lengkap);
  return (
    <>
      <KepalaHalaman
        judul={JUDUL}
        kembali="/profil"
        tema="skenario"
        pil={
          <>
            {giliranAgen ? null : <PilSetuju objek="batas_pesta" />}
            <AktivitasAgen />
          </>
        }
      />
      <IsiHalaman>{!giliranAgen ? data.rencana.skenario.length ? <Isi /> : <PerluHitungUlang /> : !lengkap ? <BelumLengkap /> : galatAgen ? <AgenGagal /> : <AgenBekerja kerja="hitung" tema="skenario" />}</IsiHalaman>
    </>
  );
}

function BelumLengkap() {
  return (
    <Kartu className="items-start">
      <div>
        <h2 className="t-h2">Isi angka kalian dulu</h2>
        <p className="text-teks-redup">Agen butuh dana dan rencana rumah kalian sebelum bisa menghitung pilihan pesta.</p>
      </div>
      <TautanTombol href="/profil">Isi kondisi kalian</TautanTombol>
    </Kartu>
  );
}

function Isi() {
  const { data, contoh, peran, dewanAgen, aksiDisarankan } = useDataRencana();
  const router = useRouter();
  const { rencana: r, komparasi, komparasiSkema, rumahTerdekat, rumahMenyusul, subsidi, hitunganMenyusul } = data;
  const target = skenarioTarget(r);
  const benturan = benturanUnik(target ? [target] : []);
  const setuju = setujuBerdua(r, "batas_pesta");
  const danaKurang = target !== undefined && !target.detail_hitung.sanggup_dibayar;
  const lain = pihakDenganPeran(r, peran === "calon_a" ? "calon_b" : "calon_a").nama;
  const ajakan = setuju ? AJAKAN_PESAN : AJAKAN_LANJUT[r.status];
  const bisaSkip = useBisaSkip("batas_pesta") && !danaKurang && !ajakan;
  const pakaiKpr = r.rencana_kpr?.jenis === "biasa" || r.rencana_kpr?.jenis === "subsidi";

  return (
    <>
      {benturan.length ? (
        <div className="flex items-start gap-3.5 rounded-kartu bg-buruk-pucat p-4 md:px-5">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-buruk text-permukaan">
            <Users className="size-[22px]" aria-hidden />
          </span>
          <div>
            <h2 className="t-h3">Ada syarat yang berbenturan</h2>
            <ul className="t-kecil flex flex-col gap-1">
              {benturan.map((b) => (
                <li key={b.kode + b.pihak_terkait}>{b.penjelasan}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3.5 rounded-kartu bg-aman-pucat p-4 md:px-5">
          <Check className="size-6 shrink-0 text-aman" strokeWidth={2.5} aria-hidden />
          <p>
            <span className="font-semibold">{r.target_tamu} tamu sesuai semua syarat kalian.</span> Dana darurat tetap utuh.
          </p>
        </div>
      )}

      <ul className="grid gap-3 md:grid-cols-3 md:gap-5">
        {r.skenario.map((s, i) => {
          const dipilih = s.id === target?.id;
          const gedung = biayaGedungTampil(s, r.biaya_gedung);
          return (
            <li key={s.id}>
              <Kartu tunda={i * 0.08} className={`h-full ${dipilih ? "border-[2.5px] border-merek" : ""}`}>
                <div className="flex h-[34px] items-center justify-between">
                  <h2 className="t-h2">{s.jumlah_tamu} tamu</h2>
                  {dipilih ? <Pil nada="merek">Target</Pil> : null}
                </div>
                <div>
                  <p className="t-kecil text-teks-redup">Biaya pesta</p>
                  <p className={`t-angka ${s.detail_hitung.sanggup_dibayar ? (dipilih ? "text-merek" : "") : "text-buruk"}`}>{rupiahSingkat(s.biaya_pesta)}</p>
                </div>
                <Garis />
                {gedung > 0 ? <BarisNilai label="Sewa venue / gedung" nilai={rupiahSingkat(gedung)} /> : null}
                <BarisNilai label="Sisa dana" nilai={rupiahSingkat(s.sisa_dana)} />
                <BarisNilai
                  label="Dana awal rumah siap"
                  nilai={s.bulan_menunggu !== null ? `${s.bulan_menunggu} bulan` : s.detail_hitung.sanggup_dibayar ? "Belum bisa dihitung" : "Dana tidak cukup"}
                  nada={s.bulan_menunggu === null || s.detail_hitung.lewat_batas_tunggu ? "buruk" : "biasa"}
                />
              </Kartu>
            </li>
          );
        })}
      </ul>

      {rumahTerdekat ? <RumahTerjangkau key={r.versi} hasil={rumahTerdekat} tamuTarget={target?.jumlah_tamu ?? r.target_tamu} /> : rumahMenyusul ? <RumahDicari /> : null}

      {dewanAgen || aksiDisarankan.length ? (
        <section className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-merek" aria-hidden />
            <h2 className="t-h2">Pendapat tiga agen</h2>
          </div>
          {dewanAgen ? <KartuDewanAgen dewan={dewanAgen} /> : null}
          {aksiDisarankan.length ? (
            <Kartu>
              <DaftarAksiDisarankan aksi={aksiDisarankan} />
            </Kartu>
          ) : null}
        </section>
      ) : null}

      {hitunganMenyusul ? <HitunganDicari /> : !komparasi && isianLengkap(r) ? <HitunganGagal /> : null}
      {komparasiSkema ? <KartuKomparasiSkema skema={komparasiSkema} aktif={r.rencana_kpr?.jenis} /> : null}

      <div className="flex flex-col gap-4 empty:hidden lg:flex-row lg:gap-5">
        {/* cash tidak memakai bunga bank, jadi tidak ada uang muka KPR yang perlu dibandingkan */}
        {komparasi && r.rencana_kpr && pakaiKpr ? <GrafikCicilan komparasi={komparasi} kpr={r.rencana_kpr} /> : null}
        {subsidi ? <KartuSubsidi subsidi={subsidi} /> : null}
      </div>

      {contoh ? null : <CekPasar kota={r.kota_kab} />}

      <Muncul sebagai="section" className="flex flex-col gap-4 rounded-kartu bg-band p-5 text-di-atas-band md:flex-row md:items-center md:gap-5 md:px-7 md:py-6">
        <div className="flex-1">
          <h2 className="t-h2">Batas pesta {rupiahSingkat(target?.biaya_pesta ?? 0)}</h2>
          <p className="text-band-redup">
            {ajakan
              ? ajakan.teks
              : sudahSetuju(r, peran, "batas_pesta")
                ? `Persetujuanmu tersimpan. Sekarang giliran ${lain}.`
                : danaKurang
                  ? "Biaya ini memakai dana darurat, jadi belum bisa disetujui. Kurangi tamu atau biaya di Profil."
                  : "Agen baru menyusun pesan ke vendor setelah kalian berdua setuju."}
          </p>
          {bisaSkip ? <p className="t-kecil mt-1 text-band-redup">{CATATAN_SKIP}</p> : null}
        </div>
        {ajakan ? <Tombol onClick={() => router.push(ajakan.ke)}>{ajakan.tombol}</Tombol> : danaKurang ? <Tombol onClick={() => router.push("/profil")}>Ubah syarat</Tombol> : <TombolSetuju objek="batas_pesta" kata="Setujui" />}
        {bisaSkip ? <TombolSkip objek="batas_pesta" jenis="band" sesudah={() => router.push("/pesan")} /> : null}
      </Muncul>
    </>
  );
}

/** Tingginya disiapkan mendekati hasilnya, supaya tombol di bawahnya tidak bergeser jauh. */
function HitunganDicari() {
  return (
    <Kartu judul="Cicilan dan cara beli rumah" className="min-h-[2400px] md:min-h-[1530px] lg:min-h-[950px]">
      <p role="status" className="denyut text-teks-redup">
        Menghitung cicilan rumah kalian...
      </p>
    </Kartu>
  );
}

function HitunganGagal() {
  const { sibuk, segarkan } = useDataRencana();
  return (
    <Kartu judul="Cicilan dan cara beli rumah" className="items-start">
      <p role="alert" className="text-teks-redup">
        Hitungan cicilan belum bisa dimuat. Pilihan pesta di atas tetap bisa dipakai.
      </p>
      <Tombol onClick={() => void segarkan()} disabled={sibuk !== null}>
        Coba lagi
      </Tombol>
    </Kartu>
  );
}

function KartuKomparasiSkema({ skema, aktif }: { skema: KomparasiSkemaRumah; aktif?: RencanaKpr["jenis"] }) {
  return (
    <Kartu>
      <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="t-h2 flex items-center gap-2">
            <Building2 className="size-5 text-merek" aria-hidden />
            Perbandingan 4 cara beli rumah
          </h2>
          <p className="t-kecil text-teks-redup">
            Tipe {skema.tipe_rumah} ({LABEL_KONDISI_RUMAH[skema.kondisi_rumah]}) · Harga {rupiahSingkat(skema.harga_rumah)}
            {skema.biaya_renovasi > 0 ? ` · Renovasi ${rupiahSingkat(skema.biaya_renovasi)}` : ""}
          </p>
        </div>
        <span className="flex max-md:mt-2">
          <Pil nada="terbaik">Rekomendasi: {LABEL_SKEMA_HUNIAN[skema.rekomendasi_terbaik]}</Pil>
        </span>
      </div>
      <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {skema.perbandingan.map((item) => {
          const dipilih = item.jenis === aktif;
          const terbaik = item.jenis === skema.rekomendasi_terbaik;
          return (
            <li
              key={item.jenis}
              className={`flex flex-col gap-2.5 rounded-kartu p-4 ${terbaik ? "border-2 border-aman bg-aman-pucat" : `bg-permukaan-2 ${dipilih ? "border-2 border-merek" : "border border-garis"}`}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h3 className="font-bold">{item.label}</h3>
                {terbaik ? <Pil nada="terbaik">Terbaik</Pil> : item.layak_keseluruhan ? <Pil nada="aman">Layak</Pil> : <Pil nada="perhatian">Ketat</Pil>}
              </div>
              <p className="t-mini text-teks-redup">{item.ringkasan_skema}</p>
              <Garis />
              <div className="t-kecil flex flex-col gap-1.5">
                <BarisNilai label="Dana awal" nilai={rupiahSingkat(item.dana_awal_total)} />
                <BarisNilai label="Siap dana awal" nilai={item.bulan_menunggu === null ? "Dana kurang" : `${item.bulan_menunggu} bulan`} nada={item.lewat_batas_tunggu || item.bulan_menunggu === null ? "buruk" : "biasa"} />
                <BarisNilai label="Cicilan per bulan" nilai={item.cicilan_lanjut > 0 ? rupiahSingkat(item.cicilan_lanjut) : "Rp0 (lunas)"} nada={item.lewat_batas_rasio ? "buruk" : "biasa"} />
                <BarisNilai label="Total bunga" nilai={item.total_bunga_estimasi > 0 ? rupiahSingkat(item.total_bunga_estimasi) : "Rp0 (bebas bunga)"} />
              </div>
              {item.kelebihan[0] ? <p className="t-mini mt-auto rounded-kontrol bg-permukaan px-2.5 py-2 text-aman">+ {item.kelebihan[0]}</p> : null}
              {item.risiko[0] ? <p className="t-mini rounded-kontrol bg-permukaan px-2.5 py-2 text-teks-redup">! {item.risiko[0]}</p> : null}
            </li>
          );
        })}
      </ul>
    </Kartu>
  );
}

function GrafikCicilan({ komparasi, kpr }: { komparasi: Komparasi; kpr: RencanaKpr }) {
  const batas = komparasi.batas_rasio_bp;
  const terbesar = Math.max(batas, ...komparasi.perbandingan.map((k) => k.rasio_setelah_promo_bp ?? 0));
  // skala grafik diberi ruang supaya batang terpanjang tidak menempel di tepi
  const lebar = (bp: number) => `${Math.min(100, (bp * 85) / terbesar)}%`;
  const dipilih = komparasi.perbandingan.find((k) => k.uang_muka_bp === kpr.uang_muka_bp);
  const { judul, bunga, bisaNaik } = keteranganBunga(kpr);
  return (
    <Kartu judul={judul} className="lg:w-[65%] lg:shrink-0">
      <ul className="flex flex-col gap-4">
        {komparasi.perbandingan.map((k, i) => (
          <li key={k.uang_muka_bp} className="flex flex-col gap-2 md:flex-row md:items-center md:gap-5">
            <div className="flex items-center justify-between md:w-[170px] md:flex-col md:items-start">
              <span className="font-semibold">Uang muka {persenDariBp(k.uang_muka_bp)}</span>
              <span className="t-kecil text-teks-redup">{k.bulan_menunggu === null ? "Dana tidak cukup" : `Siap ${k.bulan_menunggu} bulan`}</span>
            </div>
            <div className="relative h-11 rounded-xl bg-permukaan-2 md:flex-1">
              <BatangTumbuh
                tunda={0.15 + i * 0.12}
                lebar={lebar(k.rasio_setelah_promo_bp ?? 0)}
                className={`flex h-full min-w-[168px] items-center gap-2.5 rounded-xl px-3.5 t-kecil font-semibold whitespace-nowrap ${k.lewat_batas_rasio ? "bg-buruk text-permukaan" : "bg-merek text-di-atas-merek"}`}
              >
                <span>{rupiahSingkat(k.cicilan_setelah_promo)}</span>
                {k.rasio_setelah_promo_bp === null ? null : <span>{persenDariBp(k.rasio_setelah_promo_bp)}</span>}
              </BatangTumbuh>
              <span aria-hidden className="absolute -top-1 h-[52px] w-[3px] rounded-full bg-teks" style={{ left: lebar(batas) }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="t-kecil flex items-center gap-2 text-teks-redup">
        <span aria-hidden className="h-4 w-[3px] shrink-0 rounded-full bg-teks" />
        Batas {persenDariBp(batas)} gaji. {bunga}
      </p>
      {bisaNaik && dipilih?.uji_kejut_bunga.length ? (
        <div className="flex flex-col gap-2 rounded-kontrol bg-permukaan-2 p-4">
          <h3 className="font-semibold">Kalau bunga naik lagi, uang muka {persenDariBp(dipilih.uang_muka_bp)}</h3>
          {dipilih.uji_kejut_bunga.map((u) => (
            <div key={u.kenaikanBp} className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="text-teks-redup">Naik {persenDariBp(u.kenaikanBp)}</span>
              <span className={`flex items-center gap-2 font-semibold tabular-nums ${u.lewatBatasRasio ? "text-buruk" : "text-aman"}`}>
                {u.lewatBatasRasio ? <TriangleAlert className="size-4" aria-label="Melewati batas" /> : <Check className="size-4" aria-label="Masih aman" />}
                {rupiahSingkat(u.cicilanLanjut)}
                {u.rasioLanjutBp === null ? null : ` (${persenDariBp(u.rasioLanjutBp)} gaji)`}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </Kartu>
  );
}

function KartuSubsidi({ subsidi }: { subsidi: CekSubsidi }) {
  const tampilan = {
    mungkin_memenuhi: { nada: "aman", kata: "Mungkin memenuhi" },
    tidak_memenuhi: { nada: "buruk", kata: "Tidak memenuhi" },
    perlu_dicek: { nada: "perhatian", kata: "Perlu dicek" },
  } as const;
  const t = tampilan[subsidi.hasil];
  return (
    <Kartu judul="KPR subsidi" className="flex-1">
      <div className="flex">
        <Pil nada={t.nada}>{t.kata}</Pil>
      </div>
      <ul className="flex flex-col gap-3">
        {subsidi.alasan.map((a) => (
          <li key={a} className="flex gap-3">
            <CircleHelp className="mt-0.5 size-5 shrink-0 text-teks-redup" aria-hidden />
            <span className="min-w-0 wrap-anywhere">{a}</span>
          </li>
        ))}
      </ul>
      <p className="t-kecil text-teks-redup">
        Pengecekan awal, bukan persetujuan bank.{" "}
        {subsidi.sumberUrl?.startsWith("https://") ? (
          <a href={subsidi.sumberUrl} target="_blank" rel="noreferrer" className="font-semibold text-aksen-teks underline underline-offset-2">
            Lihat sumber
          </a>
        ) : null}
      </p>
    </Kartu>
  );
}
