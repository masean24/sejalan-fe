"use client";

import { Lock, Store, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { alasanTanpaEmail, pilihanSaluran, vendorDariPaket } from "@/data/pesan-vendor";
import { ambilKlien, useDataRencana } from "@/data/rencana";
import type { KandidatVendorSimulasi, Kategori, OpsiJalankanAgen, OpsiVendor, SaluranPesan } from "@/data/tipe";
import {
  LABEL_KATEGORI_VENDOR,
  bisaPilihKandidat,
  isiBersama,
  kateringBersama,
  pesanKelompok,
  pihakDenganPeran,
  pilihanAwalKandidat,
  setujuBerdua,
  urutKandidatVendor,
} from "@/data/turunan";
import { IsianPilihan, IsianTeks } from "@/komponen/ui/Isian";
import { CATATAN_SKIP, DaftarSetuju, TombolSetuju, TombolSkip, useBisaSkip } from "@/komponen/ui/Persetujuan";
import { Pil } from "@/komponen/ui/Pil";
import { Tab, panelTab } from "@/komponen/ui/Tab";
import { Tombol } from "@/komponen/ui/Tombol";
import { emailSah } from "@/lib/email";
import { rupiahSingkat, tanggalPendek } from "@/lib/format";
import { PesanKeluar, ProsesKirim } from "./Percakapan";

const BILANGAN = ["", "satu", "dua", "tiga"];
export const sebutKatering = (jumlah: number) => `${BILANGAN[jumlah] ?? jumlah} katering`;

const gayaKartu = "muncul flex flex-col gap-5 rounded-kartu border-2 border-dashed border-merek bg-permukaan p-4 md:ml-14 md:p-6";

const TAB_OPSI = [
  { nilai: "simulasi", label: "Vendor simulasi" },
  { nilai: "nyata", label: "Vendor nyata / pilih sendiri" },
] as const;

const PILIHAN_KATEGORI = (Object.entries(LABEL_KATEGORI_VENDOR) as [Kategori, string][]).map(([nilai, label]) => ({ nilai, label }));

const statusKriteria = (masuk: boolean | null) =>
  masuk === true
    ? { nada: "aman" as const, label: "Masuk kriteria" }
    : masuk === false
      ? { nada: "buruk" as const, label: "Lewat batas" }
      : { nada: "merek" as const, label: "Belum dinilai" };

const rentangRupiah = (min: number, maks: number) => (min === maks ? rupiahSingkat(min) : `${rupiahSingkat(min)} – ${rupiahSingkat(maks)}`);

/** Satu angka berarti harga brosur vendor itu sendiri. Kisaran kota bukan harga vendornya, jadi sebutannya dibedakan. */
function hargaKandidat({ kota_kab, perkiraan_total_min: min, perkiraan_total_maks: maks }: KandidatVendorSimulasi) {
  if (min === null || maks === null) return "";
  return ` · ${min === maks ? "Harga brosur" : `Kisaran di ${kota_kab}`} ${rentangRupiah(min, maks)}`;
}

/** Pilihan pengguna di kartu vendor. Disimpan halaman, supaya tidak hilang saat agen gagal atau drafnya ditarik. */
export type IsianVendor = { tab: (typeof TAB_OPSI)[number]["nilai"]; ids: string[]; nama: string; kategori: Kategori; saluran: SaluranPesan; email: string };

/** Sebelum agen menulis: tampilkan opsi masuk kriteria agar manusia memilih vendor lebih dulu. `galat` berisi alasan server menolak pilihan sebelumnya. */
export function PilihOpsiVendor({ opsi, awal, galat, onKirim }: { opsi: OpsiVendor; awal?: IsianVendor; galat: string | null; onKirim: (isi: IsianVendor) => void }) {
  const { data, contoh, modeNyata, sibuk, jalankanAgen } = useDataRencana();
  // vendor simulasi hanya untuk rencana contoh
  const demo = opsi.mode_demo && !modeNyata;
  const kandidat = demo ? urutKandidatVendor(opsi.kandidat_simulasi) : [];
  const punyaSimulasi = kandidat.length > 0;
  const [isi, setIsi] = useState<IsianVendor>(
    () => awal ?? { tab: punyaSimulasi ? "simulasi" : "nyata", ids: pilihanAwalKandidat(kandidat, demo), nama: "", kategori: "katering", saluran: contoh ? "simulasi" : "portal_vendor", email: "" },
  );
  const { tab, ids: terpilihIds, nama: vendorNama, kategori, saluran, email: emailTujuan } = isi;
  const ganti = (x: Partial<IsianVendor>) => setIsi((s) => ({ ...s, ...x }));
  const [emailAktif, setEmailAktif] = useState<boolean | null>(null);
  const formulir = useRef<HTMLDivElement>(null);
  const kotakGalat = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (contoh) return;
    let aktif = true;
    void ambilKlien()
      .then((k) => k.emailAktif())
      .catch(() => false)
      .then((ok) => {
        if (aktif) setEmailAktif(ok);
      });
    return () => {
      aktif = false;
    };
  }, [contoh]);

  // tombolnya ada di akhir kartu yang panjang, jadi alasan penolakannya dibawa ke layar
  useEffect(() => {
    if (!galat) return;
    kotakGalat.current?.focus({ preventScroll: true });
    kotakGalat.current?.scrollIntoView({ block: "center" });
  }, [galat]);

  function ubahPilihan(id: string) {
    const item = kandidat.find((v) => v.id === id);
    if (terpilihIds.includes(id)) ganti({ ids: terpilihIds.filter((x) => x !== id) });
    else if (item && bisaPilihKandidat(item, terpilihIds, kandidat, demo)) ganti({ ids: [...terpilihIds, id] });
  }

  /** Mengisi formulir dari daftar harga, lalu mengantar ke formulirnya karena letaknya bisa jauh dari baris yang ditekan. */
  function pakaiAcuan(nama: string, jenis: Kategori) {
    ganti({ tab: "nyata", nama, kategori: jenis });
    requestAnimationFrame(() => {
      formulir.current?.focus({ preventScroll: true });
      formulir.current?.scrollIntoView({ block: "center" });
    });
  }

  function kirim(pilihan: OpsiJalankanAgen) {
    onKirim(isi);
    void jalankanAgen(pilihan);
  }

  const lewatEmail = saluran === "email_resend";
  const emailValid = emailSah(emailTujuan);
  const tanpaEmail = alasanTanpaEmail({ modeNyata, pasanganGabung: pihakDenganPeran(data.rencana, "calon_b").terhubung_perangkat === true, emailAktif });
  const peringatan = galat ? (
    <p ref={kotakGalat} role="alert" tabIndex={-1} className="flex items-start gap-3 rounded-kontrol bg-buruk-pucat p-3.5 outline-none">
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-buruk" aria-hidden />
      {galat}
    </p>
  ) : null;

  return (
    <li className={gayaKartu}>
      <div className="flex flex-col gap-2">
        <h2 className="t-h3">Pilih vendor yang mau ditanyai</h2>
        <p className="text-teks-redup">
          Agen menunjukkan opsi yang masuk kriteria. Pilih vendor yang ingin ditanyai, lalu agen menyiapkan draf pesannya. Tidak ada yang terkirim sebelum kalian berdua setuju.
        </p>
        {opsi.batas_anggaran_pesta !== null ? (
          <div className="flex pt-1">
            <Pil nada="merek">Batas anggaran pesta: {rupiahSingkat(opsi.batas_anggaran_pesta)}</Pil>
          </div>
        ) : null}
      </div>

      {punyaSimulasi ? <Tab label="Sumber vendor" pilihan={TAB_OPSI} nilai={tab} onUbah={(t) => ganti({ tab: t })} panel="opsi-vendor" className="max-w-[460px]" /> : null}

      <div {...(punyaSimulasi ? panelTab("opsi-vendor", tab) : {})} className="flex flex-col gap-4">
        {tab === "simulasi" && punyaSimulasi ? (
          <>
            <p className="t-kecil text-teks-redup">
              Harga brosur belum termasuk biaya tambahan.
              {kandidat.filter((v) => v.bisa_ditanyai_bersama).length > 1 ? " Sampai tiga katering bisa ditanyai sekaligus. Untuk jenis lain, pilih satu vendor." : " Pilih satu vendor."}
            </p>
            <ul aria-label="Kandidat vendor simulasi" className="flex flex-col gap-2.5">
              {kandidat.map((v) => {
                const dipilih = terpilihIds.includes(v.id);
                const boleh = bisaPilihKandidat(v, terpilihIds, kandidat, demo);
                const status = statusKriteria(v.masuk_kriteria);
                const idCek = `vendor-${v.id}`;
                return (
                  <li key={v.id} className={`rounded-kontrol border p-3 ${dipilih ? "border-merek bg-merek-pucat" : "border-garis bg-permukaan-2"}`}>
                    <label htmlFor={idCek} className="flex cursor-pointer items-start gap-3">
                      <input
                        id={idCek}
                        type="checkbox"
                        checked={dipilih}
                        disabled={sibuk !== null || !boleh}
                        onChange={() => ubahPilihan(v.id)}
                        className="mt-1 size-5 shrink-0 accent-merek"
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="min-w-0 font-semibold wrap-break-word">{v.nama}</span>
                          <Pil nada={status.nada}>{status.label}</Pil>
                        </span>
                        <span className="t-mini text-teks-redup">
                          {LABEL_KATEGORI_VENDOR[v.kategori]}
                          {hargaKandidat(v)}
                        </span>
                        <span className="t-mini text-teks-redup">{v.alasan_kriteria}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {peringatan}
            <div className="flex flex-wrap gap-3">
              <Tombol disabled={sibuk !== null || terpilihIds.length === 0} onClick={() => kirim({ vendor_ids: terpilihIds })}>
                Siapkan draf pesan
              </Tombol>
            </div>
          </>
        ) : (
          <>
            {opsi.acuan_vendor_nyata.length > 0 ? (
              <div className="flex flex-col gap-2">
                <p className="t-kecil font-semibold text-teks-redup">Acuan harga vendor nyata di {opsi.kota_kab}</p>
                <ul aria-label="Acuan vendor nyata" className="flex flex-col gap-2">
                  {opsi.acuan_vendor_nyata.map((a) => {
                    const status = statusKriteria(a.masuk_kriteria);
                    return (
                      <li key={`${a.kategori}-${a.nama_item}`} className="flex flex-col gap-2 rounded-kontrol bg-permukaan-2 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="min-w-0 font-semibold wrap-break-word">{a.nama_item}</span>
                          <Pil nada={status.nada}>{status.label}</Pil>
                        </div>
                        <p className="t-mini text-teks-redup">
                          {LABEL_KATEGORI_VENDOR[a.kategori]} · Perkiraan {rentangRupiah(a.perkiraan_total_min, a.perkiraan_total_maks)}
                        </p>
                        <p className="t-mini text-teks-redup">{a.alasan_kriteria}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="t-mini text-teks-redup">
                            {a.sumber_url?.startsWith("https://") ? (
                              <a href={a.sumber_url} target="_blank" rel="noreferrer" className="font-semibold text-aksen-teks underline underline-offset-2">
                                Sumber
                              </a>
                            ) : (
                              "Data contoh"
                            )}
                            {a.diambil_pada ? ` · ${tanggalPendek(a.diambil_pada)}` : ""}
                          </span>
                          <Tombol
                            jenis="garis"
                            disabled={sibuk !== null}
                            onClick={() => pakaiAcuan(a.nama_item, a.kategori)}
                            className="px-3 text-sm"
                          >
                            Pilih acuan ini
                          </Tombol>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}

            <div ref={formulir} role="group" aria-label="Vendor yang mau ditanyai" tabIndex={-1} className="grid gap-4 rounded-kontrol sm:grid-cols-2">
              <IsianTeks label="Nama vendor" maks={100} nilai={vendorNama} onUbah={(nama) => ganti({ nama })} contoh="Mis. Katering Melati" disabled={sibuk !== null} />
              <IsianPilihan label="Kategori" pilihan={PILIHAN_KATEGORI} nilai={kategori} onUbah={(k) => ganti({ kategori: k })} disabled={sibuk !== null} />
              <IsianPilihan label="Saluran kirim" pilihan={pilihanSaluran(modeNyata, tanpaEmail)} nilai={saluran} onUbah={(s) => ganti({ saluran: s })} disabled={sibuk !== null} />
              {lewatEmail ? (
                <IsianTeks label="Alamat email vendor" maks={160} nilai={emailTujuan} onUbah={(email) => ganti({ email })} contoh="nama@vendor.id" disabled={sibuk !== null} />
              ) : null}
            </div>
            {lewatEmail && emailTujuan.trim().length > 0 && !emailValid ? <p className="t-kecil text-buruk">Periksa format alamat email vendor.</p> : null}
            {peringatan}
            <div className="flex flex-wrap gap-3">
              <Tombol
                disabled={sibuk !== null || vendorNama.trim().length < 2 || (lewatEmail && (!emailValid || tanpaEmail !== null))}
                onClick={() =>
                  kirim({
                    vendor_pilihan: {
                      vendor_nama: vendorNama.trim(),
                      kategori,
                      saluran,
                      ...(lewatEmail ? { email_tujuan: emailTujuan.trim() } : {}),
                    },
                  })
                }
              >
                Siapkan draf pesan
              </Tombol>
            </div>
          </>
        )}
      </div>

      {opsi.kombinasi_paket.length > 0 ? (
        <details className="rounded-kontrol border border-garis">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 py-2.5 font-semibold">
            Lihat {opsi.kombinasi_paket.length} kombinasi paket (gedung + katering + WO)
          </summary>
          <p className="t-kecil border-t border-garis px-4 pt-4 text-teks-redup">Tekan salah satu untuk menanyai vendornya.</p>
          <ul className="flex flex-col gap-3 p-4">
            {opsi.kombinasi_paket.map((paket) => (
              <li key={paket.nama_paket} className="flex flex-col gap-2 rounded-kontrol bg-permukaan-2 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{paket.nama_paket}</span>
                  <Pil nada={paket.sesuai_batas ? "aman" : "buruk"}>{paket.sesuai_batas ? "Sesuai batas" : "Lewat batas"}</Pil>
                </div>
                <p className="t-kecil font-semibold tabular-nums">{rentangRupiah(paket.estimasi_min, paket.estimasi_maks)}</p>
                <ul className="flex flex-col gap-1.5">
                  {paket.rincian.map((item, idx) => {
                    const v = vendorDariPaket(item);
                    return (
                      // tautan sumber tidak boleh berada di dalam tombol, jadi ditaruh di pojok atasnya
                      <li key={`${item.kategori}-${item.nama_item}-${idx}`} className="relative">
                        <button
                          type="button"
                          aria-disabled={sibuk !== null || undefined}
                          onClick={() => sibuk === null && pakaiAcuan(v.nama, v.kategori)}
                          className="t-kecil flex w-full flex-col items-start gap-0.5 rounded-kontrol border border-garis bg-permukaan px-3.5 py-2.5 text-left transition-colors hover:border-merek"
                        >
                          <span className="t-mini pr-16 text-teks-redup">{LABEL_KATEGORI_VENDOR[v.kategori]}</span>
                          <span className="font-semibold wrap-anywhere">{item.nama_item}</span>
                          <span className="tabular-nums">{rupiahSingkat(item.perkiraan)}</span>
                        </button>
                        {item.sumber_url?.startsWith("https://") ? (
                          <a href={item.sumber_url} target="_blank" rel="noreferrer" aria-label={`Sumber harga ${v.nama}`} className="t-mini absolute top-1 right-2 inline-flex min-h-8 items-center px-1.5 font-semibold text-aksen-teks underline underline-offset-2">
                            Sumber
                          </a>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

function BarisKatering({ nama, onKeluarkan, mati }: { nama: string; onKeluarkan?: () => void; mati?: boolean }) {
  return (
    <li className="flex min-h-12 items-center gap-3 rounded-kontrol bg-permukaan-2 py-1.5 pr-2 pl-3.5">
      <Store className="size-5 shrink-0 text-merek" aria-hidden />
      <span className="min-w-0 flex-1 font-semibold wrap-break-word">{nama}</span>
      {onKeluarkan ? (
        <Tombol jenis="garis" disabled={mati} onClick={onKeluarkan} aria-label={`Keluarkan ${nama}`} className="w-12 shrink-0 px-0 text-sm sm:w-auto sm:px-4">
          <X className="size-4" aria-hidden />
          <span className="hidden sm:inline">Keluarkan</span>
        </Tombol>
      ) : null}
    </li>
  );
}

/** Satu pertanyaan untuk beberapa katering. Disetujui dan dikirim sekaligus, tetapi tiap katering bisa dikeluarkan dulu. */
export function KartuKelompok({ kelompokId }: { kelompokId: string }) {
  const { data, sibuk, kirimKelompok, keluarkanVendor, jalankanAgen } = useDataRencana();
  const r = data.rencana;
  const pesan = pesanKelompok(r, kelompokId);
  const dituju = { kelompokId };
  const bisaSkip = useBisaSkip("pesan_vendor", dituju);
  const nama = pesan.map((p) => p.vendor_nama_bebas ?? "Vendor");
  const isi = isiBersama(pesan);
  const jumlahAwal = kateringBersama(r, data.vendor).length;
  const adaYangKeluar = pesan.length < jumlahAwal;

  if (sibuk === "kirim") {
    return (
      <>
        <PesanKeluar pesan={{ ...pesan[0], isi: isi ?? pesan[0].isi }} untuk={nama} proses />
        <ProsesKirim saluran="simulasi" vendor={nama.join(", ")} />
      </>
    );
  }

  return (
    <li className={gayaKartu}>
      <div>
        <h2 className="t-h3">Pertanyaan untuk {sebutKatering(pesan.length)}</h2>
        <p className="t-kecil text-teks-redup">Lewat vendor simulasi. Belum terkirim.</p>
      </div>

      <ul aria-label="Katering yang akan ditanyai" className="flex flex-col gap-2">
        {pesan.map((p, i) => (
          <BarisKatering key={p.id} nama={nama[i]} mati={sibuk !== null} onKeluarkan={() => void keluarkanVendor(p)} />
        ))}
      </ul>

      {isi !== null ? (
        <div className="flex flex-col gap-2">
          <p className="rounded-kontrol bg-merek-pucat p-4 whitespace-pre-line wrap-break-word">{isi}</p>
          {pesan.length > 1 ? <p className="t-kecil text-teks-redup">Isinya sama untuk semua. Hanya nama kateringnya yang berbeda.</p> : null}
        </div>
      ) : (
        pesan.map((p, i) => (
          <div key={p.id} className="flex flex-col gap-2">
            <p className="t-kecil font-semibold">{nama[i]}</p>
            <p className="rounded-kontrol bg-merek-pucat p-4 whitespace-pre-line wrap-break-word">{p.isi}</p>
          </div>
        ))
      )}

      <p className="t-kecil flex items-center gap-3">
        <Lock className="size-5 shrink-0 text-aman" aria-hidden />
        Tabungan, gaji, dan batas dana kalian tidak ikut dikirim.
      </p>

      <div className="flex flex-col gap-4 border-t border-garis pt-5">
        <DaftarSetuju objek="pesan_vendor" objekId={dituju} />
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          {setujuBerdua(r, "pesan_vendor", dituju) ? (
            <Tombol disabled={sibuk !== null} onClick={() => void kirimKelompok(kelompokId)}>
              Kirim ke {sebutKatering(pesan.length)}
            </Tombol>
          ) : (
            <TombolSetuju objek="pesan_vendor" objekId={dituju} kata={pesan.length > 1 ? "Setujui semua" : "Setujui"} />
          )}
          <TombolSkip objek="pesan_vendor" objekId={dituju} />
          {adaYangKeluar ? (
            <Tombol jenis="garis" disabled={sibuk !== null} onClick={() => void jalankanAgen(jumlahAwal)}>
              Tanya {sebutKatering(jumlahAwal)} lagi
            </Tombol>
          ) : null}
        </div>
        <p className="t-kecil text-teks-redup">
          Setelah kalian berdua setuju, tombol kirim muncul di sini.{adaYangKeluar ? " Menambah katering lagi membuat pesan baru, jadi persetujuannya diulang." : ""}
          {bisaSkip ? ` ${CATATAN_SKIP}` : ""}
        </p>
      </div>
    </li>
  );
}
