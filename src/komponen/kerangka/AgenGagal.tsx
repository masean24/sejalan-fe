"use client";

import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useDataRencana } from "@/data/rencana";
import { Kartu } from "@/komponen/ui/Kartu";
import { TautanTombol, Tombol } from "@/komponen/ui/Tombol";

/** Agen berhenti karena galat. Rencana di server tidak hilang, jadi langkahnya bisa diulang. `children` untuk jalan keluar lain di halaman itu. */
export function AgenGagal({ children }: { children?: ReactNode }) {
  const { galatAgen, agenTerputus, jalankanAgen, sibuk } = useDataRencana();
  return (
    <Kartu className="items-start">
      <span className="inline-flex size-14 items-center justify-center rounded-full bg-buruk-pucat text-buruk">
        <TriangleAlert className="size-7" aria-hidden />
      </span>
      <div role="alert">
        <h2 className="t-h2">Agen belum bisa melanjutkan</h2>
        <p>{galatAgen}</p>
        <p className="text-teks-redup">
          {agenTerputus
            ? "Agen mungkin masih bekerja di server. Tunggu sebentar, halaman ini berlanjut sendiri bila hasilnya sudah ada."
            : "Rencana kalian tetap tersimpan."}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Tombol disabled={sibuk !== null} onClick={() => void jalankanAgen()}>
          Coba lagi
        </Tombol>
        {children}
        <TautanTombol href="/profil" jenis="garis">
          Ubah syarat
        </TautanTombol>
      </div>
    </Kartu>
  );
}
