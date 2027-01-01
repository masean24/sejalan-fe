import { Lock } from "lucide-react";
import type { RingkasanKeluarga } from "@/data/tipe";
import { biayaGedungTampil, labelNilaiBiaya, namaBiaya } from "@/data/turunan";
import { BarisNilai } from "@/komponen/ui/Kartu";
import { rupiahSingkat } from "@/lib/format";

const KARTU = "break-inside-avoid rounded-kontrol p-3.5";

export function KepalaRingkasan({ ringkasan }: { ringkasan: RingkasanKeluarga }) {
  return (
    <div className="min-w-0 wrap-anywhere">
      <h2 className="t-h2">{ringkasan.judul}</h2>
      <p className="t-mini text-teks-redup">
        Versi {ringkasan.versi} · {ringkasan.kota_kab} · Target {ringkasan.target_tamu} tamu
      </p>
    </div>
  );
}

/** Isi ringkasan untuk keluarga. Dipakai panel di layar dan lembar cetak, supaya keduanya selalu sama. */
export function IsiRingkasan({ ringkasan }: { ringkasan: RingkasanKeluarga }) {
  const gedung = biayaGedungTampil(ringkasan.skenario[0], ringkasan.biaya_gedung);
  // chat tempelan dan vendor yang tidak jadi dipakai bukan bagian dari rencana ini
  const dipakai = ringkasan.temuan_penawaran_vendor.filter((v) => v.dihitung === true);
  return (
    <>
      <p className="t-kecil flex items-center gap-2.5 rounded-kontrol bg-aman-pucat p-3.5 text-aman">
        <Lock className="size-4 shrink-0" aria-hidden />
        {ringkasan.catatan_privasi}
      </p>

      <div className="flex flex-col gap-2 print:block print:space-y-2">
        <h3 className="t-h3 break-after-avoid">Perbandingan skenario</h3>
        {gedung > 0 ? (
          <div className={`${KARTU} bg-permukaan-2 print:border print:border-garis`}>
            <BarisNilai label="Sewa venue / gedung (termasuk di total pesta)" nilai={rupiahSingkat(gedung)} />
          </div>
        ) : null}
        <ul className="flex flex-col gap-2 print:block print:space-y-2">
          {ringkasan.skenario.map((s) => (
            <li key={s.id} className={`${KARTU} bg-permukaan-2 print:border print:border-garis`}>
              <BarisNilai label={`${s.label} (${s.jumlah_tamu} tamu)`} nilai={rupiahSingkat(s.biaya_pesta)} />
              <p className="t-mini mt-1 text-teks-redup">
                Sisa dana {rupiahSingkat(s.sisa_dana)} · Siap dana rumah {s.bulan_menunggu === null ? "belum cukup" : `${s.bulan_menunggu} bulan`}
              </p>
            </li>
          ))}
        </ul>
      </div>

      {dipakai.length ? (
        <div className="flex flex-col gap-2 print:block print:space-y-2">
          <h3 className="t-h3 break-after-avoid">Rincian penawaran vendor</h3>
          {dipakai.map((v, idx) => (
            <div key={`${v.vendor_nama}-${idx}`} className={`${KARTU} flex flex-col gap-1.5 border border-garis`}>
              <p className="font-semibold wrap-anywhere">{v.vendor_nama}</p>
              {v.biaya
                .filter((b) => !b.digantikan)
                .map((b) => (
                  <BarisNilai
                    key={b.id}
                    label={namaBiaya(b.jenis)}
                    nilai={labelNilaiBiaya(b.nilai)}
                    nada={b.nilai === 0 ? "aman" : "biasa"}
                  />
                ))}
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 print:block print:space-y-2">
        <h3 className="t-h3 break-after-avoid">Hal yang dijaga tiap pihak</h3>
        {ringkasan.pihak.map((p) => (
          <div key={p.id} className={`${KARTU} bg-permukaan-2 wrap-anywhere print:border print:border-garis`}>
            <p className="font-semibold">{p.nama}</p>
            <p className="t-mini text-teks-redup">Wajib: {p.masukan?.wajib.length ? p.masukan.wajib.join(", ") : "-"}</p>
            <p className="t-mini text-teks-redup">Bisa ditawar: {p.masukan?.bisa_ditawar.length ? p.masukan.bisa_ditawar.join(", ") : "-"}</p>
          </div>
        ))}
      </div>
    </>
  );
}

/**
 * Lembar yang tercetak. Diletakkan langsung di <body> dan mengalir biasa, karena panel di layar setinggi
 * layar dan bergulir, sehingga cetakannya terpotong. Aturan tampilnya ada di `@media print` `globals.css`.
 */
export function LembarCetak({ ringkasan }: { ringkasan: RingkasanKeluarga }) {
  return (
    <div className="lembar-cetak space-y-5 text-teks">
      <KepalaRingkasan ringkasan={ringkasan} />
      <IsiRingkasan ringkasan={ringkasan} />
    </div>
  );
}
