"use client";

import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { bacaAngkaTempelan, posisiKursor } from "@/lib/baca-angka";
import { rupiahPenuh } from "@/lib/format";

const kelas =
  "h-13 w-full rounded-kontrol border border-garis-kuat bg-permukaan px-3 md:px-4 text-base font-semibold text-teks focus-visible:border-merek focus-visible:outline-offset-1 aria-invalid:border-buruk disabled:opacity-70";

/** Kesalahan yang ditemukan saat menyimpan, menurut `kolom`. Isian dengan `kolom` yang sama menampilkannya sendiri. */
export const KesalahanKolom = createContext<Record<string, string>>({});
export const idKolom = (kolom: string) => `isian-${kolom}`;

function useKolom(kolom?: string) {
  const acak = useId();
  const salah = useContext(KesalahanKolom)[kolom ?? ""];
  return { id: kolom ? idKolom(kolom) : acak, salah };
}

function Bingkai({ id, label, salah, panjang, children }: { id: string; label: string; salah?: string; /** Isinya tidak muat di setengah layar ponsel. */ panjang?: boolean; children: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-1 flex-col gap-2 ${panjang ? "max-md:col-span-full" : ""}`}>
      <label htmlFor={id} className="t-kecil text-teks-redup">
        {label}
      </label>
      {children}
      {salah ? (
        <p id={`${id}-galat`} className="t-mini text-buruk">
          {salah}
        </p>
      ) : null}
    </div>
  );
}

/** Mulai angka ini, tulisan rupiah lebih lebar dari satu kolom `kisi-isian` di ponsel. */
const SEPULUH_MILIAR = 10_000_000_000;

type Angka = { kolom?: string; label: string; nilai: number; onUbah: (n: number) => void; satuan: "rupiah" | "bulan" | "tahun" | "tamu" | "%"; maks: number; disabled?: boolean };

/**
 * Isian bilangan bulat. Saat mengetik, huruf dan tanda baca diabaikan, dan angka dibatasi `maks`.
 * Teks tempelan dibaca utuh dan menggantikan isinya, supaya "50.000.000,00" tidak menjadi Rp5 miliar.
 */
export function IsianAngka({ kolom, label, nilai, onUbah, satuan, maks, disabled }: Angka) {
  const { id, salah } = useKolom(kolom);
  const rupiah = satuan === "rupiah";
  const [tempelanGagal, setTempelanGagal] = useState(false);
  const acuan = useRef<HTMLInputElement>(null);
  /** Banyak angka di kanan kursor, dipasang lagi setelah titik ribuan disusun ulang. */
  const diKanan = useRef<number | null>(null);
  const [, gambarUlang] = useState(0);

  useLayoutEffect(() => {
    const el = acuan.current;
    if (diKanan.current === null || !el) return;
    const posisi = posisiKursor(el.value, diKanan.current);
    diKanan.current = null;
    if (document.activeElement === el) el.setSelectionRange(posisi, posisi);
  });

  function ubah(el: HTMLInputElement) {
    const kursor = el.selectionStart ?? el.value.length;
    diKanan.current = el.value.slice(kursor).replace(/\D/g, "").length;
    setTempelanGagal(false);
    // huruf yang diabaikan tidak mengubah nilai, tetapi kursornya tetap harus dikembalikan
    gambarUlang((n) => n + 1);
    onUbah(Math.min(maks, Number(el.value.replace(/\D/g, "").slice(0, 13) || 0)));
  }

  function tempel(teks: string) {
    const n = bacaAngkaTempelan(teks);
    setTempelanGagal(n === null);
    if (n === null) return;
    diKanan.current = 0;
    onUbah(Math.min(maks, n));
  }

  return (
    <Bingkai id={id} label={label} salah={tempelanGagal ? undefined : salah} panjang={rupiah && nilai >= SEPULUH_MILIAR}>
      <div className="relative">
        <input
          ref={acuan}
          id={id}
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          value={rupiah ? rupiahPenuh(nilai) : String(nilai)}
          aria-invalid={tempelanGagal || salah !== undefined || undefined}
          aria-describedby={tempelanGagal || salah ? `${id}-galat` : undefined}
          onChange={(e) => ubah(e.target)}
          onPaste={(e) => {
            e.preventDefault();
            tempel(e.clipboardData.getData("text"));
          }}
          className={`${kelas} tabular-nums ${rupiah ? "" : "pr-16"}`}
        />
        {rupiah ? null : <span className="t-kecil pointer-events-none absolute inset-y-0 right-4 flex items-center text-teks-redup">{satuan}</span>}
      </div>
      {tempelanGagal ? (
        <p id={`${id}-galat`} role="alert" className="t-mini text-buruk">
          Teks yang ditempel tidak terbaca sebagai satu angka. Ketik angkanya saja.
        </p>
      ) : null}
    </Bingkai>
  );
}

export function IsianPilihan<T extends string>({ label, nilai, pilihan, onUbah, disabled }: { label: string; nilai: T; pilihan: { nilai: T; label: string; mati?: boolean }[]; onUbah: (n: T) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <Bingkai id={id} label={label}>
      <select id={id} value={nilai} disabled={disabled} onChange={(e) => onUbah(e.target.value as T)} className={kelas}>
        {pilihan.map((p) => (
          <option key={p.nilai} value={p.nilai} disabled={p.mati}>
            {p.label}
          </option>
        ))}
      </select>
    </Bingkai>
  );
}

export function IsianTeks({ kolom, label, nilai, onUbah, baris, maks, contoh, disabled }: { kolom?: string; label: string; nilai: string; onUbah: (n: string) => void; baris?: number; maks: number; contoh?: string; disabled?: boolean }) {
  const { id, salah } = useKolom(kolom);
  const umum = { id, value: nilai, maxLength: maks, placeholder: contoh, disabled, "aria-invalid": salah ? true : undefined, "aria-describedby": salah ? `${id}-galat` : undefined };
  return (
    <Bingkai id={id} label={label} salah={salah}>
      {baris ? (
        <textarea {...umum} rows={baris} onChange={(e) => onUbah(e.target.value)} className={`${kelas} h-auto resize-y py-3 font-normal`} />
      ) : (
        <input {...umum} onChange={(e) => onUbah(e.target.value)} className={kelas} />
      )}
    </Bingkai>
  );
}
