/** Pola yang sama dengan pemeriksaan email di backend (Zod), supaya alamat yang akan ditolak server ketahuan sebelum draf dibuat. */
const POLA = /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

export const emailSah = (teks: string) => POLA.test(teks.trim());
