"use client";

import { Bath, BedDouble, Check, Ruler } from "lucide-react";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { KATALOG_REKAMAN, WILAYAH, kunciRumah, namaTipe, rentangHarga, saringKatalog, type Saringan } from "@/data/katalog";
import { useRencana } from "@/data/rencana";
import type { ItemKatalogRumah, KondisiRumah } from "@/data/tipe";
import { LABEL_KONDISI_RUMAH } from "@/data/turunan";
import { IsianPilihan } from "@/komponen/ui/Isian";
import { Tombol } from "@/komponen/ui/Tombol";
import { rupiahSingkat } from "@/lib/format";
import { AsalHarga } from "./AsalHarga";
import { PanggungRumah } from "./PanggungRumah";

const PILIHAN_WILAYAH = [{ nilai: "", label: "Semua Jabodetabek" }, ...WILAYAH.map((w) => ({ nilai: w, label: w }))];
const PILIHAN_KONDISI = [
  { nilai: "" as const, label: "Semua" },
  ...(["baru_developer", "rumah_jadi", "rumah_second", "indent"] as KondisiRumah[]).map((k) => ({ nilai: k, label: LABEL_KONDISI_RUMAH[k] })),
];
const PILIHAN_HARGA = [
  { nilai: "0", label: "Semua" },
  ...[300_000_000, 500_000_000, 800_000_000, 1_000_000_000].map((n) => ({ nilai: String(n), label: rupiahSingkat(n) })),
];

type Props = { wilayahAwal?: string; mati?: boolean; terpilih?: string | null; onPilih: (x: ItemKatalogRumah) => void };

/** Saringan dan kartu katalog rumah. Harga dipakai langsung dari backend, tanpa hitungan. */
export function DaftarKatalog({ wilayahAwal = "", mati = false, terpilih = null, onPilih }: Props) {
  const { ambilKatalogRumah } = useRencana();
  const [daftar, setDaftar] = useState(KATALOG_REKAMAN);
  const [saringan, setSaringan] = useState<Saringan>({ wilayah: wilayahAwal, kondisi: "", mulaiDiBawah: 0 });

  const ambil = useEffectEvent(() => ambilKatalogRumah());
  useEffect(() => {
    let terpasang = true;
    void ambil().then((h) => {
      if (terpasang && h?.daftar.length) setDaftar(h.daftar);
    });
    return () => {
      terpasang = false;
    };
  }, []);

  const ubah = (s: Partial<Saringan>) => setSaringan((lalu) => ({ ...lalu, ...s }));
  const cocok = saringKatalog(daftar, saringan);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 *:first:col-span-2">
        <IsianPilihan label="Wilayah" pilihan={PILIHAN_WILAYAH} nilai={saringan.wilayah} onUbah={(wilayah) => ubah({ wilayah })} />
        <IsianPilihan label="Kondisi" pilihan={PILIHAN_KONDISI} nilai={saringan.kondisi} onUbah={(kondisi) => ubah({ kondisi })} />
        <IsianPilihan label="Harga mulai di bawah" pilihan={PILIHAN_HARGA} nilai={String(saringan.mulaiDiBawah)} onUbah={(n) => ubah({ mulaiDiBawah: Number(n) })} />
      </div>

      <p className="text-teks-redup">
        <span aria-live="polite" className="font-semibold text-teks">
          {cocok.length} tipe rumah.
        </span>{" "}
        Ini kisaran harga per tipe, bukan iklan rumah.
      </p>

      {cocok.length ? (
        <ul className="grid max-h-[560px] gap-4 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2">
          {cocok.map((x) => (
            <KartuRumah key={kunciRumah(x)} rumah={x} mati={mati} dipilih={kunciRumah(x) === terpilih} onPilih={onPilih} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-kartu bg-merek-pucat p-5">
          <p>Tidak ada rumah yang cocok. Coba wilayah atau harga lain.</p>
          <Tombol jenis="garis" onClick={() => ubah({ wilayah: "", kondisi: "", mulaiDiBawah: 0 })}>
            Hapus saringan
          </Tombol>
        </div>
      )}
    </div>
  );
}

function KartuRumah({ rumah: x, mati, dipilih, onPilih }: { rumah: ItemKatalogRumah; mati: boolean; dipilih: boolean; onPilih: (x: ItemKatalogRumah) => void }) {
  return (
    <li className={`flex flex-col overflow-hidden rounded-kartu border bg-permukaan shadow-kertas ${dipilih ? "border-merek outline-2 outline-merek" : "border-garis"}`}>
      <PanggungRumah rumah={x} label={[LABEL_KONDISI_RUMAH[x.kondisi], ...(x.cocok_skema.includes("subsidi") ? ["Bisa KPR subsidi"] : [])]} />
      <div className="flex flex-1 flex-col gap-3 p-[18px]">
        <div>
          <h3 className="t-h3">{namaTipe(x)}</h3>
          <p className="text-teks-redup">
            {x.kecamatan_contoh}, {x.kota_kab}
          </p>
        </div>
        <p className="text-[1.25rem] leading-tight font-extrabold tracking-[-0.02em] text-merek tabular-nums">
          {rentangHarga(x)}
        </p>
        <ul className="t-kecil flex flex-wrap gap-x-4 gap-y-1 font-semibold">
          <Ciri ikon={BedDouble}>{x.kamar_tidur} kamar tidur</Ciri>
          <Ciri ikon={Bath}>{x.kamar_mandi} kamar mandi</Ciri>
          <Ciri ikon={Ruler}>{x.luas_bangunan_m2} m²</Ciri>
        </ul>
        <p className="t-kecil text-teks-redup">
          {x.catatan}
          {x.estimasi_renovasi_min > 0 ? `. Perkiraan renovasi mulai ${rupiahSingkat(x.estimasi_renovasi_min)}` : ""}.
        </p>
        <AsalHarga rumah={x} />
        <Tombol jenis={dipilih ? "merek" : "garis"} penuh disabled={mati} aria-pressed={dipilih} onClick={() => onPilih(x)}>
          {dipilih ? <Check className="size-5" aria-hidden /> : null}
          {dipilih ? "Dipilih" : "Pilih rumah ini"}
        </Tombol>
      </div>
    </li>
  );
}

function Ciri({ ikon: Ikon, children }: { ikon: typeof Bath; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <Ikon className="size-4 text-merek" aria-hidden />
      <span>{children}</span>
    </li>
  );
}
