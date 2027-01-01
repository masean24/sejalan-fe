"use client";

import { Check, Printer, X } from "lucide-react";
import { Ilustrasi } from "@/komponen/beranda/bagian";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDataRencana } from "@/data/rencana";
import type { PerbandinganKatering, RingkasanKeluarga } from "@/data/tipe";
import { barisCicilan, pihakDenganPeran, setujuBerdua, skenarioSepakat, skenarioTarget, skenarioUsulan, sudahSampai } from "@/data/turunan";
import { AktivitasAgen } from "@/komponen/kerangka/AktivitasAgen";
import { IsiHalaman, KepalaHalaman } from "@/komponen/kerangka/KepalaHalaman";
import { PerluHitungUlang } from "@/komponen/kerangka/PerluHitungUlang";
import { PerluRencana } from "@/komponen/kerangka/PerluRencana";
import { PilVersi } from "@/komponen/kerangka/PilStatus";
import { Pil } from "@/komponen/ui/Pil";
import { BarisNilai, Garis, Kartu } from "@/komponen/ui/Kartu";
import { CATATAN_SKIP, DaftarSetuju, TombolSetuju, TombolSkip, useBisaSkip } from "@/komponen/ui/Persetujuan";
import { Muncul } from "@/komponen/ui/Muncul";
import { TautanTombol, Tombol } from "@/komponen/ui/Tombol";
import { persenDariBp, rupiahPenuh, rupiahSingkat } from "@/lib/format";
import { IsiRingkasan, KepalaRingkasan, LembarCetak } from "./LembarRingkasan";

export function IsiPersetujuan() {
  return (
    <PerluRencana judul="Persetujuan" kembali="/penawaran" tema="persetujuan">
      <Muatan />
    </PerluRencana>
  );
}

function Muatan() {
  const { data } = useDataRencana();
  const r = data.rencana;
  if (r.status === "TERKUNCI") return <Terkunci />;
  if (r.status === "MENUNGGU_KUNCI") return <Memilih key={r.versi} />;
  const adaBalasan = sudahSampai(r, "MEMERIKSA_BIAYA");
  return (
    <>
      <Kepala judul="Usulan akhir belum ada" />
      <IsiHalaman>
        <Kartu className="items-start">
          <div>
            <h2 className="t-h2">{adaBalasan ? "Agen belum selesai membaca balasan" : "Selesaikan langkah sebelumnya dulu"}</h2>
            <p className="text-teks-redup">Pilihan akhir muncul setelah agen menghitung biaya sebenarnya dari balasan vendor.</p>
          </div>
          <TautanTombol href={adaBalasan ? "/penawaran" : "/skenario"}>{adaBalasan ? "Buka penawaran" : "Buka skenario"}</TautanTombol>
        </Kartu>
      </IsiHalaman>
    </>
  );
}

function Kepala({ judul }: { judul: string }) {
  return (
    <KepalaHalaman
      judul={judul}
      kembali="/penawaran"
      tema="persetujuan"
      pil={
        <>
          <PilVersi />
          <AktivitasAgen />
        </>
      }
    />
  );
}

function TombolRingkasanKeluarga() {
  const { ambilRingkasanKeluarga } = useDataRencana();
  const dialog = useRef<HTMLDialogElement>(null);
  const [ringkasan, setRingkasan] = useState<RingkasanKeluarga | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [terbuka, setTerbuka] = useState(false);

  async function buka() {
    setMemuat(true);
    const h = await ambilRingkasanKeluarga();
    setMemuat(false);
    if (h) {
      setRingkasan(h);
      setTerbuka(true);
      dialog.current?.showModal();
    }
  }

  return (
    <>
      <Tombol jenis="garis" penuh disabled={memuat} onClick={() => void buka()}>
        <Printer className="size-4" aria-hidden />
        {memuat ? "Menyiapkan..." : "Cetak ringkasan keluarga"}
      </Tombol>
      <dialog
        ref={dialog}
        aria-label="Ringkasan untuk keluarga"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        onClose={() => setTerbuka(false)}
        className="panel-samping fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[600px] bg-permukaan text-teks shadow-kertas"
      >
        {ringkasan ? (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-garis py-4 pr-3 pl-5 md:pl-7">
              <KepalaRingkasan ringkasan={ringkasan} />
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Tutup"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-permukaan-2"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <div role="region" aria-label="Isi ringkasan" tabIndex={0} className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 md:p-7">
              <IsiRingkasan ringkasan={ringkasan} />
            </div>
            <div className="border-t border-garis p-4 md:px-7">
              <Tombol penuh onClick={() => window.print()}>
                <Printer className="size-4" aria-hidden />
                Cetak / Simpan sebagai PDF
              </Tombol>
            </div>
          </div>
        ) : null}
      </dialog>
      {ringkasan && terbuka ? createPortal(<LembarCetak ringkasan={ringkasan} />, document.body) : null}
    </>
  );
}

function Memilih() {
  const { data, peran, sibuk, kunci } = useDataRencana();
  const router = useRouter();
  const r = data.rencana;
  // pilihan yang sudah disetujui salah satu calon ditampilkan lebih dulu supaya calon lain menilai hal yang sama
  const sudahDipilih = r.persetujuan.findLast((s) => s.versi === r.versi && s.objek === "rencana_akhir" && s.keputusan === "setuju")?.objek_id;
  // Pilihan awal ditetapkan sekali. Persetujuan pasangan yang datang belakangan tidak boleh mengganti
  // angka di layar tepat sebelum tombol setuju ditekan.
  const [pilihan, setPilihan] = useState<string | null>(() => sudahDipilih ?? skenarioUsulan(r)?.id ?? null);
  const s = r.skenario.find((x) => x.id === pilihan) ?? skenarioUsulan(r) ?? skenarioTarget(r);
  const bisaSkip = useBisaSkip("rencana_akhir", s?.id ?? null);
  if (!s) {
    return (
      <>
        <Kepala judul="Usulan akhir perlu dihitung ulang" />
        <IsiHalaman>
          {/* usulan akhir memuat biaya dari balasan vendor, jadi agen memeriksanya lagi di Penawaran */}
          <PerluHitungUlang sesudah={() => router.push("/penawaran")}>
            <TautanTombol href="/skenario" jenis="garis">
              Buka skenario
            </TautanTombol>
          </PerluHitungUlang>
        </IsiHalaman>
      </>
    );
  }
  const usulan = skenarioUsulan(r);
  const danaKurang = !s.detail_hitung.sanggup_dibayar;
  const lain = pihakDenganPeran(r, peran === "calon_a" ? "calon_b" : "calon_a");
  const pilihanLain = r.persetujuan.findLast((x) => x.versi === r.versi && x.objek === "rencana_akhir" && x.keputusan === "setuju" && x.pihak_id === lain.id)?.objek_id;
  // backend menolak persetujuan akhir selama katering yang dipakai belum jelas
  const belumPilihKatering = data.banding !== null && data.banding.vendor_terpilih === null;
  const mati = danaKurang || belumPilihKatering;
  const bedaPilihan = pilihanLain === s.id ? undefined : r.skenario.find((x) => x.id === pilihanLain);
  return (
    <>
      <Kepala judul="Pilih, lalu setujui berdua" />
      <IsiHalaman>
        <div className="flex flex-col gap-4 lg:flex-row lg:gap-5">
          <fieldset className="flex flex-col gap-3 lg:w-[59%] lg:shrink-0 md:gap-4">
            <legend className="sr-only">Pilih besar pesta</legend>
            {r.skenario.map((x, i) => {
              const ya = x.id === s.id;
              const terbaik = x.id === usulan?.id;
              return (
                <Muncul key={x.id} tunda={i * 0.07} className="flex flex-1">
                  <label
                    className={`flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-3 rounded-kartu p-4 shadow-kertas transition-colors md:gap-[18px] md:px-7 md:py-6 ${
                      terbaik ? `bg-aman-pucat border-aman ${ya ? "border-[2.5px]" : "border"}` : `bg-permukaan ${ya ? "border-[2.5px] border-merek" : "border border-garis hover:border-garis-kuat"}`
                    }`}
                  >
                    <input type="radio" name="pilihan" value={x.id} checked={ya} disabled={sibuk !== null} onChange={() => setPilihan(x.id)} className="peer sr-only" />
                    <span
                      className={`inline-flex size-[26px] shrink-0 items-center justify-center rounded-full transition-colors duration-200 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-merek ${
                        ya ? "bg-merek text-di-atas-merek" : "border-2 border-garis-kuat"
                      }`}
                    >
                      {ya ? <Check className="letup size-4" strokeWidth={3} aria-hidden /> : null}
                    </span>
                    <span className="min-w-0 flex-[1_1_5.5rem]">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-semibold md:t-h3">{x.label}</span>
                        {terbaik ? <Pil nada="terbaik">Usulan agen</Pil> : null}
                      </span>
                      <span className="text-teks-redup">
                        Sisa dana {rupiahSingkat(x.sisa_dana)}
                      </span>
                    </span>
                    <span className="ml-auto text-right">
                      <span className={`block t-h3 md:t-h2 whitespace-nowrap ${x.detail_hitung.sanggup_dibayar ? (ya ? "text-merek" : "") : "text-buruk"}`}>
                        {rupiahSingkat(x.biaya_pesta)}
                      </span>
                      <span className={`t-kecil block ${x.bulan_menunggu === null || x.detail_hitung.lewat_batas_tunggu ? "text-buruk" : "text-teks-redup"}`}>
                        {x.bulan_menunggu === null ? "Dana kurang" : `Dana rumah ${x.bulan_menunggu} bulan`}
                      </span>
                    </span>
                  </label>
                </Muncul>
              );
            })}
          </fieldset>

          <Kartu tunda={0.12} className="flex-1">
            <h2 key={s.id} className="muncul t-h2">
              {rupiahSingkat(s.biaya_pesta)}, {s.jumlah_tamu} tamu
            </h2>
            <DaftarSetuju objek="rencana_akhir" objekId={s.id} />
            {data.banding ? <KateringDipakai banding={data.banding} /> : null}
            {bedaPilihan ? (
              <p role="status" className="t-kecil rounded-kontrol bg-merek-pucat p-3.5">
                {lain.nama} menyetujui pilihan lain: {bedaPilihan.label} ({rupiahSingkat(bedaPilihan.biaya_pesta)}).
              </p>
            ) : null}
            <Garis />
            {barisCicilan(r.rencana_kpr, s).map((b) => (
              <BarisNilai key={b.label} {...b} />
            ))}
            {s.rasio_bp === null ? null : <BarisNilai label="Bagian dari gaji" nilai={persenDariBp(s.rasio_bp)} />}
            <div className="flex flex-col gap-2.5 pt-2">
              {setujuBerdua(r, "rencana_akhir", s.id) ? (
                <Tombol penuh disabled={sibuk !== null} onClick={() => void kunci()}>
                  Kunci rencana
                </Tombol>
              ) : (
                <TombolSetuju objek="rencana_akhir" objekId={s.id} kata="Setujui" penuh mati={mati} />
              )}
              <TombolSkip objek="rencana_akhir" objekId={s.id} penuh mati={mati} />
              <TombolRingkasanKeluarga />
              <Tombol jenis="garis" penuh disabled={sibuk !== null} onClick={() => router.push("/profil")}>
                Ubah syarat
              </Tombol>
            </div>
            <p className={`t-kecil ${danaKurang ? "rounded-kontrol bg-buruk-pucat p-3.5" : "text-teks-redup"}`}>
              {danaKurang
                ? "Pilihan ini memakai dana darurat, jadi belum bisa disetujui. Ubah syarat dulu."
                : belumPilihKatering
                  ? "Persetujuan dibuka setelah kalian memilih katering."
                  : `Rencana terkunci setelah kalian berdua menyetujui pilihan yang sama.${bisaSkip ? ` ${CATATAN_SKIP}` : ""}`}
            </p>
          </Kartu>
        </div>
      </IsiHalaman>
    </>
  );
}

function KateringDipakai({ banding }: { banding: PerbandinganKatering }) {
  const dipakai = banding.daftar.find((v) => v.terpilih);
  return (
    <div className={`flex flex-col items-start gap-3 rounded-kontrol p-3.5 ${dipakai ? "bg-permukaan-2" : "bg-aksen-pucat"}`}>
      <div className="min-w-0">
        <p className="t-kecil text-teks-redup">Katering yang dipakai</p>
        <p className="font-semibold wrap-break-word">{dipakai?.vendor_nama ?? "Belum dipilih"}</p>
        <p className="t-kecil">
          {!dipakai
            ? "Agen tidak mengusulkan katering karena harganya belum cukup jelas. Pilih dulu sebelum menyetujui rencana."
            : dipakai.total === null
              ? null
              : `Total ${rupiahPenuh(dipakai.total)} untuk ${banding.jumlah_tamu} tamu${dipakai.status === "pasti" ? "" : ", belum pasti"}.`}
        </p>
      </div>
      <TautanTombol href="/penawaran" jenis={dipakai ? "garis" : "merek"} className="px-4 text-sm">
        {dipakai ? "Ganti katering" : "Pilih katering"}
      </TautanTombol>
    </div>
  );
}

function Terkunci() {
  const { data, sibuk, bukaVersiBaru } = useDataRencana();
  const router = useRouter();
  const r = data.rencana;
  const s = skenarioSepakat(r) ?? skenarioUsulan(r) ?? skenarioTarget(r);
  // rencana terkunci cukup menampilkan cicilan yang dibayar paling lama
  const cicilan = s ? barisCicilan(r.rencana_kpr, s).at(-1) : null;

  async function versiBaru() {
    if (await bukaVersiBaru()) router.push("/profil");
  }

  return (
    <>
      <Kepala judul="Rencana terkunci" />
      <IsiHalaman>
        <Muncul sebagai="section" className="relative h-[420px] overflow-hidden rounded-kartu bg-adegan-malam md:h-[540px]">
          <div className="absolute bottom-0 left-1/2 aspect-[1536/864] w-[768px] -translate-x-[70%] md:w-full md:-translate-x-1/2">
            <Ilustrasi nama="rumah" alt="Rumah dengan jendela menyala di malam hari" sizes="(min-width: 768px) 1248px, 768px" />
          </div>
          <div className="relative z-10 flex max-w-[560px] flex-col gap-2 p-5 md:p-12">
            <h2 className="t-h1 text-di-atas-band print:text-teks">Kalian sudah sepakat</h2>
            {!s ? null : (
              <p className="t-lead text-band-redup print:text-teks">
                Biaya pesta {rupiahSingkat(s.biaya_pesta)}, sisa dana {rupiahSingkat(s.sisa_dana)}.
              </p>
            )}
          </div>
        </Muncul>
        <div className="flex flex-col gap-4 lg:flex-row lg:gap-5">
          <Kartu judul="Isi rencana" className="lg:w-[61%] lg:shrink-0">
            {s ? (
              <>
                <BarisNilai label="Pilihan" nilai={s.label} />
                {data.banding?.vendor_terpilih ? <BarisNilai label="Katering" nilai={data.banding.vendor_terpilih} /> : null}
                <BarisNilai label="Biaya pesta" nilai={rupiahSingkat(s.biaya_pesta)} />
                {s.bulan_menunggu === null ? null : <BarisNilai label="Dana awal rumah siap" nilai={`${s.bulan_menunggu} bulan`} />}
                {cicilan ? <BarisNilai {...cicilan} /> : null}
              </>
            ) : null}
            {r.rencana_kpr && r.rencana_kpr.jenis !== "cash_keras" ? <BarisNilai label="Uang muka rumah" nilai={persenDariBp(r.rencana_kpr.uang_muka_bp)} /> : null}
          </Kartu>
          <Kartu judul="Persetujuan" tunda={0.08} className="flex-1">
            <DaftarSetuju objek="rencana_akhir" objekId={s?.id ?? null} />
            <TombolRingkasanKeluarga />
            <Tombol jenis="garis" penuh disabled={sibuk !== null} onClick={() => void versiBaru()}>
              Buat versi baru
            </Tombol>
          </Kartu>
        </div>
      </IsiHalaman>
    </>
  );
}
