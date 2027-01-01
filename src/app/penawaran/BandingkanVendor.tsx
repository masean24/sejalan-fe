"use client";

import { TriangleAlert, X } from "lucide-react";
import { useRef, useState } from "react";
import { CONTOH_CHAT } from "@/data/contoh-chat";
import { useDataRencana } from "@/data/rencana";
import type { Biaya, HasilManual, Kategori } from "@/data/tipe";
import { LABEL_RISIKO, bandingkanVendor, biayaTambahan, namaBiaya, paketTerbaca, pecahBalasan, type Perbandingan, type VendorBanding } from "@/data/turunan";
import { Ilustrasi } from "@/komponen/beranda/bagian";
import { AgenKecil } from "@/komponen/kerangka/AgenBerjalan";
import { IsianPilihan, IsianTeks } from "@/komponen/ui/Isian";
import { BarisNilai, Garis, Kartu } from "@/komponen/ui/Kartu";
import { Muncul } from "@/komponen/ui/Muncul";
import { Pil } from "@/komponen/ui/Pil";
import { Tombol } from "@/komponen/ui/Tombol";
import { TombolSalin } from "@/komponen/ui/TombolSalin";
import { rupiahSingkat } from "@/lib/format";
import { menyebutPenuh } from "@/lib/teks-vendor";

const KATEGORI: { nilai: Kategori; label: string }[] = [
  { nilai: "katering", label: "Katering" },
  { nilai: "gedung", label: "Gedung" },
  { nilai: "wo", label: "Wedding organizer" },
  { nilai: "dekorasi", label: "Dekorasi" },
  { nilai: "dokumentasi", label: "Dokumentasi" },
  { nilai: "rias", label: "Rias" },
  { nilai: "lain", label: "Lainnya" },
];
const labelKategori = (k: Kategori) => KATEGORI.find((x) => x.nilai === k)?.label ?? "Vendor";

/** Kalimat asli vendor. Biaya ditempel pada kalimat yang menyebutkannya. */
export function KalimatBalasan({ isi, biaya }: { isi: string; biaya: Biaya[] }) {
  const tambahan = new Set(biayaTambahan(biaya));
  return (
    <ul className="flex flex-col gap-2.5">
      {pecahBalasan(isi, biaya).map((k, i) => {
        // biaya bernilai nol berarti sudah termasuk, jadi tidak perlu ditandai
        const tanda = k.biaya.filter((b) => b.nilai !== 0 && (tambahan.has(b) || b.perlu_ditanyakan));
        const banyak = tanda.length > 1;
        return (
          <li
            key={i}
            className={`flex items-center gap-x-3 gap-y-2 rounded-kontrol px-4 py-3.5 ${banyak ? "flex-wrap" : ""} ${!tanda.length ? "bg-permukaan-2" : tanda.some((b) => b.nilai !== null) ? "bg-aksen-pucat" : "bg-merek-pucat"}`}
          >
            <span className={`flex-1 wrap-break-word ${banyak ? "min-w-[min(100%,13rem)]" : "min-w-0"}`}>{k.teks}</span>
            {tanda.length ? (
              <span className="ml-auto flex flex-col items-end text-right">
                {tanda.map((b) => (
                  <span key={b.id} className={`font-bold ${b.nilai === null ? "text-merek" : "text-aksen-teks"}`}>
                    {/* satu kalimat bisa memuat beberapa biaya, jadi masing-masing disebut namanya */}
                    {banyak ? <span className="t-kecil font-normal">{namaBiaya(b.jenis)}: </span> : null}
                    <span className="whitespace-nowrap">{b.nilai === null ? "Tanyakan" : `+ ${rupiahSingkat(b.nilai)}`}</span>
                  </span>
                ))}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Pengunjung menempel chat beberapa vendor. Agen menandai biaya di kalimat aslinya, lalu totalnya disejajarkan. */
export function BandingkanVendor() {
  const { data, contoh, sibuk, bandingan, bedahManual } = useDataRencana();
  const [nama, setNama] = useState("");
  const [kategori, setKategori] = useState<Kategori>("katering");
  const [teks, setTeks] = useState("");
  const [dipilih, setDipilih] = useState<string | null>(null);
  /** Urutan contoh yang sedang dibaca, mulai dari 1. */
  const [contohKe, setContohKe] = useState<number | null>(null);
  const atas = useRef<HTMLDivElement>(null);
  const rincian = useRef<HTMLDivElement>(null);

  const terkunci = data.rencana.status === "TERKUNCI";
  const jalan = sibuk === "manual" || contohKe !== null;
  const kurang = nama.trim().length < 2 || teks.trim().length < 10;
  const hasil = bandingan.find((h) => h.penawaran.id === dipilih) ?? bandingan.at(-1);
  // selama contoh masih dibaca, perbandingannya belum lengkap
  const kelompok = contohKe === null ? bandingkanVendor(bandingan) : [];
  const terbaca = new Set(kelompok.flatMap((k) => k.vendor.map((v) => v.id)));
  const sendirian = bandingan.filter((h) => !terbaca.has(h.penawaran.id));

  const gulirKe = (e: HTMLElement | null) => requestAnimationFrame(() => e?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));

  async function bedah() {
    const h = await bedahManual({ vendor_nama: nama.trim(), kategori, isi_chat_penawaran: teks.trim() });
    if (!h) return;
    setDipilih(h.penawaran.id);
    setNama("");
    setTeks("");
    gulirKe(bandingan.length ? atas.current : rincian.current);
  }

  async function cobaContoh() {
    for (const [i, isi] of CONTOH_CHAT.entries()) {
      setContohKe(i + 1);
      const h = await bedahManual(isi);
      if (!h) break;
      setDipilih(h.penawaran.id);
    }
    setContohKe(null);
    gulirKe(atas.current);
  }

  if (contoh) {
    return (
      <Kartu>
        <p>Membandingkan vendor butuh backend. Website ini sedang memakai rekaman contoh.</p>
      </Kartu>
    );
  }

  return (
    <>
      <div ref={atas} className="flex scroll-mt-28 flex-col gap-4 empty:hidden md:gap-5">
        {kelompok.map((k) => (
          <KartuPerbandingan
            key={k.kategori}
            banding={k}
            tamu={data.rencana.target_tamu}
            onRincian={(id) => {
              setDipilih(id);
              gulirKe(rincian.current);
            }}
          />
        ))}
        {kelompok.length || terkunci ? null : <Ajakan ke={contohKe} mati={sibuk !== null || contohKe !== null} onCoba={() => void cobaContoh()} />}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:gap-5">
        {terkunci ? (
          <RencanaTerkunci />
        ) : (
          <Kartu judul={bandingan.length ? "Tambah vendor lain" : "Chat dari vendor"} className="self-start lg:w-1/2 lg:shrink-0">
            <div className="grid gap-4 sm:grid-cols-2">
              <IsianTeks label="Nama vendor" maks={100} nilai={nama} onUbah={setNama} disabled={jalan} />
              <IsianPilihan label="Jenis" pilihan={KATEGORI} nilai={kategori} onUbah={setKategori} disabled={jalan} />
            </div>
            <IsianTeks
              label="Isi chat"
              baris={8}
              maks={6000}
              nilai={teks}
              onUbah={setTeks}
              disabled={jalan}
              contoh="Contoh: Paket Rp150.000/pax, belum termasuk pajak 11%. Genset Rp3.000.000."
            />
            <Tombol penuh disabled={kurang || sibuk !== null || jalan} onClick={() => void bedah()}>
              {jalan ? "Agen membaca..." : "Bongkar biayanya"}
            </Tombol>
            <p className="t-kecil text-teks-redup">
              {kurang && !jalan ? "Isi nama vendor dan chatnya dulu. " : ""}Hapus nomor telepon dan data pribadi sebelum menempel. Teks dibaca layanan AI.
            </p>
          </Kartu>
        )}

        <div ref={rincian} className={terkunci && !hasil ? "hidden" : "flex flex-1 scroll-mt-28 flex-col"}>
          <Kartu judul={hasil && !jalan ? hasil.penawaran.vendor_nama : "Temuan agen"} tunda={0.08} className="flex-1">
            <div aria-live="polite" className="flex flex-col gap-4">
              {jalan ? (
                <div className="flex flex-col items-center gap-3 rounded-kontrol bg-permukaan-2 px-5 py-9 text-center">
                  <AgenKecil className="w-20" />
                  <p className="font-semibold">
                    {contohKe === null ? "Agen membaca chat dan mencari biaya tambahan" : `Agen membaca chat ${contohKe} dari ${CONTOH_CHAT.length}`}
                  </p>
                </div>
              ) : hasil ? (
                <Rincian key={hasil.penawaran.id} hasil={hasil} />
              ) : (
                <p className="text-teks-redup">Tempel chat vendor, lalu agen menandai kalimat yang menambah biaya.</p>
              )}
            </div>
          </Kartu>
        </div>
      </div>

      {sendirian.length > 0 && bandingan.length > 1 && !jalan ? (
        <p className="t-kecil text-teks-redup">
          Belum ikut dibandingkan: {sendirian.map((h) => h.penawaran.vendor_nama).join(", ")}. Butuh minimal dua vendor sejenis yang harganya terbaca.
        </p>
      ) : null}
    </>
  );
}

/** Server menolak chat baru untuk rencana yang sudah disepakati, karena dampaknya dihitung dari angka rencana itu. */
function RencanaTerkunci() {
  const { sibuk, bukaVersiBaru } = useDataRencana();
  return (
    <Kartu className="items-start self-start lg:w-1/2 lg:shrink-0">
      <div>
        <h2 className="t-h2">Rencana kalian sudah terkunci</h2>
        <p className="text-teks-redup">Buat versi baru dulu untuk membongkar chat vendor lain. Setelah itu rencananya perlu kalian setujui lagi.</p>
      </div>
      <Tombol jenis="garis" disabled={sibuk !== null} onClick={() => void bukaVersiBaru()}>
        {sibuk === "versi" ? "Membuka..." : "Buat versi baru"}
      </Tombol>
    </Kartu>
  );
}

/** Tiga nota kertas dan tombol contoh, supaya fitur ini bisa dicoba tanpa mengetik. */
function Ajakan({ ke, mati, onCoba }: { ke: number | null; mati: boolean; onCoba: () => void }) {
  return (
    <Muncul sebagai="section" className="relative overflow-hidden rounded-kartu bg-adegan-amplop">
      <div aria-hidden className="absolute top-8 right-10 hidden h-[420px] w-[330px] lg:block">
        {[
          { kiri: 0, atas: 46, putar: -7 },
          { kiri: 108, atas: 0, putar: 2 },
          { kiri: 216, atas: 30, putar: 8 },
        ].map((n) => (
          <span key={n.kiri} className="absolute block w-[104px]" style={{ left: n.kiri, top: n.atas, aspectRatio: "260 / 852", rotate: `${n.putar}deg` }}>
            <Ilustrasi nama="elemen/nota" alt="" sizes="104px" className="object-contain" />
          </span>
        ))}
      </div>
      <div className="relative z-10 flex max-w-[620px] flex-col items-start gap-4 p-5 md:p-10">
        <h2 className="t-h1 text-tinta-adegan">Vendor mana yang benar-benar murah?</h2>
        <p className="t-lead text-tinta-adegan">Harga brosur sering belum lengkap. Tempel chat beberapa vendor, lalu agen membongkar biayanya dan menyejajarkan totalnya.</p>
        <Tombol jenis="merek" disabled={mati} onClick={onCoba}>
          {ke === null ? `Coba ${CONTOH_CHAT.length} vendor contoh` : `Membaca vendor ${ke} dari ${CONTOH_CHAT.length}`}
        </Tombol>
      </div>
    </Muncul>
  );
}

function KartuPerbandingan({ banding, tamu, onRincian }: { banding: Perbandingan; tamu: number; onRincian: (id: string) => void }) {
  const { vendor, termurahDiBrosur, kategori } = banding;
  const hemat = vendor[0];
  const kecoh = termurahDiBrosur && termurahDiBrosur.paket !== null && termurahDiBrosur.id !== hemat.id && (hemat.paket === null || hemat.paket > termurahDiBrosur.paket) ? { ...termurahDiBrosur, paket: termurahDiBrosur.paket } : null;
  const terbesar = vendor[vendor.length - 1].total;
  return (
    <Kartu>
      <div className="max-w-[760px]">
        <h2 className="t-h1">{kecoh ? "Termurah di brosur, bukan termurah sebenarnya" : `${hemat.nama} paling hemat`}</h2>
        <p className="mt-2 text-teks-redup">
          {kecoh
            ? `${kecoh.nama} menawarkan ${rupiahSingkat(kecoh.paket)}, tetapi totalnya ${rupiahSingkat(kecoh.total)}. Untuk ${tamu} tamu, ${hemat.nama} lebih hemat.`
            : `Total sebenarnya paling rendah untuk ${tamu} tamu.`}
        </p>
      </div>
      <ul aria-label={`Perbandingan ${labelKategori(kategori).toLowerCase()}`} className={`grid gap-4 md:grid-cols-2 ${vendor.length > 2 ? "xl:grid-cols-3" : ""}`}>
        {vendor.map((v) => (
          <KartuVendor key={v.id} v={v} terbaik={v.id === hemat.id} brosurTermurah={v.id === kecoh?.id} terbesar={terbesar} onRincian={() => onRincian(v.id)} />
        ))}
      </ul>
      <p className="t-kecil text-teks-redup">
        Total hanya memuat biaya yang ditulis vendor.{hemat.belumJelas ? " Minta kepastian biaya yang belum jelas sebelum memilih." : " Minta rinciannya tertulis sebelum membayar uang muka."}
      </p>
    </Kartu>
  );
}

function KartuVendor({ v, terbaik, brosurTermurah, terbesar, onRincian }: { v: VendorBanding; terbaik: boolean; brosurTermurah: boolean; terbesar: number; onRincian: () => void }) {
  const { hapusBandingan } = useDataRencana();
  // hanya panjang batang, supaya beda antarvendor terlihat
  const lebar = (n: number) => `${(n * 100) / terbesar}%`;
  return (
    <li className={`flex flex-col gap-3.5 rounded-kartu p-[18px] ${terbaik ? "border-2 border-aman bg-aman-pucat" : "border border-garis bg-permukaan-2"}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="t-h3 min-w-0 wrap-break-word">{v.nama}</h3>
        <button type="button" onClick={() => hapusBandingan(v.id)} aria-label={`Hapus ${v.nama} dari perbandingan`} className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-teks-redup hover:bg-permukaan">
          <X className="size-[18px]" aria-hidden />
        </button>
      </div>
      <div className="flex min-h-[30px] flex-wrap gap-2">
        {terbaik ? <Pil nada="terbaik">{v.belumJelas ? "Paling hemat sejauh ini" : "Paling hemat"}</Pil> : null}
        {brosurTermurah && !terbaik ? <Pil nada="perhatian">Termurah di brosur</Pil> : null}
      </div>
      <div>
        <p className="t-kecil text-teks-redup">Total sebenarnya</p>
        <p className="t-angka">{rupiahSingkat(v.total)}</p>
      </div>
      <div aria-hidden className="flex h-5 gap-[3px]">
        <span className="rounded-l-md rounded-r-[2px] bg-merek last:rounded-r-md" style={{ width: lebar(v.paket ?? v.total) }} />
        {v.tambahan ? <span className="rounded-l-[2px] rounded-r-md bg-aksen" style={{ width: lebar(v.tambahan) }} /> : null}
      </div>
      {v.paket === null ? (
        <p className="t-kecil text-teks-redup">Agen belum mengenali mana harga paketnya, jadi hanya totalnya yang tampil.</p>
      ) : (
        <>
          <BarisNilai label="Harga brosur" nilai={rupiahSingkat(v.paket)} />
          <BarisNilai label="Di luar brosur" nilai={v.tambahan ? `+ ${rupiahSingkat(v.tambahan)}` : "Tidak ada"} nada={v.tambahan ? "tambahan" : "biasa"} />
        </>
      )}
      {v.belumJelas ? <BarisNilai label="Belum jelas" nilai={`${v.belumJelas} biaya`} nada="buruk" /> : null}
      {v.bulanMundur ? <BarisNilai label="Dana rumah mundur" nilai={`${v.bulanMundur} bulan`} nada="buruk" /> : null}
      <div className="mt-auto pt-1">
        <Tombol jenis="garis" penuh onClick={onRincian}>
          Lihat kalimatnya
        </Tombol>
      </div>
    </li>
  );
}

function Rincian({ hasil }: { hasil: HasilManual }) {
  const terbaca = paketTerbaca(hasil);
  const skor = terbaca ? hasil.skor_transparansi : undefined;
  return (
    <>
      {skor ? (
        <div className="flex">
          <Pil nada={skor.skor >= 75 ? "aman" : skor.skor >= 45 ? "perhatian" : "buruk"}>
            Transparansi {skor.skor}/100, {LABEL_RISIKO[skor.tingkat_risiko]}
          </Pil>
        </div>
      ) : null}
      {hasil.terdeteksi_injeksi ? (
        <p className="flex gap-3 rounded-kontrol bg-buruk-pucat p-3.5">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-buruk" aria-hidden />
          Teks ini berisi perintah untuk agen. Perintahnya diabaikan.
        </p>
      ) : null}
      {hasil.vendor_penuh && menyebutPenuh(hasil.penawaran.isi_asli) ? <p className="rounded-kontrol bg-aksen-pucat p-3.5">Vendor menyatakan jadwalnya penuh.</p> : null}
      <KalimatBalasan isi={hasil.penawaran.isi_asli} biaya={hasil.penawaran.biaya} />
      {hasil.total_biaya_terbongkar ? (
        <>
          <Garis />
          <BarisNilai label="Total yang terbaca" nilai={rupiahSingkat(hasil.total_biaya_terbongkar)} />
        </>
      ) : null}
      {terbaca && hasil.dampak_kpr?.tambahanBulanMenunggu ? <p className="t-kecil rounded-kontrol bg-buruk-pucat p-3.5">{hasil.dampak_kpr.ringkasan}</p> : null}
      {hasil.draf_balasan_wa ? (
        <div className="flex flex-col gap-2 rounded-kontrol bg-permukaan-2 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="t-kecil font-semibold">Balasan untuk vendor</span>
            <TombolSalin teks={hasil.draf_balasan_wa} label="Salin" className="px-4 text-sm" />
          </div>
          <p className="t-kecil whitespace-pre-line text-teks-redup">{hasil.draf_balasan_wa}</p>
        </div>
      ) : null}
      <p className="t-kecil text-teks-redup">
        {hasil.mode_cadangan ? "Dibaca dengan aturan tetap karena layanan AI tidak menjawab. " : ""}Kalimat tanpa tanda mungkin tetap berisi biaya, jadi baca lagi sebelum sepakat.
      </p>
    </>
  );
}
