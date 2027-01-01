"use client";

import { Check, ExternalLink } from "lucide-react";
import { useState } from "react";
import { useDataRencana } from "@/data/rencana";
import type { NadaNegosiasi, PesanVendor } from "@/data/tipe";
import { AliranLiveAgen } from "@/komponen/kerangka/LiveAgenPanel";
import { IsianPilihan } from "@/komponen/ui/Isian";
import { Kartu } from "@/komponen/ui/Kartu";
import { TautanTombol, Tombol } from "@/komponen/ui/Tombol";
import { TombolSalin } from "@/komponen/ui/TombolSalin";

const TAHAP = ["Agen menulis pesan", "Kalian berdua setuju", "Vendor membalas", "Agen memeriksa biaya"];

/** Posisi putaran yang sedang berjalan. `tahap` sama dengan TAHAP.length bila semuanya selesai. */
export function KartuTahap({ putaran, tahap }: { putaran: number; tahap: number }) {
  const { acaraLive } = useDataRencana();
  return (
    <Kartu judul={`Putaran ${putaran}`}>
      <ol className="flex flex-col gap-3">
        {TAHAP.map((nama, i) => {
          const selesai = i < tahap;
          const kini = i === tahap;
          return (
            <li key={nama} aria-current={kini ? "step" : undefined} className={`flex items-center gap-3 ${kini ? "font-semibold" : selesai ? "" : "text-teks-redup"}`}>
              <span
                aria-hidden
                className={`t-kecil inline-flex size-7 shrink-0 items-center justify-center rounded-full font-semibold transition-colors duration-300 ${
                  selesai ? "bg-aman-pucat text-aman" : kini ? "bg-merek text-di-atas-merek" : "border border-garis-kuat"
                }`}
              >
                {selesai ? <Check className="letup size-4" strokeWidth={2.5} /> : i + 1}
              </span>
              {nama}
              {selesai ? <span className="sr-only">(selesai)</span> : null}
            </li>
          );
        })}
      </ol>
      {tahap === 3 && acaraLive.length ? <AliranLiveAgen acara={acaraLive.slice(-3)} /> : null}
    </Kartu>
  );
}

const NADA: { nilai: NadaNegosiasi; label: string }[] = [
  { nilai: "sopan_tegas", label: "Sopan dan tegas" },
  { nilai: "hemat_maksimal", label: "Tekan harga serendah mungkin" },
  { nilai: "minta_rincian", label: "Minta rincian biaya dulu" },
];

/** Pilihan setelah balasan diperiksa: lihat rinciannya, atau tawar lagi. */
export function KartuLanjut({ pesan, penawaranId }: { pesan?: PesanVendor; penawaranId?: string }) {
  const { data, contoh, sibuk, buatDrafNego } = useDataRencana();
  const [nada, setNada] = useState<NadaNegosiasi>("sopan_tegas");
  // setelah beberapa katering ditanyai, yang ditawar adalah katering yang dipilih di Penawaran
  const banyak = data.banding !== null;
  const bisaTawar = !banyak && !contoh && data.rencana.status !== "TERKUNCI" && penawaranId !== undefined;
  return (
    <Kartu judul="Langkah berikutnya">
      <TautanTombol href="/penawaran" penuh>
        {banyak ? "Bandingkan totalnya" : "Lihat rincian biaya"}
      </TautanTombol>
      {bisaTawar ? (
        <div className="flex flex-col gap-3 border-t border-garis pt-5">
          <IsianPilihan label="Cara menawar" pilihan={NADA} nilai={nada} onUbah={setNada} disabled={sibuk !== null} />
          <Tombol
            jenis="garis"
            penuh
            disabled={sibuk !== null}
            onClick={() => void buatDrafNego({ penawaran_id: penawaranId, nada, saluran: pesan?.saluran, email_tujuan: pesan?.email_tujuan ?? undefined })}
          >
            {sibuk === "nego" ? "Agen menulis tawaran..." : "Tawar lagi"}
          </Tombol>
          <p className="t-kecil text-teks-redup">Agen hanya menulis draf. Kalian berdua tetap menyetujuinya dulu.</p>
        </div>
      ) : null}
    </Kartu>
  );
}

/** Ruang untuk membalas sebagai vendor dari tab atau HP lain. Kodenya dibuat saat pesan dikirim. */
export function KartuPortal() {
  const { modeNyata, sibuk, infoPortal, buatKodePortalVendor } = useDataRencana();
  const [yakin, setYakin] = useState(false);
  return (
    <Kartu judul="Portal vendor">
      <p className="text-teks-redup">{modeNyata ? "Kirim tautan ini ke vendor supaya vendor bisa membalas di sana." : "Buka di tab atau HP lain untuk membalas sebagai vendor."} Data keuangan kalian tidak terlihat di sana.</p>
      {infoPortal ? (
        <>
          <p>
            <span className="t-kecil block text-teks-redup">Kode ruang</span>
            <span className="t-h3 tabular-nums">{infoPortal.kode_portal}</span>
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href={infoPortal.jalur_portal}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-merek px-6 font-semibold whitespace-nowrap text-di-atas-merek hover:brightness-110"
            >
              <ExternalLink className="size-4" aria-hidden />
              Buka portal
            </a>
            <TombolSalin teks={new URL(infoPortal.jalur_portal, window.location.origin).href} label="Salin tautan" />
          </div>
        </>
      ) : (
        <>
          <p className="t-kecil rounded-kontrol bg-merek-pucat p-3.5">
            Kode sudah pernah dibuat, tetapi demi keamanan tidak bisa ditampilkan lagi. Tautan yang sudah dikirim ke vendor berlaku 30 hari sejak dibuat, atau sampai kalian membuat kode baru.
          </p>
          {!yakin ? (
            <Tombol jenis="garis" penuh disabled={sibuk !== null} onClick={() => setYakin(true)}>
              Ganti kode portal
            </Tombol>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Tombol jenis="merek" penuh disabled={sibuk !== null} onClick={async () => (await buatKodePortalVendor()) && setYakin(false)}>
                {sibuk === "portal_vendor" ? "Membuat kode..." : "Ya, matikan tautan lama"}
              </Tombol>
              <Tombol jenis="garis" penuh disabled={sibuk !== null} onClick={() => setYakin(false)}>
                Batal
              </Tombol>
            </div>
          )}
        </>
      )}
    </Kartu>
  );
}
