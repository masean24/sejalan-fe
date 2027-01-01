"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { useDataRencana } from "@/data/rencana";
import type { OpsiVendor } from "@/data/tipe";
import { Pil } from "@/komponen/ui/Pil";
import { Tombol } from "@/komponen/ui/Tombol";
import { rupiahSingkat, tanggalPendek } from "@/lib/format";

/** Tamu diketik angka demi angka, jadi permintaannya menunggu sampai ketikannya berhenti. */
const JEDA_KETIK_MS = 300;

/**
 * Panel perkiraan harga sewa venue / gedung dari endpoint opsi-vendor backend.
 * Kota dan jumlah tamu mengikuti isian yang belum disimpan. Angka dana tetap dari rencana yang tersimpan.
 */
export function PerkiraanGedungPanel({
  kota,
  tamu,
  danaBelumDisimpan,
  mati,
  onPakai,
}: {
  kota: string;
  tamu: number;
  danaBelumDisimpan: boolean;
  mati: boolean;
  onPakai: (hargaMin: number) => void;
}) {
  const { data, ambilOpsiVendor } = useDataRencana();
  const [terbuka, setTerbuka] = useState(false);
  const [hasil, setHasil] = useState<{ kunci: string; opsi: OpsiVendor | null } | null>(null);
  // versi ikut menjadi kunci, karena tanda "Masuk kriteria" dihitung dari dana yang tersimpan
  const kunci = `${kota}|${tamu}|${data.rencana.versi}`;
  const memuat = terbuka && hasil?.kunci !== kunci;
  const opsi = hasil?.kunci === kunci ? hasil.opsi : null;

  useEffect(() => {
    if (!terbuka) return;
    let aktif = true;
    const jam = setTimeout(() => {
      void ambilOpsiVendor({ kategori: "gedung", jumlah_tamu: tamu, kota_kab: kota }).then((nilai) => {
        if (aktif) setHasil({ kunci, opsi: nilai });
      });
    }, JEDA_KETIK_MS);
    return () => {
      aktif = false;
      clearTimeout(jam);
    };
  }, [terbuka, kunci, kota, tamu, ambilOpsiVendor]);

  return (
    <div className="overflow-hidden rounded-kontrol border border-garis">
      <button
        type="button"
        aria-expanded={terbuka}
        onClick={() => setTerbuka((v) => !v)}
        className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-permukaan-2"
      >
        <span className="t-kecil font-semibold">Lihat perkiraan harga gedung di {kota}</span>
        <ChevronDown className={`size-4 shrink-0 transition-transform duration-200 ${terbuka ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {terbuka ? (
        <div className="flex flex-col gap-3 border-t border-garis p-4">
          {memuat ? (
            <p role="status" className="t-kecil denyut text-teks-redup">
              Mencari perkiraan harga gedung...
            </p>
          ) : !opsi ? (
            <p role="alert" className="t-kecil text-buruk">
              Perkiraan harga gedung belum bisa dimuat. Kamu tetap bisa mengisi angkanya sendiri.
            </p>
          ) : (
            <>
              {danaBelumDisimpan ? <p className="t-mini text-teks-redup">Tandanya memakai angka dana yang terakhir disimpan.</p> : null}
              {opsi.acuan_vendor_nyata.length === 0 ? (
                <p className="t-kecil text-teks-redup">Belum ada acuan harga gedung untuk lokasi ini.</p>
              ) : (
                <ul className="flex flex-col gap-2.5">
                  {opsi.acuan_vendor_nyata.map((item) => {
                    const nada = item.masuk_kriteria === true ? "aman" : item.masuk_kriteria === false ? "buruk" : "merek";
                    const labelStatus = item.masuk_kriteria === true ? "Masuk kriteria" : item.masuk_kriteria === false ? "Lewat anggaran" : "Belum dinilai";
                    const rentang =
                      item.harga_min === item.harga_maks
                        ? rupiahSingkat(item.harga_min)
                        : `${rupiahSingkat(item.harga_min)} – ${rupiahSingkat(item.harga_maks)}`;
                    return (
                      <li key={item.nama_item} className="flex flex-col gap-2 rounded-kontrol bg-permukaan-2 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="min-w-0 font-semibold wrap-break-word">{item.nama_item}</span>
                          <Pil nada={nada}>{labelStatus}</Pil>
                        </div>
                        <p className="t-kecil font-semibold tabular-nums">{rentang}</p>
                        <p className="t-mini text-teks-redup">{item.alasan_kriteria}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="t-mini text-teks-redup">
                            {item.sumber_url?.startsWith("https://") ? (
                              <a href={item.sumber_url} target="_blank" rel="noreferrer" className="font-semibold text-aksen-teks underline underline-offset-2">
                                Sumber
                              </a>
                            ) : (
                              "Data contoh"
                            )}
                            {item.diambil_pada ? ` · ${tanggalPendek(item.diambil_pada)}` : ""}
                          </span>
                          <Tombol jenis="garis" disabled={mati} onClick={() => onPakai(item.harga_min)} className="px-3 text-sm">
                            Pakai angka mulai
                          </Tombol>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
