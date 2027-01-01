"use client";

import type { ReactNode } from "react";
import { useDataRencana } from "@/data/rencana";
import { Kartu } from "@/komponen/ui/Kartu";
import { Tombol } from "@/komponen/ui/Tombol";

/**
 * Tampil saat rencana naik versi tetapi skenarionya belum dihitung, misalnya karena masukan keluarga baru masuk
 * atau sambungan putus di tengah penyimpanan. Tanpa skenario, server menolak semua persetujuan.
 */
export function PerluHitungUlang({ sesudah, children }: { sesudah?: () => void; children?: ReactNode }) {
  const { sibuk, hitungUlang } = useDataRencana();
  return (
    <Kartu className="items-start">
      <div>
        <h2 className="t-h2">Ada isian yang baru berubah</h2>
        <p className="text-teks-redup">Pilihan pestanya perlu dihitung ulang dulu, baru kalian bisa menyetujuinya.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Tombol disabled={sibuk !== null} onClick={async () => (await hitungUlang()) && sesudah?.()}>
          {sibuk === "hitung" ? "Menghitung..." : "Hitung ulang skenario"}
        </Tombol>
        {children}
      </div>
    </Kartu>
  );
}
