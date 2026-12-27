"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAgenOtomatis, useDataRencana, usePantau } from "@/data/rencana";
import type { OpsiVendor, PesanVendor } from "@/data/tipe";
import { ditujuPesan, emailBelumSampai, pesanAktif, setujuBerdua, sudahSampai, susunThread } from "@/data/turunan";
import { AgenGagal } from "@/komponen/kerangka/AgenGagal";
import { useKabarAgen } from "@/komponen/kerangka/AgenBerjalan";
import { AktivitasAgen } from "@/komponen/kerangka/AktivitasAgen";
import { IsiHalaman, KepalaHalaman } from "@/komponen/kerangka/KepalaHalaman";
import { PerluRencana } from "@/komponen/kerangka/PerluRencana";
import { Kartu } from "@/komponen/ui/Kartu";
import { Pil } from "@/komponen/ui/Pil";
import { TautanTombol, Tombol } from "@/komponen/ui/Tombol";
import { jamWib } from "@/lib/format";
import { KartuDraf } from "./KartuDraf";
import { KartuKelompok, PilihOpsiVendor } from "./KartuKelompok";
import { KartuLanjut, KartuPortal, KartuTahap } from "./PanelPutaran";
import { BatasPutaran, DaftarPercakapan, Menunggu, NAMA_SALURAN } from "./Percakapan";

export function IsiPesan() {
  return (
    <PerluRencana judul="Pesan vendor" kembali="/skenario" tema="pesan">
      <Muatan />
    </PerluRencana>
  );
}

function Muatan() {
  const { data, galatAgen, agenTerputus, modeNyata, sibuk, infoPortal, emailGagal, skorTransparansi, segarkan, ambilOpsiVendor } = useDataRencana();
  const { kalimat } = useKabarAgen("tulis");
  const r = data.rencana;
  const pesan = pesanAktif(r);
  const draf = pesan?.status === "draf" ? pesan : undefined;
  const thread = susunThread(r, data.penawaran);
  const balasan = thread.findLast((b) => b.jenis === "masuk");

  const menunggu = r.status === "MENUNGGU_BALASAN";
  const memeriksa = r.status === "MEMERIKSA_BIAYA";
  // versi bisa naik setelah batas pesta disetujui, jadi izinnya diperiksa lagi untuk versi ini
  const boleh = draf !== undefined || sudahSampai(r, "MENUNGGU_BALASAN") || (sudahSampai(r, "MENYUSUN_PESAN") && setujuBerdua(r, "batas_pesta"));
  // draf lama sedang ditarik untuk diganti pertanyaan baru
  const menggantiDraf = sibuk === "agen" && r.status === "MENUNGGU_IZIN_KIRIM";
  const menulis = boleh && (r.status === "MENYUSUN_PESAN" || menggantiDraf);

  const [hasilOpsi, setHasilOpsi] = useState<{ kunci: string; nilai: OpsiVendor | null }>({ kunci: "", nilai: null });
  const kunciOpsi = `${r.id}-${r.versi}-${r.kota_kab}-${r.target_tamu}`;
  useEffect(() => {
    if (!menulis || galatAgen) return;
    let aktif = true;
    void ambilOpsiVendor().then((nilai) => {
      if (aktif) setHasilOpsi({ kunci: kunciOpsi, nilai });
    });
    return () => {
      aktif = false;
    };
  }, [menulis, galatAgen, kunciOpsi, ambilOpsiVendor]);

  const memuatOpsi = menulis && sibuk !== "agen" && !galatAgen && hasilOpsi.kunci !== kunciOpsi;
  const opsi = hasilOpsi.kunci === kunciOpsi ? hasilOpsi.nilai : null;
  const adaOpsi = opsi !== null && (opsi.kandidat_simulasi.length > 0 || opsi.acuan_vendor_nyata.length > 0 || modeNyata);
  const pilihSendiri = menulis && adaOpsi;
  const memilih = pilihSendiri && sibuk !== "agen" && !galatAgen;
  useAgenOtomatis((menulis && !memuatOpsi && !pilihSendiri) || memeriksa);
  usePantau(pilihSendiri && galatAgen !== null && agenTerputus);
  // Mode Nyata sudah dipantau oleh PerluRencana
  usePantau(menunggu && !modeNyata);

  const putaran = draf?.putaran ?? pesan?.putaran ?? 1;
  const siapDraf = draf !== undefined && !menulis;
  const selesai = boleh && !menulis && !siapDraf && !menunggu && !memeriksa;
  const tahap = menulis ? 0 : siapDraf ? (sibuk === "kirim" || setujuBerdua(r, "pesan_vendor", ditujuPesan(draf)) ? 2 : 1) : menunggu ? 2 : memeriksa ? 3 : 4;

  // gulir ke giliran terbaru hanya bila percakapan bertambah, bukan saat halaman dibuka
  const daftar = useRef<HTMLOListElement>(null);
  const adaPercakapan = thread.length > 0 || sibuk === "kirim";
  const tanda = `${thread.length}-${tahap}-${sibuk === "kirim" || sibuk === "nego"}`;
  const tandaLama = useRef(tanda);
  useEffect(() => {
    if (tandaLama.current === tanda) return;
    tandaLama.current = tanda;
    if (adaPercakapan) daftar.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [tanda, adaPercakapan]);

  let judul = "Baca dulu, baru kirim";
  if (memilih) judul = "Pilih opsi vendor";
  else if (menunggu) judul = "Menunggu balasan vendor";
  else if (memeriksa || selesai) judul = "Vendor sudah membalas";

  const saluran = pesan?.saluran ?? "simulasi";
  const lewatEmail = saluran === "email_resend";
  const waktuKirim = pesan?.dikirim_pada;
  // kabar dari pengiriman barusan, atau dari data tersimpan bila halaman dimuat ulang atau dibuka di perangkat pasangan
  const belumSampai = (p: PesanVendor) => emailGagal?.pesanId === p.id || emailBelumSampai(p, data.dimuat);
  const gagalEmail = menunggu && pesan !== undefined && belumSampai(pesan);

  return (
    <>
      <KepalaHalaman
        judul={judul}
        kembali="/skenario"
        tema="pesan"
        pil={
          <>
            <Pil nada="merek">{NAMA_SALURAN[saluran]}</Pil>
            <AktivitasAgen />
          </>
        }
      />
      <IsiHalaman>
        {boleh ? null : <BelumBoleh />}
        {boleh || thread.length ? (
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-5">
            <Kartu className="min-w-0 lg:flex-1">
              <DaftarPercakapan acuan={daftar} baris={thread} cek={{ memeriksa: memeriksa && !galatAgen, skor: selesai && !data.banding ? skorTransparansi : null }} emailGagal={belumSampai}>
                {(menulis || siapDraf) && putaran !== thread.at(-1)?.putaran ? <BatasPutaran putaran={putaran} /> : null}
                {memilih && opsi ? <PilihOpsiVendor key={kunciOpsi} opsi={opsi} /> : null}
                {(menulis && !memilih && !galatAgen) || sibuk === "nego" ? (
                  <Menunggu dari="kami" nama="Agen Sejalan">
                    {sibuk === "nego" ? "Agen menulis tawaran berikutnya" : memuatOpsi ? `Mencari opsi vendor di ${r.kota_kab}` : kalimat}
                  </Menunggu>
                ) : null}
                {!siapDraf ? null : draf.kelompok_id ? <KartuKelompok key={draf.kelompok_id} kelompokId={draf.kelompok_id} /> : <KartuDraf key={draf.id} pesan={draf} />}
                {menunggu && !gagalEmail ? (
                  <Menunggu nama={pesan?.vendor_nama_bebas ?? "Vendor"}>
                    <p className="font-semibold">{lewatEmail ? "Email" : "Pesan"} sudah terkirim, menunggu balasan vendor</p>
                    <p className="t-kecil text-teks-redup">
                      {NAMA_SALURAN[saluran]}
                      {waktuKirim ? `, dikirim ${jamWib(waktuKirim)}` : ""}. Balasan muncul di sini tanpa memuat ulang.
                    </p>
                  </Menunggu>
                ) : null}
              </DaftarPercakapan>
              {gagalEmail ? (
                <p role="alert" className="flex gap-3 rounded-kontrol bg-buruk-pucat p-3.5">
                  <TriangleAlert className="mt-0.5 size-5 shrink-0 text-buruk" aria-hidden />
                  Email belum sampai ke vendor karena server gagal mengirimnya. Buat kode portal vendor di halaman ini, lalu kirim tautannya ke vendor sendiri.
                </p>
              ) : null}
            </Kartu>

            {boleh ? (
              <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:w-[360px] lg:shrink-0 lg:gap-5">
                {galatAgen && (menulis || memeriksa) ? <AgenGagal /> : <KartuTahap putaran={putaran} tahap={tahap} />}
                {selesai ? <KartuLanjut pesan={pesan} penawaranId={balasan?.penawaran?.id} /> : null}
                {menunggu ? (
                  <Tombol jenis="garis" penuh disabled={sibuk !== null} onClick={() => void segarkan()}>
                    {sibuk === "segarkan" ? "Mengecek..." : "Cek balasan sekarang"}
                  </Tombol>
                ) : null}
                {menunggu || (infoPortal && saluran === "portal_vendor") ? <KartuPortal pernahDibuat={saluran === "portal_vendor"} /> : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </IsiHalaman>
    </>
  );
}

function BelumBoleh() {
  return (
    <Kartu className="items-start">
      <div>
        <h2 className="t-h2">Sepakati batas pesta dulu</h2>
        <p className="text-teks-redup">Agen baru boleh menyusun pesan ke vendor setelah kalian berdua setuju dengan besar pestanya.</p>
      </div>
      <TautanTombol href="/skenario">Buka skenario</TautanTombol>
    </Kartu>
  );
}
