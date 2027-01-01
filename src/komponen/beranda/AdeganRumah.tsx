"use client";

import { useState, type CSSProperties } from "react";
import { Ilustrasi, LabelKertas, TepiKertas } from "@/komponen/beranda/bagian";
import { Tanah, type Bukit } from "@/komponen/kerangka/Pemandangan";
import { GambarRumah } from "@/komponen/rumah/GambarRumah";
import { Muncul } from "@/komponen/ui/Muncul";
import { TautanTombol } from "@/komponen/ui/Tombol";
import { KONDISI, RUMAH_CONTOH } from "@/data/contoh";
import { gambarRumah, kunciRumah, namaTipe } from "@/data/katalog";
import { rupiahSingkat } from "@/lib/format";

/** Bukit, rumput, lalu jalan tempat tenda dan rumah berdiri. */
const TANAH: Bukit[] = [
  {
    warna: "var(--bukit-jauh)",
    titik: [
      [-1100, 190],
      [-600, 238],
      [-100, 196],
      [360, 244],
      [900, 200],
      [1400, 236],
    ],
  },
  {
    warna: "var(--rumput)",
    titik: [
      [-1100, 176],
      [-500, 152],
      [0, 174],
      [500, 150],
      [1000, 176],
      [1400, 158],
    ],
  },
  {
    warna: "var(--jalan)",
    titik: [
      [-1100, 112],
      [-400, 122],
      [300, 112],
      [900, 122],
      [1400, 114],
    ],
  },
];

/** Pohon di belakang: jarak dari tengah layar, dari dasar, lebar, dan perbandingan sisinya. */
const POHON = [
  { nama: "pohon", kiri: -700, dasar: 150, lebar: 150, rasio: "460 / 471" },
  { nama: "pisang", kiri: -150, dasar: 146, lebar: 104, rasio: "280 / 271" },
  { nama: "pohon", kiri: 270, dasar: 140, lebar: 132, rasio: "460 / 471" },
  { nama: "pohon", kiri: 640, dasar: 150, lebar: 168, rasio: "460 / 471" },
];

/** Lebar tenda dari pesta terkecil ke terbesar, dalam persen tempatnya. */
const LEBAR_TENDA = [69, 84, 100];

/** Section kedua: besar pesta dipilih, lalu tampil rumah yang masih terjangkau sesudahnya. Datanya rekaman jawaban backend. */
export function AdeganRumah() {
  const [ke, setKe] = useState(1);
  // rumah hanya tumbuh saat pesta diganti, bukan saat halaman dimuat ulang
  const [diganti, setDiganti] = useState(false);
  const { pilihan, jumlah_katalog } = RUMAH_CONTOH;
  const p = pilihan[ke];
  const tumbuh = (i: number) => ({ className: diganti ? "benda-tumbuh" : "", style: { "--tunda": `${i * 80}ms` } as CSSProperties });

  return (
    // di ponsel naik setinggi ruang tab bar, supaya tepi kertas menutup dasar tanah adegan pertama
    <section aria-labelledby="judul-rumah" className="relative z-10 -mt-(--ruang-tab) bg-langit-rumah md:mt-0 diam:mt-0">
      <TepiKertas warna="var(--langit-rumah)" />
      <div className="mx-auto max-w-[1312px] px-5 pt-10 md:px-8 md:pt-20">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <h2 id="judul-rumah" className="t-display text-teks lg:max-w-[760px]">
            <Muncul>Rencana rumah setelah pesta</Muncul>
          </h2>
          <Muncul tunda={0.12} className="flex flex-col items-start gap-5 lg:max-w-[400px] lg:pb-1.5">
            <p className="t-lead text-teks">Isi budget nikah kalian. Agen mencari rumah yang masih terjangkau setelah pestanya dibayar.</p>
            <TautanTombol href="/profil">Isi budget kalian</TautanTombol>
          </Muncul>
        </div>

        <div className="mt-8 flex flex-col gap-3 md:mt-10 md:flex-row md:items-center md:gap-5">
          <div role="group" aria-label="Pilih besar pesta" className="flex gap-2">
            {pilihan.map((x, i) => (
              <button
                key={x.jumlah_tamu}
                type="button"
                aria-pressed={i === ke}
                onClick={() => {
                  setKe(i);
                  setDiganti(true);
                }}
                className="t-kecil h-11 flex-1 rounded-full bg-permukaan px-4 font-semibold whitespace-nowrap text-teks transition-colors hover:bg-permukaan-2 aria-pressed:bg-merek aria-pressed:text-di-atas-merek md:px-5"
              >
                {x.jumlah_tamu} tamu
              </button>
            ))}
          </div>
          <p aria-live="polite" className="font-semibold text-teks">
            {p.jumlah_terjangkau} dari {jumlah_katalog} tipe rumah masih terjangkau
          </p>
        </div>
      </div>

      <div className="relative h-[430px] overflow-hidden md:h-[456px]">
        <div aria-hidden className="absolute bottom-0 left-1/2 h-0 w-[720px] -translate-x-1/2">
          <Tanah bukit={TANAH.slice(0, 2)} />
          {POHON.map((x) => (
            <span key={x.kiri} className="absolute" style={{ left: 360 + x.kiri, bottom: x.dasar, width: x.lebar, aspectRatio: x.rasio }}>
              <Ilustrasi nama={`elemen/${x.nama}`} alt="" sizes={`${x.lebar}px`} className="object-contain object-bottom" />
            </span>
          ))}
          <Tanah bukit={TANAH.slice(2)} />
        </div>
        {/* tinggi wadah tetap, jadi halaman tidak bergeser saat pesta diganti */}
        <ul key={ke} tabIndex={0} aria-label="Rumah yang masih terjangkau" className="relative flex h-full snap-x items-end justify-center-safe gap-5 overflow-x-auto overflow-y-hidden px-5 pb-[104px] [scrollbar-width:none] md:gap-9 md:px-8 md:pb-[112px]">
          <li className="flex shrink-0 snap-center flex-col items-center gap-4">
            <LabelKertas label={`Pesta ${p.jumlah_tamu} tamu`} nilai={rupiahSingkat(p.biaya_pesta)} kecil />
            <span aria-hidden className="relative block w-[138px] md:w-[218px]">
              <span className="relative mx-auto block" style={{ width: `${LEBAR_TENDA[ke]}%`, aspectRatio: "560 / 505" }}>
                <Ilustrasi nama="elemen/tenda" alt="" sizes="218px" className="object-contain object-bottom" />
              </span>
            </span>
          </li>
          <li aria-hidden className="relative -mx-4 hidden h-[136px] w-[96px] shrink-0 md:block">
            <span className="bayangan-kaki absolute -bottom-[4px] left-1/2 h-[10px] w-[90%] -translate-x-1/2" />
            <Ilustrasi nama="elemen/pasangan-kanan-2" alt="" sizes="96px" className="object-contain object-bottom" />
          </li>
          {p.rumah.map((x, i) => (
            <li key={kunciRumah(x)} {...tumbuh(i)}>
              <div className="flex shrink-0 snap-center flex-col items-center gap-4">
                <LabelKertas label={`${namaTipe(x)}, ${x.kota_kab}`} nilai={`Sampai ${rupiahSingkat(x.harga_acuan, 2)}`} catatan={`Dana awal siap ${x.bulan_menunggu} bulan`} kecil />
                <GambarRumah nama={gambarRumah(x)} balik={i % 2 === 1} />
              </div>
            </li>
          ))}
        </ul>
        <p className="t-kecil absolute inset-x-5 bottom-11 text-center text-tinta-adegan md:bottom-[76px] gelap:text-teks">
          Contoh dengan tabungan {rupiahSingkat(KONDISI.tabungan)}. Perkiraan, bukan iklan rumah.
        </p>
      </div>
    </section>
  );
}
