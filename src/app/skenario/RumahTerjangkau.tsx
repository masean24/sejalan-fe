"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { KPR_KOSONG, kprDariRumahTerdekat, kunciRumah, namaTipe, rentangHarga } from "@/data/katalog";
import { ubahan } from "@/data/isian-profil";
import { useDataRencana } from "@/data/rencana";
import type { HasilRumahTerdekat, RumahTerdekat } from "@/data/tipe";
import { LABEL_KONDISI_RUMAH, sudahSampai } from "@/data/turunan";
import { AsalHarga } from "@/komponen/rumah/AsalHarga";
import { PanggungRumah } from "@/komponen/rumah/PanggungRumah";
import { BarisNilai, Garis } from "@/komponen/ui/Kartu";
import { Muncul } from "@/komponen/ui/Muncul";
import { Tab } from "@/komponen/ui/Tab";
import { Tombol } from "@/komponen/ui/Tombol";
import { persenDariBp, rupiahSingkat } from "@/lib/format";

/** Tempat daftar rumah selama masih dicari, supaya isi di bawahnya tidak melompat jauh saat daftarnya datang. */
export function RumahDicari() {
  return (
    <section className="flex min-h-[1500px] flex-col gap-5 rounded-kartu border border-garis bg-permukaan p-[18px] shadow-kertas md:min-h-[640px] md:p-7">
      <h2 className="t-h1">Rumah yang masih terjangkau</h2>
      <p role="status" className="denyut text-teks-redup">
        Mencari rumah yang masih terjangkau setelah pesta...
      </p>
    </section>
  );
}

/** Rumah yang dicari agen dari budget nikah: masih terjangkau setelah pesta dibayar, dari yang harganya paling dekat dengan kemampuan. */
export function RumahTerjangkau({ hasil, tamuTarget }: { hasil: HasilRumahTerdekat; tamuTarget: number }) {
  const { data, contoh, sibuk, simpan } = useDataRencana();
  const r = data.rencana;
  const [tamu, setTamu] = useState(tamuTarget);
  const [disimpan, setDisimpan] = useState<string | null>(null);
  const pilihan = hasil.pilihan.find((p) => p.jumlah_tamu === tamu) ?? hasil.pilihan[0];
  if (!pilihan) return null;

  const bisaGanti = !contoh && !sudahSampai(r, "MENUNGGU_BALASAN");
  const menyetujui = r.persetujuan.some((p) => p.versi === r.versi && p.keputusan === "setuju");
  const daftar = pilihan.rumah.length ? pilihan.rumah : pilihan.paling_mendekati ? [pilihan.paling_mendekati] : [];

  async function jadikanTarget(x: RumahTerdekat) {
    setDisimpan(kunciRumah(x));
    const kini = { ...KPR_KOSONG, ...r.rencana_kpr };
    await simpan({ kpr: ubahan(kini, kprDariRumahTerdekat(kini, x)) });
    setDisimpan(null);
  }

  return (
    <Muncul sebagai="section" className="flex flex-col gap-5 rounded-kartu border border-garis bg-permukaan p-[18px] shadow-kertas md:p-7">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <div className="lg:max-w-[640px]">
          <h2 className="t-h1">Rumah yang masih terjangkau</h2>
          <p className="mt-2 text-teks-redup" aria-live="polite">
            {pilihan.jumlah_terjangkau
              ? `Setelah pesta ${rupiahSingkat(pilihan.biaya_pesta)}, ada ${pilihan.jumlah_terjangkau} dari ${hasil.jumlah_katalog} tipe rumah yang dana awalnya siap dalam ${hasil.batas_tunggu_bulan} bulan dan cicilannya di bawah ${persenDariBp(hasil.batas_rasio_bp)} gaji.`
              : `Setelah pesta ${rupiahSingkat(pilihan.biaya_pesta)}, belum ada rumah yang memenuhi batas kalian. Ini yang paling mendekati.`}
          </p>
        </div>
        {hasil.pilihan.length > 1 ? (
          <Tab
            label="Besar pesta"
            className="lg:w-[380px] lg:shrink-0"
            pilihan={hasil.pilihan.map((p) => ({ nilai: String(p.jumlah_tamu), label: `${p.jumlah_tamu} tamu` }))}
            nilai={String(pilihan.jumlah_tamu)}
            onUbah={(n) => setTamu(Number(n))}
          />
        ) : null}
      </div>

      <ul className="grid gap-4 md:grid-cols-3 md:gap-5">
        {daftar.map((x) => {
          const kini = r.rencana_kpr?.tipe_rumah === x.tipe_rumah && r.rencana_kpr.kondisi_rumah === x.kondisi && r.rencana_kpr.harga_rumah === x.harga_acuan;
          return (
            <li key={kunciRumah(x)} className={`flex flex-col overflow-hidden rounded-kartu border ${kini ? "border-merek outline-2 outline-merek" : "border-garis"}`}>
              <PanggungRumah rumah={x} label={[LABEL_KONDISI_RUMAH[x.kondisi], ...(x.skema === "subsidi" ? ["KPR subsidi"] : [])]} />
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
                <Garis />
                <BarisNilai label="Dana awal" nilai={rupiahSingkat(x.dana_awal)} />
                <BarisNilai label="Siap dalam" nilai={x.bulan_menunggu === null ? "Dana tidak cukup" : `${x.bulan_menunggu} bulan`} nada={x.lewat_batas_tunggu ? "buruk" : "biasa"} />
                <BarisNilai label="Cicilan" nilai={x.cicilan_lanjut ? `${rupiahSingkat(x.cicilan_lanjut)} per bulan` : "Tidak ada"} nada={x.lewat_batas_rasio ? "buruk" : "biasa"} />
                <AsalHarga rumah={x} />
                {bisaGanti || kini ? (
                  <Tombol jenis={kini ? "merek" : "garis"} penuh disabled={kini || sibuk !== null} onClick={() => void jadikanTarget(x)}>
                    {kini ? <Check className="size-5" aria-hidden /> : null}
                    {kini ? "Target sekarang" : disimpan === kunciRumah(x) ? "Menyimpan..." : "Jadikan target"}
                  </Tombol>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="t-kecil text-teks-redup">
        Dana awal dan cicilan dihitung dari harga tertingginya. Ini kisaran harga per tipe, bukan iklan rumah.
        {bisaGanti && menyetujui ? " Mengganti target membuat versi baru, jadi kalian berdua perlu menyetujui lagi." : ""}
      </p>
    </Muncul>
  );
}
