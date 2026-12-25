"use client";

import { Check, HeartHandshake, Lock } from "lucide-react";
import { useState } from "react";
import { barisMasukan, periksaMasukan } from "@/data/isian-profil";
import { GalatApi } from "@/data/klien";
import { ambilKlien } from "@/data/rencana";
import { IsiHalaman, KepalaHalaman } from "@/komponen/kerangka/KepalaHalaman";
import { IsianTeks } from "@/komponen/ui/Isian";
import { Kartu } from "@/komponen/ui/Kartu";
import { Pil } from "@/komponen/ui/Pil";
import { TautanTombol, Tombol } from "@/komponen/ui/Tombol";
import { lupakanKodeTautan, useKodeTautan } from "@/lib/kode-tautan";

export function IsiKeluarga() {
  const kodeTautan = useKodeTautan("keluarga");
  const [kode, setKode] = useState(kodeTautan);
  const [wajib, setWajib] = useState("");
  const [bisaDitawar, setBisaDitawar] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  // kode dari tautan bisa salah atau terpotong, jadi harus bisa diperbaiki
  const [perbaikiKode, setPerbaikiKode] = useState(kodeTautan.trim().length < 16);
  const [terkirim, setTerkirim] = useState<string | null>(null);

  async function kirim() {
    if (kode.trim().length < 16 || memuat) return;
    const masukan = { wajib: barisMasukan(wajib), bisa_ditawar: barisMasukan(bisaDitawar) };
    const kurang = periksaMasukan(masukan);
    if (kurang.length) return setGalat(kurang.join(" "));
    setMemuat(true);
    setGalat(null);
    try {
      const klien = await ambilKlien();
      const res = await klien.kirimMasukanKeluarga(kode.trim(), masukan.wajib, masukan.bisa_ditawar);
      lupakanKodeTautan("keluarga");
      setTerkirim(res.nama);
    } catch (e) {
      if (e instanceof GalatApi && [401, 403, 404, 410].includes(e.status)) setPerbaikiKode(true);
      setGalat(e instanceof GalatApi ? e.message : "Masukan gagal dikirim. Pastikan tautan masih berlaku.");
    } finally {
      setMemuat(false);
    }
  }

  return (
    <>
      <KepalaHalaman judul="Masukan keluarga" kembali="/" tema="keluarga" pil={<Pil nada="merek">Tanpa perlu login</Pil>} />
      <IsiHalaman>
        {terkirim ? (
          <Kartu>
            <div className="flex items-center gap-3">
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-aman-pucat text-aman">
                <Check className="size-6" strokeWidth={2.5} aria-hidden />
              </span>
              <div>
                <h2 className="t-h2">Terima kasih, {terkirim}!</h2>
                <p className="t-kecil text-teks-redup">Masukan dari keluarga sudah masuk ke rencana pasangan.</p>
              </div>
            </div>
            <p className="t-kecil rounded-kontrol bg-permukaan-2 p-3.5 text-teks-redup">
              Agen Sejalan akan menjaga syarat wajib keluarga dalam menyusun pilihan pesta yang tetap ramah terhadap rencana rumah pasangan.
            </p>
            <div className="md:w-[280px]">
              <TautanTombol href="/" jenis="garis" penuh>
                Kembali ke beranda
              </TautanTombol>
            </div>
          </Kartu>
        ) : (
          <Kartu>
            <div className="flex items-center gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-merek-pucat text-merek">
                <HeartHandshake className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="t-h2">Titip harapan keluarga</h2>
                <p className="t-kecil text-teks-redup">Tulis hal yang penting bagi keluarga agar pasangan bisa menyepakati pesta yang adil.</p>
              </div>
            </div>

            {perbaikiKode ? <IsianTeks label="Kode tautan keluarga" maks={128} nilai={kode} onUbah={setKode} disabled={memuat} /> : null}

            <div className="grid gap-4 md:grid-cols-2 md:gap-5">
              <IsianTeks
                label="Hal yang wajib ada (satu per baris)"
                baris={4}
                maks={1000}
                nilai={wajib}
                onUbah={setWajib}
                disabled={memuat}
                contoh={"Akad di masjid keluarga\nKeluarga besar dari kampung halaman diundang"}
              />
              <IsianTeks
                label="Hal yang masih bisa ditawar (satu per baris)"
                baris={4}
                maks={1000}
                nilai={bisaDitawar}
                onUbah={setBisaDitawar}
                disabled={memuat}
                contoh={"Dekorasi pelaminan sederhana\nHiburan organ tunggal"}
              />
            </div>

            <p className="t-kecil text-teks-redup">Masukan hanya bisa dikirim sekali. Periksa lagi isinya sebelum mengirim.</p>

            {galat ? (
              <p role="alert" className="t-kecil rounded-kontrol bg-buruk-pucat p-3.5 text-buruk">
                {galat}
              </p>
            ) : null}

            <div className="flex flex-col gap-4 md:flex-row md:items-center">
              <p className="t-kecil flex flex-1 items-center gap-2.5 rounded-kontrol bg-aman-pucat p-3.5">
                <Lock className="size-4 shrink-0 text-aman" aria-hidden />
                Keluarga memberi masukan prioritas, sementara batas dana pribadi dan persetujuan akhir tetap dipegang kedua calon pengantin.
              </p>

              <div className="md:w-[280px]">
                <Tombol penuh disabled={memuat || kode.trim().length < 16 || (!wajib.trim() && !bisaDitawar.trim())} onClick={() => void kirim()}>
                  {memuat ? "Mengirim masukan..." : "Kirim masukan ke pasangan"}
                </Tombol>
              </div>
            </div>
          </Kartu>
        )}
      </IsiHalaman>
    </>
  );
}
