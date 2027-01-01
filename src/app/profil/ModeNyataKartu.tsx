"use client";

import { ChevronDown, Link2, Plus, Users } from "lucide-react";
import { useState } from "react";
import { useDataRencana } from "@/data/rencana";
import type { TautanKeluarga, UndanganPasangan } from "@/data/tipe";
import { pihakDenganPeran } from "@/data/turunan";
import { IsianAngka, IsianPilihan, IsianTeks } from "@/komponen/ui/Isian";
import { Kartu } from "@/komponen/ui/Kartu";
import { Pil } from "@/komponen/ui/Pil";
import { Tombol } from "@/komponen/ui/Tombol";
import { TombolSalin } from "@/komponen/ui/TombolSalin";
import { tanggalPendek } from "@/lib/format";

const WILAYAH = [
  "DKI Jakarta",
  "Kota Bogor",
  "Kab. Bogor",
  "Kota Depok",
  "Kota Tangerang",
  "Kab. Tangerang",
  "Kota Tangerang Selatan",
  "Kota Bekasi",
  "Kab. Bekasi",
].map((w) => ({ nilai: w, label: w }));

/** Angka utama rencana contoh, dan jalan ke skenario tanpa menggulir sampai akhir formulir. */
export type PintasContoh = { angka: { label: string; nilai: string }[]; onLanjut: () => void };

/**
 * Pengatur Mode Contoh vs Mode Nyata (2 Perangkat), daftar rencana aktif,
 * serta pembuat tautan undangan pasangan (/gabung) dan keluarga (/keluarga).
 */
export function ModeNyataKartu({ pintas }: { pintas?: PintasContoh }) {
  const {
    data,
    daftarRencana,
    contoh,
    modeNyata,
    sibuk,
    pilihRencana,
    mulaiRencanaNyata,
    buatUndanganPasangan,
    buatTautanKeluarga,
  } = useDataRencana();

  const [bukaBuat, setBukaBuat] = useState(false);
  const [namaA, setNamaA] = useState("");
  const [namaB, setNamaB] = useState("");
  const [kota, setKota] = useState(data.rencana.kota_kab);
  const [tamu, setTamu] = useState(data.rencana.target_tamu);

  const [undangan, setUndangan] = useState<UndanganPasangan | null>(null);
  const [tautanKeluarga, setTautanKeluarga] = useState<TautanKeluarga | null>(null);
  const [namaKeluarga, setNamaKeluarga] = useState("Orang Tua");

  if (contoh) return null;

  const r = data.rencana;
  const calonA = pihakDenganPeran(r, "calon_a");
  const calonB = pihakDenganPeran(r, "calon_b");

  const asal = typeof window !== "undefined" ? window.location.origin : "";
  const urlGabung = undangan ? `${asal}${undangan.jalur_gabung}` : "";
  const urlKeluarga = tautanKeluarga ? `${asal}/keluarga?kode=${tautanKeluarga.kode}` : "";

  async function buatNyata() {
    if (namaA.trim().length < 1 || namaB.trim().length < 1) return;
    const ok = await mulaiRencanaNyata({
      nama_calon_a: namaA.trim(),
      nama_calon_b: namaB.trim(),
      kota_kab: kota,
      target_tamu: tamu,
    });
    if (ok) {
      setBukaBuat(false);
      setUndangan(null);
      setTautanKeluarga(null);
    }
  }

  // server menolak masukan baru untuk rencana yang sudah disepakati
  const undangKeluarga = r.status === "TERKUNCI" ? (
    <p className="t-kecil text-teks-redup">Rencana sudah terkunci. Buat versi baru dulu untuk menerima masukan keluarga.</p>
  ) : (
    <>
      <p className="t-mini text-teks-redup">Satu tautan hanya bisa dipakai untuk sekali kirim.</p>
      {tautanKeluarga ? (
        <div className="flex flex-col gap-2">
          <p className="t-mini break-all rounded-kontrol bg-permukaan px-3 py-2 font-mono">{urlKeluarga}</p>
          <TombolSalin jenis="merek" teks={urlKeluarga} label={`Salin tautan (${tautanKeluarga.nama})`} selesai="Tautan tersalin" className="px-4 text-sm" />
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            aria-label="Nama pihak keluarga"
            maxLength={60}
            value={namaKeluarga}
            onChange={(e) => setNamaKeluarga(e.target.value)}
            placeholder="Mis. Orang Tua"
            className="min-h-12 min-w-36 flex-1 rounded-kontrol border border-garis-kuat bg-permukaan px-3 text-base text-teks md:text-sm"
          />
          <Tombol
            jenis="garis"
            disabled={sibuk !== null || namaKeluarga.trim().length < 2}
            onClick={async () => {
              const h = await buatTautanKeluarga(namaKeluarga.trim());
              if (h) setTautanKeluarga(h);
            }}
            className="px-4 text-sm"
          >
            <Link2 className="size-4" aria-hidden />
            {sibuk === "tautan_keluarga" ? "..." : "Buat tautan"}
          </Tombol>
        </div>
      )}
    </>
  );

  return (
    <Kartu>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="t-h3 flex items-center gap-2">
              <Users className="size-5 shrink-0 text-merek" aria-hidden />
              <span className="min-w-0 wrap-anywhere">{modeNyata ? `Rencana nyata · ${calonA.nama} & ${calonB.nama}` : "Mode contoh"}</span>
            </h2>
            <Pil nada={modeNyata ? "aman" : "merek"}>{modeNyata ? "2 Perangkat" : "1 Perangkat"}</Pil>
          </div>
          <p className="t-kecil text-teks-redup">
            {modeNyata
              ? calonB.terhubung_perangkat
                ? `${calonB.nama} sudah terhubung di perangkatnya. Batas dana rahasia terpisah otomatis di server.`
                : `Undang ${calonB.nama} lewat tautan agar mengisi batas rahasia dan menyetujui dari HP-nya sendiri.`
              : pintas
                ? "Angkanya sudah terisi. Langsung pakai, atau ubah dulu di bawah."
                : "Kamu bisa mencoba langsung di 1 perangkat, atau mulai Rencana Nyata 2 perangkat bersama pasanganmu."}
          </p>
          {pintas ? (
            <dl className="mt-3 grid grid-cols-3 gap-2 md:flex md:gap-9">
              {pintas.angka.map((a) => (
                <div key={a.label} className="min-w-0">
                  <dt className="t-mini text-teks-redup">{a.label}</dt>
                  <dd className="font-bold wrap-anywhere tabular-nums">{a.nilai}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 md:shrink-0">
          {pintas ? (
            <Tombol disabled={sibuk !== null} onClick={pintas.onLanjut} className="max-md:w-full">
              {sibuk === "simpan" ? "Menyimpan..." : "Pakai angka ini"}
            </Tombol>
          ) : null}
          {daftarRencana.length > 1 ? (
            <select
              aria-label="Pilih rencana aktif"
              value={r.id}
              aria-disabled={sibuk !== null || undefined}
              onChange={(e) => sibuk === null && void pilihRencana(e.target.value)}
              className="h-11 max-w-full min-w-0 rounded-full border border-garis-kuat bg-permukaan px-4 text-base font-semibold text-teks md:text-sm"
            >
              {daftarRencana.map((x, idx) => (
                <option key={x.id} value={x.id}>
                  {x.mode_demo === false ? `Nyata #${idx + 1}` : `Contoh #${idx + 1}`} · {x.kota_kab} ({x.target_tamu} tamu)
                </option>
              ))}
            </select>
          ) : null}
          <Tombol jenis={modeNyata || pintas ? "garis" : "merek"} disabled={sibuk !== null} onClick={() => setBukaBuat((v) => !v)} className={pintas ? "max-md:w-full" : "px-4 text-sm"}>
            <Plus className="size-4" aria-hidden />
            {bukaBuat ? "Tutup formulir" : "Mulai rencana nyata"}
          </Tombol>
        </div>
      </div>

      {bukaBuat ? (
        <div className="flex flex-col gap-4 rounded-kontrol border border-garis bg-permukaan-2 p-4">
          <p className="t-kecil font-semibold">Buat ruang bersama 2 perangkat (tanpa perlu buat kata sandi)</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <IsianTeks label="Nama kamu (Calon A)" maks={60} nilai={namaA} onUbah={setNamaA} contoh="Mis. Nadia" disabled={sibuk !== null} />
            <IsianTeks label="Nama pasangan (Calon B)" maks={60} nilai={namaB} onUbah={setNamaB} contoh="Mis. Raihan" disabled={sibuk !== null} />
            <IsianPilihan label="Lokasi pesta" pilihan={WILAYAH} nilai={kota} onUbah={setKota} disabled={sibuk !== null} />
            <IsianAngka label="Target tamu" satuan="tamu" maks={5000} nilai={tamu} onUbah={setTamu} disabled={sibuk !== null} />
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Tombol disabled={sibuk !== null || !namaA.trim() || !namaB.trim()} onClick={() => void buatNyata()}>
              {sibuk === "buat_nyata" ? "Membuat ruang..." : "Buat rencana nyata"}
            </Tombol>
            <Tombol jenis="garis" disabled={sibuk !== null} onClick={() => setBukaBuat(false)}>
              Batal
            </Tombol>
          </div>
        </div>
      ) : null}

      {modeNyata ? (
        <div className="grid grid-cols-1 gap-3 border-t border-garis pt-4 md:grid-cols-2">
          <div className="flex flex-col gap-2.5 rounded-kontrol bg-permukaan-2 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="t-kecil font-semibold">Undang pasangan (HP kedua)</span>
              <Pil nada={calonB.terhubung_perangkat ? "aman" : "perhatian"}>{calonB.terhubung_perangkat ? "Terhubung" : "Menunggu"}</Pil>
            </div>
            {undangan ? (
              <div className="flex flex-col gap-2">
                <p className="t-mini break-all rounded-kontrol bg-permukaan px-3 py-2 font-mono">{urlGabung}</p>
                {undangan.berlaku_sampai ? <p className="t-mini text-teks-redup">Berlaku sampai {tanggalPendek(undangan.berlaku_sampai)}.</p> : null}
                <TombolSalin jenis="merek" teks={urlGabung} label="Salin tautan pasangan" selesai="Tautan tersalin" className="px-4 text-sm" />
              </div>
            ) : (
              <Tombol
                jenis="garis"
                disabled={sibuk !== null}
                onClick={async () => {
                  const h = await buatUndanganPasangan();
                  if (h) setUndangan(h);
                }}
                className="px-4 text-sm"
              >
                <Link2 className="size-4" aria-hidden />
                {sibuk === "undangan" ? "Membuat..." : "Buat tautan pasangan"}
              </Tombol>
            )}
          </div>

          <div className="flex flex-col gap-2.5 rounded-kontrol bg-permukaan-2 p-3.5">
            <span className="t-kecil font-semibold">Undang masukan keluarga (tanpa login)</span>
            {undangKeluarga}
          </div>
        </div>
      ) : (
        <details className="group rounded-kontrol border border-garis">
          <summary className="t-kecil flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 py-2.5 font-semibold">
            Undang masukan keluarga
            <ChevronDown className="size-5 shrink-0 text-merek transition-transform duration-200 group-open:rotate-180" aria-hidden />
          </summary>
          <div className="flex flex-col gap-2.5 px-4 pb-4 md:max-w-[560px]">{undangKeluarga}</div>
        </details>
      )}
    </Kartu>
  );
}
