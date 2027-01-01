"use client";

import { MessageSquare, Repeat2, ShieldCheck, TriangleAlert } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAgenOtomatis, useDataRencana } from "@/data/rencana";
import type { Penawaran } from "@/data/tipe";
import { balasanDihitung, biayaBerlaku, biayaTambahanAktif, labelNilaiBiaya, namaBiaya, skenarioTarget, skenarioUsulan, sudahSampai } from "@/data/turunan";
import { Ilustrasi } from "@/komponen/beranda/bagian";
import { AgenGagal } from "@/komponen/kerangka/AgenGagal";
import { AgenBekerja } from "@/komponen/kerangka/AgenBerjalan";
import { AktivitasAgen } from "@/komponen/kerangka/AktivitasAgen";
import { IsiHalaman, KepalaHalaman } from "@/komponen/kerangka/KepalaHalaman";
import { DaftarAksiDisarankan, TimelineKoreksiMandiri } from "@/komponen/kerangka/LiveAgenPanel";
import { PerluRencana } from "@/komponen/kerangka/PerluRencana";
import { BarisNilai, Garis, Kartu } from "@/komponen/ui/Kartu";
import { Muncul } from "@/komponen/ui/Muncul";
import { Pil } from "@/komponen/ui/Pil";
import { Tab, panelTab } from "@/komponen/ui/Tab";
import { TautanTombol, Tombol } from "@/komponen/ui/Tombol";
import { TombolSalin } from "@/komponen/ui/TombolSalin";
import { rupiahSingkat } from "@/lib/format";
import { BandingkanVendor, KalimatBalasan } from "./BandingkanVendor";
import { TotalKatering } from "./TotalKatering";

const TAB = [
  { nilai: "vendor", label: "Balasan vendor" },
  { nilai: "banding", label: "Bandingkan vendor" },
] as const;

const LABEL_SUMBER: Record<Penawaran["sumber"], string> = {
  portal_vendor: "Portal vendor",
  email_resend: "Email vendor",
  simulasi: "Vendor simulasi",
  manual: "Chat tempelan",
};

export function IsiPenawaran() {
  return (
    <PerluRencana judul="Penawaran" kembali="/pesan" tema="penawaran">
      <Muatan />
    </PerluRencana>
  );
}

function Muatan() {
  const { data, galatAgen } = useDataRencana();
  // tautan dari beranda langsung membuka perbandingan, sampai pengguna memilih tab sendiri
  const lewatTautan = useSearchParams().has("bandingkan");
  const [pilihanTab, setTab] = useState<(typeof TAB)[number]["nilai"] | null>(null);
  const tab = pilihanTab ?? (lewatTautan ? "banding" : "vendor");
  const r = data.rencana;
  const giliranAgen = r.status === "MEMERIKSA_BIAYA";
  useAgenOtomatis(giliranAgen);

  const target = skenarioTarget(r);
  const tambahan = target?.detail_hitung.biaya_tambahan ?? 0;
  const balasan = balasanDihitung(data.penawaran);
  const penawaran: Penawaran | undefined = balasan[0];
  const siap = sudahSampai(r, "MENUNGGU_KUNCI") && penawaran !== undefined;

  let judul = "Belum ada penawaran";
  if (tab === "banding") judul = "Bandingkan vendor";
  else if (giliranAgen) judul = galatAgen ? "Balasan belum terbaca" : "Memeriksa biaya vendor";
  else if (siap && data.banding) judul = "Total sebenarnya tiap katering";
  else if (siap) judul = tambahan > 0 ? `Ada ${rupiahSingkat(tambahan)} di luar brosur` : "Tidak ada biaya di luar brosur";

  let isi;
  if (tab === "banding") isi = <BandingkanVendor />;
  else if (giliranAgen) isi = galatAgen ? <AgenGagal /> : <AgenBekerja kerja="periksa" tema="penawaran" />;
  else if (siap)
    isi = (
      <>
        {data.banding ? <TotalKatering banding={data.banding} /> : null}
        <Balasan balasan={balasan} penawaran={penawaran} onBandingkan={() => setTab("banding")} />
      </>
    );
  else isi = <Kosong onBandingkan={() => setTab("banding")} />;

  return (
    <>
      <KepalaHalaman
        judul={judul}
        kembali="/pesan"
        tema="penawaran"
        pil={
          <>
            <Pil nada="merek">{tab === "banding" ? LABEL_SUMBER.manual : penawaran ? LABEL_SUMBER[penawaran.sumber] : "Vendor"}</Pil>
            <AktivitasAgen />
          </>
        }
      />
      <IsiHalaman>
        <Tab label="Sumber penawaran" pilihan={TAB} nilai={tab} onUbah={setTab} panel="isi-penawaran" className="max-w-[460px]" />
        <div {...panelTab("isi-penawaran", tab)} className="flex min-w-0 flex-col gap-4 md:gap-7">
          {isi}
        </div>
      </IsiHalaman>
    </>
  );
}

/** `balasan` berisi semua balasan yang dihitung, `penawaran` yang terbaru di antaranya. */
function Balasan({ balasan, penawaran, onBandingkan }: { balasan: Penawaran[]; penawaran: Penawaran; onBandingkan: () => void }) {
  const { data, contoh, sibuk, aksiDisarankan, jejakKoreksi, skorTransparansi, drafBalasanWa, buatDrafNego } = useDataRencana();
  const router = useRouter();

  const target = skenarioTarget(data.rencana);
  const usulan = skenarioUsulan(data.rencana);
  if (!target) return <Kosong onBandingkan={onBandingkan} />;
  const h = target.detail_hitung;
  const lewat = h.lewat_batas_tunggu || !h.sanggup_dibayar;
  const adaUsulan = usulan !== undefined && usulan.id !== target.id;
  const tambahanTampil = biayaTambahanAktif(balasan);
  // saran lain ada di Skenario dan panel agen. Yang ini berasal dari penawaran yang sedang dibaca.
  const saranGedung = aksiDisarankan.filter((a) => a.id === "terapkan_biaya_gedung_penawaran");
  const nadaSkor =
    !skorTransparansi ? "aman" : skorTransparansi.skor >= 75 ? "aman" : skorTransparansi.skor >= 45 ? "perhatian" : "buruk";

  async function negoLanjutan() {
    const saluran = penawaran.sumber === "manual" ? "portal_vendor" : penawaran.sumber;
    const ok = await buatDrafNego({ penawaran_id: penawaran.id, nada: "sopan_tegas", saluran, catatan_tambahan: data.banding?.draf_tawaran ?? undefined });
    if (ok) router.push("/pesan");
  }

  return (
    <>
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-5">
        <Kartu className="lg:w-[56%] lg:shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-merek-pucat text-merek">
                <MessageSquare className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="t-h2">{penawaran.vendor_nama}</h2>
                <span className="t-mini text-teks-redup">Sumber: {LABEL_SUMBER[penawaran.sumber]}</span>
              </div>
            </div>
            {skorTransparansi ? (
              <Pil nada={nadaSkor}>Transparansi {skorTransparansi.skor}/100</Pil>
            ) : (
              <Pil nada="aman">Dibaca sebagai data</Pil>
            )}
          </div>
          {skorTransparansi?.tingkat_risiko === "bahaya_injeksi" ? (
            <p className="t-kecil flex items-start gap-2.5 rounded-kontrol bg-buruk-pucat p-3.5 text-buruk">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
              Pesan vendor ini berisi perintah tersembunyi untuk agen. Perintahnya diabaikan dan semua biaya tetap diperiksa.
            </p>
          ) : null}
          {balasan.length > 1 ? (
            <p className="t-kecil text-teks-redup">
              Vendor membalas {balasan.length} kali. Semuanya dihitung, angka terbaru menggantikan yang lama, dan biaya yang digratiskan tidak dihitung.
            </p>
          ) : null}
          {balasan.toReversed().map((b) => (
            <KalimatBalasan key={b.id} isi={b.isi_asli} biaya={biayaBerlaku(b)} />
          ))}
          <div className="flex flex-wrap gap-2.5 border-t border-garis pt-3">
            {!contoh && data.rencana.status !== "TERKUNCI" ? (
              <Tombol jenis="merek" disabled={sibuk !== null} onClick={() => void negoLanjutan()} className="px-4 text-sm">
                <Repeat2 className="size-4" aria-hidden />
                {sibuk === "nego" ? "Menyusun draf..." : "Susun balasan nego"}
              </Tombol>
            ) : null}
            {drafBalasanWa ? (
              <TombolSalin teks={drafBalasanWa} label="Salin balasan untuk vendor" className="px-4 text-sm" />
            ) : null}
          </div>
        </Kartu>
        <Kartu tunda={0.08} className="flex-1">
          <div>
            <p className="text-teks-redup">Biaya sebenarnya untuk {target.jumlah_tamu} tamu</p>
            <p className="t-angka">{rupiahSingkat(target.biaya_pesta)}</p>
          </div>
          <div className="flex flex-col gap-3.5">
            <BarisNilai label="Harga brosur" nilai={rupiahSingkat(h.biaya_brosur)} />
            {tambahanTampil.length ? (
              <>
                <Garis />
                {tambahanTampil.map((b) => (
                  <BarisNilai key={b.id} label={namaBiaya(b.jenis)} nilai={labelNilaiBiaya(b.nilai)} nada="tambahan" />
                ))}
              </>
            ) : null}
          </div>
          <p className={`t-kecil rounded-kontrol p-3.5 ${lewat ? "bg-buruk-pucat" : "bg-aman-pucat"}`}>{h.dampak_kausal.ringkasan}</p>
          {skorTransparansi?.pertanyaan_wajib.length ? (
            <div className="flex flex-col gap-1.5 rounded-kontrol bg-permukaan-2 p-3.5">
              <p className="t-kecil flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="size-4 text-merek" aria-hidden />
                Wajib ditanyakan tertulis ke vendor:
              </p>
              <ul className="t-mini flex flex-col gap-1 text-teks-redup">
                {skorTransparansi.pertanyaan_wajib.slice(0, 3).map((q) => (
                  <li key={q}>• {q}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </Kartu>
      </div>

      {saranGedung.length ? (
        <Kartu judul="Sewa gedungnya berbeda dengan rencana kalian">
          <DaftarAksiDisarankan aksi={saranGedung} />
        </Kartu>
      ) : null}

      {jejakKoreksi.length ? <TimelineKoreksiMandiri jejak={jejakKoreksi} /> : null}

      <Muncul sebagai="section" className="flex flex-col gap-4 rounded-kartu bg-band p-5 text-di-atas-band md:flex-row md:items-center md:gap-8 md:p-9">
        <div className="flex-1">
          <h2 className="t-h2">{!usulan ? "Belum ada pilihan yang memenuhi semua batas" : adaUsulan ? usulan.label : `${target.label} tetap aman`}</h2>
          <p className="text-band-redup">{usulan ? `Masih sesuai semua batas yang kalian isi. Sisa dana ${rupiahSingkat(usulan.sisa_dana)}.` : "Kurangi tamu atau biaya di Profil, lalu agen menghitung ulang."}</p>
        </div>
        {!usulan ? null : (
          <p className="flex flex-wrap items-baseline gap-x-3.5">
            {adaUsulan ? <span className="t-h3 text-band-redup whitespace-nowrap line-through">{rupiahSingkat(target.biaya_pesta)}</span> : null}
            <span className="t-h1 md:whitespace-nowrap">{rupiahSingkat(usulan.biaya_pesta)}</span>
          </p>
        )}
        {usulan ? <Tombol onClick={() => router.push("/persetujuan")}>Lihat usulan</Tombol> : <Tombol onClick={() => router.push("/profil")}>Ubah syarat</Tombol>}
      </Muncul>
    </>
  );
}

function Kosong({ onBandingkan }: { onBandingkan: () => void }) {
  return (
    <Muncul sebagai="section" className="relative flex min-h-[560px] flex-col overflow-hidden rounded-kartu bg-adegan-amplop md:min-h-[520px] md:justify-center">
      <div className="absolute bottom-5 left-1/2 aspect-[860/655] w-[min(430px,112%)] -translate-x-1/2 md:right-5 md:bottom-auto md:left-auto md:w-[min(619px,52%)] md:translate-x-0">
        <Ilustrasi nama="amplop" alt="" sizes="(min-width: 768px) 619px, 430px" />
      </div>
      <div className="relative z-10 flex max-w-[440px] flex-col gap-4 p-5 md:ml-12 md:gap-5 md:p-0">
        <h2 className="t-h1 text-tinta-adegan">Amplopnya masih kosong</h2>
        <p className="t-lead text-tinta-adegan">Kirim pesan ke vendor untuk melihat harga lengkapnya.</p>
        <div className="flex flex-wrap gap-3">
          <TautanTombol href="/pesan" jenis="merek">
            Buka pesan vendor
          </TautanTombol>
          <Tombol jenis="garis" onClick={onBandingkan}>
            Bandingkan vendor
          </Tombol>
        </div>
      </div>
    </Muncul>
  );
}
