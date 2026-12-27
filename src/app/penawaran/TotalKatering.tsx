"use client";

import { ExternalLink, Sparkles } from "lucide-react";
import { useState } from "react";
import { useDataRencana } from "@/data/rencana";
import type { AcuanHargaKatering, KateringDibandingkan, PerbandinganKatering, StatusKatering } from "@/data/tipe";
import { BarisNilai, Garis, Kartu } from "@/komponen/ui/Kartu";
import { Pil } from "@/komponen/ui/Pil";
import { Tombol } from "@/komponen/ui/Tombol";
import { rupiahPenuh, tanggalPendek } from "@/lib/format";

const LABEL_STATUS: Record<StatusKatering, { teks: string; nada: "aman" | "perhatian" | "buruk" }> = {
  pasti: { teks: "Harga lengkap", nada: "aman" },
  belum_pasti: { teks: "Belum pasti", nada: "perhatian" },
  mencurigakan: { teks: "Berisi perintah untuk agen", nada: "buruk" },
  tanpa_harga: { teks: "Harga belum ditulis", nada: "perhatian" },
  penuh: { teks: "Jadwal penuh", nada: "buruk" },
};

/**
 * Balasan beberapa katering simulasi yang ditanyai bersama. Angka, urutan, dan usulannya dari backend.
 * Berbeda dari `BandingkanVendor`, yang membandingkan chat vendor tempelan pengguna.
 */
export function TotalKatering({ banding }: { banding: PerbandinganKatering }) {
  const { data, sibuk, pilihKatering } = useDataRencana();
  const [kabar, setKabar] = useState<string | null>(null);
  const bisaGanti = data.rencana.status === "MENUNGGU_KUNCI";

  async function pakai(v: KateringDibandingkan) {
    setKabar(null);
    const batal = await pilihKatering(v.pesan_id);
    if (batal === null) return;
    setKabar(`Hitungan sekarang memakai ${v.vendor_nama}.${batal > 0 ? " Persetujuan rencana akhir sebelumnya batal, jadi setujui lagi di halaman Setujui." : ""}`);
  }

  return (
    <>
      <Kartu>
        <div className="flex items-start gap-3">
          <Sparkles className="mt-1 size-5 shrink-0 text-merek" aria-hidden />
          <div className="min-w-0 max-w-[860px]">
            <h2 className="t-h2">{banding.vendor_diusulkan ? `Agen mengusulkan ${banding.vendor_diusulkan}` : "Agen belum bisa mengusulkan katering"}</h2>
            <p className="mt-1 text-teks-redup">{banding.alasan_usulan}</p>
          </div>
        </div>
        {bisaGanti && banding.vendor_terpilih === null ? (
          <p className="rounded-kontrol bg-aksen-pucat p-3.5">Pilih katering yang mau dipakai. Rencana akhir baru bisa disetujui setelah itu.</p>
        ) : null}
        <p role="status" className={kabar ? "rounded-kontrol bg-aman-pucat p-3.5" : "sr-only"}>
          {kabar}
        </p>
        <ul aria-label="Total tiap katering" className={`grid gap-4 md:grid-cols-2 ${banding.daftar.length > 2 ? "xl:grid-cols-3" : ""}`}>
          {banding.daftar.map((v) => (
            <KartuKatering key={v.pesan_id} v={v} tamu={banding.jumlah_tamu} bisaGanti={bisaGanti} mati={sibuk !== null} menyimpan={sibuk === "katering"} onPakai={() => void pakai(v)} />
          ))}
        </ul>
        <p className="t-kecil text-teks-redup">Semua katering di atas vendor simulasi. Total hanya memuat biaya yang ditulis angkanya.</p>
      </Kartu>
      {banding.acuan_harga ? <AcuanHarga acuan={banding.acuan_harga} /> : null}
    </>
  );
}

function KartuKatering({ v, tamu, bisaGanti, mati, menyimpan, onPakai }: { v: KateringDibandingkan; tamu: number; bisaGanti: boolean; mati: boolean; menyimpan: boolean; onPakai: () => void }) {
  const status = LABEL_STATUS[v.status];
  const tulisan = menyimpan ? "Menghitung ulang..." : v.bisa_dipilih ? "Pakai katering ini" : "Belum bisa dipilih";
  return (
    <li className={`flex flex-col gap-3.5 rounded-kartu p-[18px] ${v.terpilih ? "border-2 border-aman bg-aman-pucat" : "border border-garis bg-permukaan-2"}`}>
      <h3 className="t-h3 wrap-break-word">{v.vendor_nama}</h3>
      <div className="flex flex-wrap gap-2">
        {v.terpilih ? <Pil nada="terbaik">Dipakai</Pil> : null}
        {v.diusulkan ? <Pil nada="merek">Usulan agen</Pil> : null}
        <Pil nada={status.nada}>{status.teks}</Pil>
      </div>
      <div>
        <p className="t-kecil text-teks-redup">Total untuk {tamu} tamu</p>
        <p>
          <span className={`${v.total === null ? "t-h3" : "t-h1"} tabular-nums`}>{v.total === null ? "Belum diketahui" : rupiahPenuh(v.total)}</span>
          {v.total !== null && v.status !== "pasti" ? <span className="font-semibold whitespace-nowrap"> belum pasti</span> : null}
        </p>
      </div>
      {v.harga_paket === null ? null : (
        <div className="flex flex-col gap-2">
          <BarisNilai label="Harga paket" nilai={rupiahPenuh(v.harga_paket)} />
          {v.harga_per_tamu === null ? null : <BarisNilai label="Per tamu" nilai={rupiahPenuh(v.harga_per_tamu)} />}
          <BarisNilai
            label="Di luar harga paket"
            nilai={v.biaya_tambahan > 0 ? rupiahPenuh(v.biaya_tambahan) : v.belum_jelas.length ? "Belum ada angkanya" : "Tidak ada"}
            nada={v.biaya_tambahan > 0 ? "tambahan" : "biasa"}
          />
        </div>
      )}
      {v.belum_jelas.length ? (
        <div className="t-kecil flex flex-col gap-1.5">
          <p className="font-semibold">Belum jelas</p>
          {/* satu kalimat vendor bisa tercatat sebagai beberapa biaya */}
          {[...new Set(v.belum_jelas)].map((x) => (
            <q key={x} className="wrap-break-word">
              {x}
            </q>
          ))}
        </div>
      ) : null}
      {v.catatan.length ? (
        <ul className="t-kecil flex list-disc flex-col gap-1 pl-4 text-teks-redup">
          {v.catatan.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      ) : null}
      {bisaGanti && !v.terpilih ? (
        <Tombol jenis="garis" penuh className="mt-auto" disabled={mati || !v.bisa_dipilih} onClick={onPakai} aria-label={`${tulisan}: ${v.vendor_nama}`}>
          {tulisan}
        </Tombol>
      ) : null}
    </li>
  );
}

/** Usaha sungguhan, jadi dipisah dari katering simulasi supaya tidak terkesan ikut membalas. */
function AcuanHarga({ acuan }: { acuan: AcuanHargaKatering }) {
  return (
    <Kartu>
      <div>
        <h2 className="t-h3">Harga katering sungguhan di {acuan.kota_kab}</h2>
        <p className="t-h2 mt-1">
          {rupiahPenuh(acuan.min_per_tamu)} sampai {rupiahPenuh(acuan.maks_per_tamu)} per tamu
        </p>
        <p className="mt-1 text-teks-redup">Hanya pembanding. Usaha di daftar ini tidak ditanyai dan tidak ikut membalas. {acuan.catatan}</p>
      </div>
      <details>
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-merek">Lihat {acuan.sumber.length} sumber harga</summary>
        <ul className="flex flex-col gap-3 pt-2">
          {acuan.sumber.map((s) => (
            <li key={`${s.nama_item}-${s.sumber_url}`} className="flex flex-col gap-1">
              <Garis />
              <p className="pt-2 font-semibold wrap-break-word">{s.nama_item}</p>
              <p className="t-kecil text-teks-redup">
                {rupiahPenuh(s.harga_min)}
                {s.harga_maks > s.harga_min ? ` sampai ${rupiahPenuh(s.harga_maks)}` : ""} per tamu
                {s.diambil_pada ? `, diambil ${tanggalPendek(s.diambil_pada)}` : ""}
                {s.sumber_url?.startsWith("https://") ? (
                  <>
                    {" · "}
                    <a href={s.sumber_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-aksen-teks underline underline-offset-2">
                      Sumber
                      <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  </>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      </details>
    </Kartu>
  );
}
