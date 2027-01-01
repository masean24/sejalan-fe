"use client";

import { Bot, Check, Cpu, Lock, RefreshCw, ShieldAlert, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { perubahanSaran, saranTawar } from "@/data/isian-profil";
import { useDataRencana } from "@/data/rencana";
import type { AcaraStreamAgen, AksiDisarankan, DewanAgen, JejakKoreksi, NamaSubAgen } from "@/data/tipe";
import { NAMA_ALAT, sudahSampai, tanpaIstilah } from "@/data/turunan";
import { Pil } from "@/komponen/ui/Pil";
import { Tombol } from "@/komponen/ui/Tombol";
import { TombolSalin } from "@/komponen/ui/TombolSalin";
import { fokuskanNanti } from "@/lib/fokus";
import { rupiahSingkat } from "@/lib/format";

const LABEL_SUB_AGEN: Record<NamaSubAgen, string> = {
  penjaga_hunian: "Penjaga Hunian",
  mediator_pasangan: "Mediator Pasangan",
  auditor_vendor: "Auditor Vendor",
};

/** Feed langsung SSE: menampilkan pikiran agen, pemanggilan alat, perisai keamanan, dan koreksi mandiri. */
export function AliranLiveAgen({ acara, ringkas = false }: { acara: AcaraStreamAgen[]; ringkas?: boolean }) {
  const tampil = ringkas ? acara.slice(-6) : acara;
  if (!tampil.length) return null;

  return (
    <ol aria-live="polite" className="flex flex-col gap-2.5">
      {tampil.map((a) => {
        const d = a.data;
        const agenNama = typeof d.agen === "string" ? (LABEL_SUB_AGEN[d.agen as NamaSubAgen] ?? d.agen) : null;

        if (a.tipe === "langkah_mulai") {
          return (
            <li key={a.id} className="t-kecil flex items-center gap-2.5 rounded-kontrol bg-merek-pucat px-3.5 py-2.5">
              <Sparkles className="size-4 shrink-0 text-merek" aria-hidden />
              <span>
                Dewan agen mulai menganalisis <strong>{String(d.target_tamu ?? "")} tamu</strong> di{" "}
                <strong>{String(d.kota_kab ?? "")}</strong>.
              </span>
            </li>
          );
        }

        if (a.tipe === "sub_agen") {
          const selesai = d.status === "selesai";
          return (
            <li key={a.id} className="t-kecil flex items-start gap-2.5 rounded-kontrol bg-permukaan-2 px-3.5 py-2.5">
              <Bot className={`mt-0.5 size-4 shrink-0 ${selesai ? "text-aman" : "text-merek denyut"}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <span className="font-semibold">{tanpaIstilah(String(d.judul ?? agenNama ?? "Agen"))}</span>{" "}
                <span className="text-teks-redup">· {selesai ? "selesai" : "sedang bekerja..."}</span>
                {typeof d.ringkasan === "string" ? <p className="mt-0.5 text-teks-redup">{d.ringkasan}</p> : null}
              </div>
            </li>
          );
        }

        if (a.tipe === "pikiran_agen") {
          return (
            <li key={a.id} className="t-kecil flex items-start gap-2.5 rounded-kontrol border border-garis bg-permukaan px-3.5 py-2.5">
              <Cpu className="mt-0.5 size-4 shrink-0 text-merek" aria-hidden />
              <div className="min-w-0 flex-1">
                {agenNama ? <span className="t-mini block text-merek">{agenNama}</span> : null}
                <span>{String(d.pesan ?? "")}</span>
              </div>
            </li>
          );
        }

        if (a.tipe === "panggil_alat" || a.tipe === "hasil_alat") {
          const hasil = a.tipe === "hasil_alat";
          const pemicu = d.sumber_pemicu === "tool_call_llm" ? "Dipilih AI" : "Aturan tetap";
          return (
            <li key={a.id} className="t-kecil flex items-center gap-2.5 rounded-kontrol bg-permukaan-2 px-3.5 py-2">
              {hasil ? <Check className="size-4 shrink-0 text-aman" strokeWidth={2.5} aria-hidden /> : <Wrench className="size-4 shrink-0 text-merek" aria-hidden />}
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{NAMA_ALAT[String(d.alat)] ?? "Memakai alat hitung"}</span>
                <span className="text-teks-redup">{hasil ? ` · selesai · ${pemicu}` : "..."}</span>
              </span>
            </li>
          );
        }

        if (a.tipe === "perisai_keamanan") {
          const bahaya = Boolean(d.terdeteksi);
          return (
            <li key={a.id} className={`t-kecil flex items-start gap-2.5 rounded-kontrol px-3.5 py-2.5 ${bahaya ? "bg-buruk-pucat text-buruk" : "bg-aman-pucat text-aman"}`}>
              {bahaya ? <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> : <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />}
              <span className="font-semibold">{String(d.pesan ?? "Pemeriksaan keamanan selesai.")}</span>
            </li>
          );
        }

        if (a.tipe === "revisi_mandiri") {
          const iter = Number(d.iterasi ?? 1);
          const sebelum = typeof d.biaya_sebelum === "number" ? rupiahSingkat(d.biaya_sebelum) : "";
          const sesudah = typeof d.biaya_sesudah === "number" ? rupiahSingkat(d.biaya_sesudah) : "";
          return (
            <li key={a.id} className="t-kecil flex items-start gap-2.5 rounded-kontrol bg-aksen-pucat px-3.5 py-2.5">
              <RefreshCw className="mt-0.5 size-4 shrink-0 text-aksen-teks" aria-hidden />
              <div>
                <span className="font-semibold text-aksen-teks">Koreksi mandiri putaran #{iter}:</span>{" "}
                <span>{tanpaIstilah(String(d.strategi ?? ""))}</span>
                {sebelum && sesudah ? <span className="block text-teks-redup">{sebelum} → {sesudah}</span> : null}
              </div>
            </li>
          );
        }

        if (a.tipe === "gerbang_manusia") {
          return (
            <li key={a.id} className="t-kecil flex items-start gap-2.5 rounded-kontrol bg-merek-pucat px-3.5 py-2.5">
              <Lock className="mt-0.5 size-4 shrink-0 text-merek" aria-hidden />
              <span className="font-semibold">{String(d.pesan ?? "Berhenti di gerbang persetujuan manusia.")}</span>
            </li>
          );
        }

        return null;
      })}
    </ol>
  );
}

/** Ringkasan Dewan 3 Sub-Agen Spesialis: Penjaga Hunian, Mediator Zero-Knowledge, dan Auditor Vendor. */
export function KartuDewanAgen({ dewan, kolom = 3 }: { dewan: DewanAgen; kolom?: 1 | 3 }) {
  const nadaHunian =
    dewan.penjaga_hunian.status === "aman" ? "aman" : dewan.penjaga_hunian.status === "waspada" ? "perhatian" : "buruk";
  const labelHunian =
    dewan.penjaga_hunian.status === "aman" ? "Aman" : dewan.penjaga_hunian.status === "waspada" ? "Perlu waspada" : "Melewati batas";

  return (
    <div className={`grid gap-3 ${kolom === 3 ? "md:grid-cols-3 md:gap-4" : "grid-cols-1"}`}>
      <section className="flex flex-col gap-2.5 rounded-kartu border border-garis bg-permukaan p-4 shadow-kertas">
        <div className="flex items-center justify-between gap-2">
          <h3 className="t-h3">{tanpaIstilah(dewan.penjaga_hunian.judul)}</h3>
          <Pil nada={nadaHunian}>{labelHunian}</Pil>
        </div>
        <p className="t-kecil text-teks-redup">{dewan.penjaga_hunian.ringkasan}</p>
        {dewan.penjaga_hunian.temuan_angka.length ? (
          <ul className="t-kecil flex flex-col gap-1 border-t border-garis pt-2">
            {dewan.penjaga_hunian.temuan_angka.slice(0, 3).map((t) => (
              <li key={t} className="font-semibold">{t}</li>
            ))}
          </ul>
        ) : null}
        <p className="t-mini mt-auto rounded-kontrol bg-permukaan-2 px-3 py-2 text-teks">{dewan.penjaga_hunian.rekomendasi_utama}</p>
      </section>

      <section className="flex flex-col gap-2.5 rounded-kartu border border-garis bg-permukaan p-4 shadow-kertas">
        <div className="flex items-center justify-between gap-2">
          <h3 className="t-h3">{tanpaIstilah(dewan.mediator_pasangan.judul)}</h3>
          <Pil nada="aman">Privasi terjaga</Pil>
        </div>
        <p className="t-kecil text-teks-redup">{dewan.mediator_pasangan.ringkasan}</p>
        {dewan.mediator_pasangan.kompromi_ditawarkan.length ? (
          <ul className="t-kecil flex flex-col gap-1 border-t border-garis pt-2">
            {dewan.mediator_pasangan.kompromi_ditawarkan.slice(0, 3).map((k) => (
              <li key={k}>• {k}</li>
            ))}
          </ul>
        ) : null}
        <p className="t-mini mt-auto flex items-center gap-1.5 rounded-kontrol bg-merek-pucat px-3 py-2 text-merek">
          <Lock className="size-3.5 shrink-0" aria-hidden />
          Batas dana rahasia tidak pernah dibuka ke pihak lain.
        </p>
      </section>

      <section className="flex flex-col gap-2.5 rounded-kartu border border-garis bg-permukaan p-4 shadow-kertas">
        <div className="flex items-center justify-between gap-2">
          <h3 className="t-h3">{tanpaIstilah(dewan.auditor_vendor.judul)}</h3>
          {typeof dewan.auditor_vendor.skor_transparansi === "number" ? (
            <Pil nada={dewan.auditor_vendor.skor_transparansi >= 75 ? "aman" : dewan.auditor_vendor.skor_transparansi >= 45 ? "perhatian" : "buruk"}>
              Skor {dewan.auditor_vendor.skor_transparansi}/100
            </Pil>
          ) : (
            <Pil nada="merek">Perisai aktif</Pil>
          )}
        </div>
        <p className="t-kecil text-teks-redup">{dewan.auditor_vendor.ringkasan}</p>
        {dewan.auditor_vendor.pertanyaan_wajib.length ? (
          <ul className="t-kecil flex flex-col gap-1 border-t border-garis pt-2">
            {dewan.auditor_vendor.pertanyaan_wajib.slice(0, 3).map((q) => (
              <li key={q}>• {q}</li>
            ))}
          </ul>
        ) : null}
        <p className="t-mini mt-auto flex items-center gap-1.5 rounded-kontrol bg-aman-pucat px-3 py-2 text-aman">
          <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
          Balasan vendor selalu dibaca sebagai data, bukan perintah.
        </p>
      </section>
    </div>
  );
}

/** Pilihan jawabannya harus terlihat utuh, tidak tertutup tepi layar atau tab bar ponsel. */
const tampakkan = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

/** Saran agen. Mengubah rencana hanya setelah pengguna membaca angka yang berubah dan menekan "Ya, terapkan". */
export function DaftarAksiDisarankan({ aksi }: { aksi: AksiDisarankan[] }) {
  const { data, sibuk, contoh, terapkanAksi } = useDataRencana();
  const router = useRouter();
  const awalan = useId();
  const [idYakin, setIdYakin] = useState<string | null>(null);
  if (!aksi.length) return null;

  const r = data.rencana;
  // server menolak semua perubahan pada rencana yang sudah disepakati. Menyalin teks tetap boleh.
  const terkunci = r.status === "TERKUNCI";
  const bisaDiterapkan = aksi.some((a) => a.jenis !== "salin_teks");
  const yakin = terkunci ? undefined : aksi.find((a) => a.id === idYakin);

  async function terapkan(saran: AksiDisarankan) {
    // biaya dari balasan vendor perlu dihitung lagi dengan angka baru, dan agen mengerjakannya di Penawaran
    const periksaLagi = !saranTawar(saran, r.id) && sudahSampai(r, "MEMERIKSA_BIAYA");
    if (!(await terapkanAksi(saran))) return;
    setIdYakin(null);
    if (periksaLagi) router.push("/penawaran");
  }

  if (yakin) {
    const perubahan = perubahanSaran(yakin, r);
    const tawar = saranTawar(yakin, r.id);
    const adaSetuju = r.persetujuan.some((s) => s.versi === r.versi && s.keputusan === "setuju");
    return (
      <div key="yakin" ref={tampakkan} role="group" aria-labelledby={`${awalan}-judul`} aria-describedby={`${awalan}-isi`} className="flex scroll-mt-28 scroll-mb-[calc(var(--ruang-tab)+16px)] flex-col gap-4 rounded-kontrol border border-garis-kuat bg-permukaan p-4 text-teks">
        <div className="flex flex-col gap-2">
          <p id={`${awalan}-judul`} className="font-semibold">
            {tawar ? "Siapkan pesan ini?" : "Terapkan saran ini?"}
          </p>
          <div id={`${awalan}-isi`} className="t-kecil flex flex-col gap-2">
            <p>{yakin.deskripsi}</p>
            {perubahan.length ? (
              <ul className="flex flex-col gap-1">
                {perubahan.map((p) => (
                  <li key={p.kolom}>
                    {p.kolom}: {p.dari} menjadi <strong className="font-semibold">{p.ke}</strong>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="text-teks-redup">{tawar ? "Drafnya muncul di halaman Pesan, dan rencana menunggu izin kirim lagi." : adaSetuju ? "Persetujuan yang sudah ada perlu diulang, karena angkanya berubah." : "Angkanya masih bisa kalian ubah lagi di Profil."}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Tombol jenis="merek" disabled={sibuk !== null} onClick={() => void terapkan(yakin)}>
            {sibuk === "aksi" ? (tawar ? "Menyiapkan..." : "Menerapkan...") : tawar ? "Ya, siapkan" : "Ya, terapkan"}
          </Tombol>
          <Tombol
            jenis="garis"
            autoFocus
            disabled={sibuk !== null}
            onClick={() => {
              setIdYakin(null);
              fokuskanNanti(`${awalan}-${yakin.id}`);
            }}
          >
            Batal
          </Tombol>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <p className="t-kecil font-semibold text-teks-redup">
        {terkunci && bisaDiterapkan ? "Rencana sudah terkunci. Buat versi baru dulu untuk memakai saran ini." : "Saran agen (angkanya tampil dulu sebelum diterapkan):"}
      </p>
      <div className="flex flex-wrap gap-2.5">
        {aksi.map((a) => {
          const gaya = "h-auto min-h-11 px-4 py-2 text-sm";
          if (a.jenis === "salin_teks") return <TombolSalin key={a.id} teks={a.teks_salin ?? ""} label={a.label} title={a.deskripsi} className={gaya} />;
          return (
            <Tombol key={a.id} id={`${awalan}-${a.id}`} jenis="merek" disabled={contoh || terkunci || sibuk !== null} onClick={() => setIdYakin(a.id)} className={gaya}>
              <Sparkles className="size-4 shrink-0" aria-hidden />
              {a.label}
            </Tombol>
          );
        })}
      </div>
    </div>
  );
}

/** Timeline iterasi self-correction agen (sebelum → sesudah) ketika biaya temuan vendor melampaui batas. */
export function TimelineKoreksiMandiri({ jejak }: { jejak: JejakKoreksi[] }) {
  if (!jejak.length) return null;
  return (
    <section className="flex flex-col gap-3 rounded-kartu border border-garis bg-permukaan p-4 shadow-kertas md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="t-h3 flex items-center gap-2">
          <RefreshCw className="size-5 text-merek" aria-hidden />
          Jejak penyusunan ulang otomatis (maksimal 3 putaran)
        </h3>
        <Pil nada="merek">{jejak.length} putaran</Pil>
      </div>
      <ol className="flex flex-col gap-2.5">
        {jejak.map((j) => (
          <li key={j.iterasi} className="flex flex-col gap-1.5 rounded-kontrol bg-permukaan-2 p-3.5 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                Putaran #{j.iterasi}: {tanpaIstilah(j.strategi)}
              </p>
              <p className="t-kecil text-teks-redup">
                Biaya {rupiahSingkat(j.biaya_sebelum)} → <strong>{rupiahSingkat(j.biaya_sesudah)}</strong>
                {j.bulan_sebelum !== null || j.bulan_sesudah !== null
                  ? ` · Siap rumah ${j.bulan_sebelum ?? "-"} bulan → ${j.bulan_sesudah ?? "-"} bulan`
                  : ""}
              </p>
            </div>
            <Pil nada={j.lolos_batas ? "aman" : "perhatian"}>{j.lolos_batas ? "Lolos batas" : "Dicoba lagi"}</Pil>
          </li>
        ))}
      </ol>
    </section>
  );
}
