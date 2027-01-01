import type { Klien, Setuju } from "./klien";
import type { Calon, PesanVendor, Rencana } from "./tipe";
import { pihakDenganPeran } from "./turunan";

const draf = (r: Rencana) => r.pesan_vendor.filter((p) => p.arah !== "masuk" && p.status === "draf");

/** Draf yang ditulis untuk versi rencana sebelumnya. Backend tidak mau mengirimnya lagi. Kosong bila masih ada draf yang berlaku. */
export function drafBasi(r: Rencana): PesanVendor[] {
  const semua = draf(r);
  return semua.some((p) => p.versi_rencana === r.versi) ? [] : semua;
}

/**
 * Menyamakan rencana dengan versinya yang sekarang. Saat versi naik, backend tidak lagi memakai skenario dan draf pesan
 * versi lama, tetapi statusnya tetap. Tanpa langkah ini halaman menunggu sesuatu yang tidak akan datang.
 *
 * Yang dikerjakan hanya yang memang kurang, jadi aman dipanggil lagi, termasuk saat versinya naik dari
 * perangkat pasangan atau dari masukan keluarga.
 */
export async function selaraskanVersi(klien: Klien, id: string, peran: Calon): Promise<void> {
  const r = await klien.rencana(id, null);
  // DRAF dihitung agen di halaman Skenario, dan rencana terkunci tidak berubah lagi
  if (r.status === "DRAF" || r.status === "TERKUNCI") return;
  const tarik = (sasaran: Pick<Setuju, "objek" | "objek_id" | "kelompok_id">) =>
    klien.setujui(id, { pihak_id: pihakDenganPeran(r, peran).id, versi: r.versi, ...sasaran, keputusan: "ubah" });

  if (r.status === "MENUNGGU_IZIN_KIRIM") {
    const kelompok = new Set<string>();
    for (const p of drafBasi(r)) {
      if (!p.kelompok_id) await tarik({ objek: "pesan_vendor", objek_id: p.id });
      else if (!kelompok.has(p.kelompok_id)) {
        kelompok.add(p.kelompok_id);
        await tarik({ objek: "pesan_vendor", kelompok_id: p.kelompok_id });
      }
    }
  }
  if (r.skenario.length) return;
  // usulan akhir dihitung dari balasan vendor, jadi agen perlu memeriksanya lagi dengan angka baru
  if (r.status === "MENUNGGU_KUNCI") await tarik({ objek: "rencana_akhir", objek_id: null });
  await klien.hitungSkenario(id);
}
