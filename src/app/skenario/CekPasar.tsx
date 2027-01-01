"use client";

import { ExternalLink, Globe } from "lucide-react";
import { useState } from "react";
import { GalatApi } from "@/data/klien";
import { ambilKlien } from "@/data/rencana";
import type { HasilReferensi, TopikReferensi } from "@/data/tipe";
import { asalReferensi } from "@/data/turunan";
import { Kartu } from "@/komponen/ui/Kartu";
import { Pil } from "@/komponen/ui/Pil";
import { Tombol } from "@/komponen/ui/Tombol";
import { tanggalPendek } from "@/lib/format";

/** Kuerinya tetap dan hanya menyebut kota. Angka dan nama pasangan tidak pernah ikut dikirim ke mesin pencari. */
const pencarian = (kota: string): { label: string; kueri: string; topik: TopikReferensi; wilayah?: string }[] => [
  { label: "Cek promo KPR", kueri: "promo bunga KPR terbaru", topik: "bunga_kpr" },
  { label: "Cek harga vendor", kueri: `kisaran harga gedung dan katering pernikahan ${kota}`, topik: "vendor_pesta", wilayah: kota },
];

/** Harga pasar terbaru dari web, lengkap dengan alamat sumbernya. */
export function CekPasar({ kota }: { kota: string }) {
  const [dicari, setDicari] = useState<TopikReferensi | null>(null);
  const [hasil, setHasil] = useState<HasilReferensi | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  async function cari({ kueri, topik, wilayah }: ReturnType<typeof pencarian>[number]) {
    setDicari(topik);
    setHasil(null);
    setGalat(null);
    try {
      setHasil(await (await ambilKlien()).cariReferensi(kueri, topik, wilayah));
    } catch (e) {
      setGalat(e instanceof GalatApi ? e.message : "Pencarian belum berhasil. Coba lagi.");
    } finally {
      setDicari(null);
    }
  }

  return (
    <Kartu>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
        <div>
          <h2 className="t-h2 flex items-center gap-2">
            <Globe className="size-5 shrink-0 text-merek" aria-hidden />
            Harga pasar terbaru
          </h2>
          <p className="t-kecil text-teks-redup">Agen mencarinya di web dan menunjukkan sumbernya.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          {pencarian(kota).map((p) => (
            <Tombol key={p.topik} jenis="garis" disabled={dicari !== null} onClick={() => void cari(p)} className="px-4 text-sm max-md:flex-1">
              {dicari === p.topik ? "Mencari..." : p.label}
            </Tombol>
          ))}
        </div>
      </div>
      {/* pembaca layar cukup diberi tahu hasilnya ada, supaya daftar panjangnya tidak dibacakan sekaligus */}
      <p role="status" className={dicari ? "denyut text-teks-redup" : "sr-only"}>
        {dicari ? "Mencari di web. Biasanya beberapa detik." : hasil ? "Hasil pencarian sudah tampil." : ""}
      </p>
      {hasil ? <Hasil hasil={hasil} /> : null}
      {galat ? (
        <p role="alert" className="rounded-kontrol bg-buruk-pucat p-3.5">
          {galat}
        </p>
      ) : null}
    </Kartu>
  );
}

/** Nama bank atau situs ditulis di depan titik dua, jadi ditebalkan supaya daftarnya cepat dipindai. */
function Butir({ teks }: { teks: string }) {
  const batas = teks.indexOf(": ");
  if (batas < 1 || batas > 90) return teks;
  return (
    <>
      <strong className="font-semibold">{teks.slice(0, batas)}</strong>
      {teks.slice(batas)}
    </>
  );
}

/** Ringkasan dari backend ditulis per baris: kalimat pembuka, lalu butir berawalan "- ". */
function Hasil({ hasil }: { hasil: HasilReferensi }) {
  const baris = hasil.ringkasan.split("\n").map((t) => t.replaceAll("**", "").trim()).filter(Boolean);
  const butir = baris.filter((t) => t.startsWith("- ")).map((t) => t.slice(2));
  const kalimat = baris.filter((t) => !t.startsWith("- "));
  const sumber = hasil.sumber.filter((s) => s.url.startsWith("https://"));
  const asal = asalReferensi(hasil);
  return (
    <div className="flex flex-col gap-3.5 border-t border-garis pt-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Pil nada={asal.dariWeb ? "aman" : "merek"}>{asal.label}</Pil>
        <span className="t-kecil text-teks-redup">{tanggalPendek(hasil.diambil_pada)}</span>
      </div>
      {kalimat[0] ? <p>{kalimat[0]}</p> : null}
      {butir.length ? (
        <div role="region" aria-label="Isi temuan" tabIndex={0} className="max-h-72 overflow-y-auto rounded-kontrol bg-permukaan-2 p-4">
          <ul className="t-kecil flex flex-col gap-2.5">
            {butir.map((t) => (
              <li key={t} className="wrap-anywhere">
                <Butir teks={t} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {kalimat.slice(1).map((t) => (
        <p key={t} className="t-kecil text-teks-redup">
          {t}
        </p>
      ))}
      {sumber.length ? (
        <ul aria-label="Sumber" className="flex flex-wrap gap-x-4 gap-y-1">
          {sumber.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer" className="t-mini inline-flex min-h-6 items-center gap-1 font-semibold text-aksen-teks underline underline-offset-2">
                <span className="sr-only">{s.judul}, </span>
                {s.domain}
                <ExternalLink className="size-3 shrink-0" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
