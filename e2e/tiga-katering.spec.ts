import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const BACKEND = `http://localhost:${process.env.E2E_PORT_BACKEND ?? 8799}`;
const RASA = "Rasa Asri Catering (Simulasi)";
const PAWON = "Pawon Kirana Asih (Simulasi)";
const SAJI = "Saji Wening Prasmanan (Simulasi)";

const tombol = (p: Page, nama: string | RegExp) => p.getByRole("main").getByRole("button", { name: nama });
const kartu = (p: Page, nama: string) => p.getByRole("list", { name: "Total tiap katering" }).getByRole("listitem").filter({ has: p.getByRole("heading", { name: nama }) });
/** Judul "Vendor sudah membalas" sudah tampil saat agen masih memeriksa, jadi yang ditunggu tautan hasilnya. */
const hasilSiap = (p: Page) => expect(p.getByRole("main").getByRole("link", { name: "Bandingkan totalnya" })).toBeVisible();
const idRencana = (p: Page) => p.evaluate(() => (JSON.parse(localStorage.getItem("sejalan.rencana_terakhir")!) as { id: string }).id);
const ubahRencana = async (request: APIRequestContext, p: Page, rencana: object) => request.post(`${BACKEND}/api/uji/${await idRencana(p)}`, { data: { rencana } });

async function bukaPesan(page: Page) {
  await page.goto("/skenario");
  await tombol(page, "Setujui untuk berdua").click();
  await expect(page).toHaveURL(/\/pesan$/);
}

/** Sampai semua katering membalas dan agen selesai membandingkan. */
async function sampaiBanding(page: Page) {
  await bukaPesan(page);
  await tombol(page, "Siapkan draf pesan").click();
  await tombol(page, "Setujui untuk berdua").click();
  await tombol(page, "Kirim ke tiga katering").click();
  await hasilSiap(page);
}

test("tiga katering ditanyai bersama, dan tiap tahap tetap ada setelah dimuat ulang", async ({ page }) => {
  await bukaPesan(page);
  await page.reload();
  // harga brosur milik vendor itu sendiri dibedakan dari kisaran harga di kotanya
  const kandidat = page.getByRole("list", { name: "Kandidat vendor simulasi" }).getByRole("listitem");
  await expect(kandidat.filter({ hasText: RASA })).toContainText("Harga brosur Rp60 juta");
  await expect(kandidat.filter({ hasText: SAJI })).toContainText("Harga brosur Rp45 juta");
  await expect(page.getByText("Harga brosur belum termasuk biaya tambahan.")).toBeVisible();
  await expect(kandidat.filter({ hasText: "Aula Taman Teduh" })).toContainText("Kisaran di Kab. Bogor Rp18 juta – Rp35 juta");
  await expect(kandidat.filter({ hasText: "Aula Taman Teduh" })).toContainText("Belum dinilai");
  await tombol(page, "Siapkan draf pesan").click();
  await expect(page.getByRole("heading", { name: "Pertanyaan untuk tiga katering" })).toBeVisible();
  await page.reload();
  const dituju = page.getByRole("list", { name: "Katering yang akan ditanyai" });
  for (const nama of [RASA, PAWON, SAJI]) await expect(dituju.getByText(nama)).toBeVisible();

  // persetujuan satu per satu: tombol kirim baru ada setelah keduanya setuju
  await tombol(page, "Setujui semua sebagai Laki-Laki").click();
  await tombol(page, "Lanjut sebagai Perempuan").click();
  await expect(tombol(page, /^Kirim ke/)).toHaveCount(0);
  await tombol(page, "Setujui semua sebagai Perempuan").click();
  await expect(tombol(page, "Kirim ke tiga katering")).toBeVisible();
  await page.reload();
  await tombol(page, "Kirim ke tiga katering").click();
  await expect(page.getByText(`Dikirim ke ${PAWON}, ${RASA}, ${SAJI}.`)).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Bandingkan totalnya" }).click();

  await expect(page).toHaveURL(/\/penawaran/);
  await expect(page.getByRole("heading", { name: `Agen mengusulkan ${RASA}` })).toBeVisible();
  await page.reload();
  // urutan dari backend tidak diubah
  await expect(page.getByRole("list", { name: "Total tiap katering" }).getByRole("heading")).toHaveText([RASA, PAWON, SAJI]);
  await expect(kartu(page, RASA)).toContainText("Rp75.000.000");
  await expect(kartu(page, RASA)).toContainText("Dipakai");
  await expect(kartu(page, SAJI)).toContainText("Rp45.000.000 belum pasti");
  // satu kalimat vendor bisa berisi dua biaya, tetapi kutipannya cukup tampil sekali
  await expect(kartu(page, SAJI).getByText("Biaya listrik pemanas dan kebersihan menyesuaikan kondisi gedung")).toHaveCount(1);
  await expect(page.getByText("Usaha di daftar ini tidak ditanyai dan tidak ikut membalas.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Total tiap katering" })).not.toContainText("Prasmanan Contoh Nyata");
});

test("satu katering dikeluarkan, dan yang lain tetap bisa dikirim", async ({ page }) => {
  await bukaPesan(page);
  await tombol(page, "Siapkan draf pesan").click();
  await tombol(page, "Setujui semua sebagai Laki-Laki").click();
  await tombol(page, `Keluarkan ${PAWON}`).click();
  await expect(page.getByRole("heading", { name: "Pertanyaan untuk dua katering" })).toBeVisible();
  // katering yang dikeluarkan bisa diajak lagi, dengan pesan dan persetujuan baru
  await tombol(page, "Tanya tiga katering lagi").click();
  await expect(page.getByRole("heading", { name: "Pertanyaan untuk tiga katering" })).toBeVisible();
  await expect(tombol(page, "Setujui semua sebagai Laki-Laki")).toBeVisible();
  await tombol(page, `Keluarkan ${PAWON}`).click();
  await expect(page.getByRole("heading", { name: "Pertanyaan untuk dua katering" })).toBeVisible();
  await tombol(page, "Setujui untuk berdua").click();
  await tombol(page, "Kirim ke dua katering").click();
  await hasilSiap(page);
  await page.goto("/penawaran");
  await expect(page.getByRole("list", { name: "Total tiap katering" }).getByRole("heading")).toHaveText([RASA, SAJI]);
});

test("semua katering dikeluarkan mengembalikan pilihan awal", async ({ page }) => {
  await bukaPesan(page);
  await tombol(page, "Siapkan draf pesan").click();
  for (const nama of [RASA, PAWON, SAJI]) await tombol(page, `Keluarkan ${nama}`).click();
  await expect(tombol(page, "Siapkan draf pesan")).toBeVisible();
});

test("tombol kirim di dua tab hanya mengirim sekali", async ({ page, context }) => {
  await bukaPesan(page);
  await tombol(page, "Siapkan draf pesan").click();
  await tombol(page, "Setujui untuk berdua").click();
  await expect(tombol(page, "Kirim ke tiga katering")).toBeVisible();
  const lain = await context.newPage();
  await lain.goto("/pesan");
  await expect(tombol(lain, "Kirim ke tiga katering")).toBeVisible();
  for (const p of [page, lain]) {
    await tombol(p, "Kirim ke tiga katering").click();
    await hasilSiap(p);
    await expect(p.getByText(/^Dikirim ke/)).toHaveCount(1);
  }
});

test("mengganti katering mengubah hitungan dan membatalkan persetujuan akhir", async ({ page }) => {
  await sampaiBanding(page);
  await page.goto("/persetujuan");
  await expect(page.getByText("Katering yang dipakai")).toBeVisible();
  await expect(page.getByText("Total Rp75.000.000 untuk 300 tamu.")).toBeVisible();
  await tombol(page, "Setujui sebagai Laki-Laki").click();
  await expect(tombol(page, "Lanjut sebagai Perempuan")).toBeVisible();

  await page.getByRole("main").getByRole("link", { name: "Ganti katering" }).click();
  await expect(page.getByText("Rp135 juta").first()).toBeVisible();
  await tombol(page, `Pakai katering ini: ${PAWON}`).click();
  await expect(page.getByText(`Hitungan sekarang memakai ${PAWON}. Persetujuan rencana akhir sebelumnya batal`)).toBeVisible();
  await expect(kartu(page, PAWON)).toContainText("Dipakai");
  await expect(page.getByText("Rp137,1 juta").first()).toBeVisible();

  await page.goto("/persetujuan");
  await expect(page.getByText("Total Rp77.155.000 untuk 300 tamu.")).toBeVisible();
  await expect(tombol(page, "Setujui sebagai Laki-Laki")).toBeVisible();
});

test("rencana akhir belum bisa disetujui sebelum katering dipilih", async ({ page, request }) => {
  await sampaiBanding(page);
  await ubahRencana(request, page, { vendor_terpilih: null });
  await page.goto("/persetujuan");
  await expect(page.getByText("Persetujuan dibuka setelah kalian memilih katering.")).toBeVisible();
  await expect(tombol(page, "Setujui sebagai Laki-Laki")).toHaveAttribute("aria-disabled", "true");
  await expect(tombol(page, "Setujui untuk berdua")).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("main").getByRole("link", { name: "Pilih katering" }).click();
  await tombol(page, `Pakai katering ini: ${SAJI}`).click();
  await expect(kartu(page, SAJI)).toContainText("Dipakai");
  await page.goto("/persetujuan");
  await expect(page.getByText("Total Rp45.000.000 untuk 300 tamu, belum pasti.")).toBeVisible();
  await tombol(page, "Setujui untuk berdua").click();
  await expect(page.getByRole("heading", { name: "Rencana terkunci" })).toBeVisible();
  await expect(page.getByRole("main").getByText(SAJI).first()).toBeVisible();
});

test("menawar hanya ke katering yang dipakai", async ({ page }) => {
  await sampaiBanding(page);
  await page.goto("/penawaran");
  await tombol(page, "Susun balasan nego").click();
  await expect(page).toHaveURL(/\/pesan$/);
  await expect(page.getByText("Apakah ada paket yang lebih dekat ke kisaran harga di kota kami?")).toBeVisible();
  await expect(tombol(page, "Setujui sebagai Laki-Laki")).toBeVisible();
  await expect(tombol(page, /^Tanya tiga|^Setujui semua/)).toHaveCount(0);
});

test("kota tanpa beberapa katering simulasi langsung memakai satu pesan", async ({ page, request }) => {
  await page.goto("/skenario");
  await expect(tombol(page, "Setujui untuk berdua")).toBeVisible();
  await ubahRencana(request, page, { kota_kab: "Kota Bogor" });
  await page.reload();
  await tombol(page, "Setujui untuk berdua").click();
  await expect(page).toHaveURL(/\/pesan$/);
  await expect(tombol(page, "Setujui untuk berdua")).toBeVisible();
  await expect(tombol(page, "Siapkan draf pesan")).toHaveCount(0);
});

for (const tema of ["light", "dark"] as const) {
  test(`layar tiga katering tanpa pelanggaran WCAG A dan AA (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" });
    const periksa = async () => {
      await page.addStyleTag({ content: "[data-muncul]{opacity:1!important;transform:none!important}" });
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => (a.effect?.getComputedTiming().iterations === Infinity ? null : a.finished.catch(() => null)))));
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    };
    await bukaPesan(page);
    await expect(tombol(page, "Siapkan draf pesan")).toBeVisible();
    await periksa();
    await tombol(page, "Siapkan draf pesan").click();
    await expect(tombol(page, "Setujui untuk berdua")).toBeVisible();
    await periksa();
    await tombol(page, "Setujui untuk berdua").click();
    await tombol(page, "Kirim ke tiga katering").click();
    await hasilSiap(page);
    await page.goto("/penawaran");
    await expect(kartu(page, SAJI)).toBeVisible();
    await periksa();
    await page.goto("/persetujuan");
    await expect(page.getByText("Katering yang dipakai")).toBeVisible();
    await periksa();
  });
}
