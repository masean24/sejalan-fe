import AxeBuilder from "@axe-core/playwright";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/** Jalur yang dulu buntu saat versi rencana naik di tengah jalan, dan aturan baru `sejalan-be` sejak 1 Januari 2027. */

const BACKEND = `http://localhost:${process.env.E2E_PORT_BACKEND ?? 8799}`;
const AULA = "Aula Taman Teduh (Simulasi)";

const tombol = (p: Page, nama: string | RegExp) => p.getByRole("main").getByRole("button", { name: nama });
const judul = (p: Page, nama: string | RegExp) => p.getByRole("heading", { name: nama });
const idRencana = (p: Page) => p.evaluate(() => (JSON.parse(localStorage.getItem("sejalan.rencana_terakhir")!) as { id: string }).id);
const pilihanPesta = (p: Page) => p.getByRole("group", { name: "Pilih besar pesta" }).getByRole("radio");

/** Mengubah rencana langsung di server, seperti perubahan dari perangkat pasangan atau masukan keluarga. */
async function ubahDiServer(request: APIRequestContext, p: Page, rencana: object) {
  const jawaban = await request.post(`${BACKEND}/api/uji/${await idRencana(p)}`, { data: { rencana } });
  expect(jawaban.ok()).toBe(true);
}

async function bukaPesan(page: Page) {
  await page.goto("/skenario");
  await tombol(page, "Setujui untuk berdua").click();
  await expect(page).toHaveURL(/\/pesan$/);
  await expect(tombol(page, "Siapkan draf pesan")).toBeVisible();
}

/** Menanyai gedung simulasi, yang harganya berbeda dari sewa gedung di rencana. */
async function sampaiUsulanGedung(page: Page) {
  await bukaPesan(page);
  // tiga katering tercentang dari awal, dan gedung tidak bisa ditanyai bersama katering
  const tercentang = page.getByRole("checkbox", { checked: true });
  for (let sisa = await tercentang.count(); sisa > 0; sisa--) {
    await tercentang.first().uncheck();
    await expect(tercentang).toHaveCount(sisa - 1);
  }
  await page.getByRole("checkbox", { name: new RegExp(AULA.slice(0, 16)) }).check();
  await tombol(page, "Siapkan draf pesan").click();
  await tombol(page, "Setujui untuk berdua").click();
  await expect(page.getByRole("main").getByRole("link", { name: "Lihat rincian biaya" })).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Lihat rincian biaya" }).click();
  await expect(page).toHaveURL(/\/penawaran$/);
}

async function tanpaPelanggaran(page: Page) {
  await page.addStyleTag({ content: "[data-muncul]{opacity:1!important;transform:none!important}" });
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => (a.effect?.getComputedTiming().iterations === Infinity ? null : a.finished.catch(() => null)))));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("saran sewa gedung dipakai, agen memeriksa ulang, dan halaman Setujui tetap berisi", async ({ page }) => {
  await sampaiUsulanGedung(page);
  await expect(judul(page, "Sewa gedungnya berbeda dengan rencana kalian")).toBeVisible();
  await tombol(page, "Perbarui biaya gedung ke Rp28.000.000").click();
  await expect(page.getByText("Sewa venue / gedung: Rp25.000.000 menjadi")).toBeVisible();
  await tombol(page, "Ya, terapkan").click();

  // versi naik, jadi agen memeriksa lagi balasan vendornya tanpa diminta
  await expect(judul(page, "Sewa gedungnya berbeda dengan rencana kalian")).toHaveCount(0);
  await expect(judul(page, AULA)).toBeVisible();
  await tombol(page, "Lihat usulan").click();
  await expect(page).toHaveURL(/\/persetujuan$/);
  await expect(pilihanPesta(page)).toHaveCount(3);
});

test("saran dari panel agen di halaman lain mengantar ke pemeriksaan ulang", async ({ page }) => {
  await sampaiUsulanGedung(page);
  await tombol(page, "Lihat usulan").click();
  await expect(page).toHaveURL(/\/persetujuan$/);
  await page.getByRole("button", { name: /^Aktivitas agen/ }).click();
  const panel = page.getByRole("dialog", { name: "Aktivitas agen" });
  await panel.getByRole("button", { name: "Perbarui biaya gedung ke Rp28.000.000" }).click();
  await panel.getByRole("button", { name: "Ya, terapkan" }).click();
  await expect(page).toHaveURL(/\/penawaran$/);
  await expect(judul(page, AULA)).toBeVisible();
});

test("usulan akhir yang belum dihitung punya jalan keluar", async ({ page, request }) => {
  await sampaiUsulanGedung(page);
  await ubahDiServer(request, page, { versi: 2, skenario: [], persetujuan: [] });
  await page.goto("/persetujuan");
  await expect(judul(page, "Ada isian yang baru berubah")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Buka skenario" })).toBeVisible();
  await tombol(page, "Hitung ulang skenario").click();
  await expect(page).toHaveURL(/\/penawaran$/);
  await expect(judul(page, AULA)).toBeVisible();
  await page.goto("/persetujuan");
  await expect(pilihanPesta(page)).toHaveCount(3);
});

test("draf pesan yang kedaluwarsa bisa diganti, bukan dikira sudah dibalas", async ({ page, request }) => {
  await bukaPesan(page);
  await tombol(page, "Siapkan draf pesan").click();
  await expect(judul(page, "Pertanyaan untuk tiga katering")).toBeVisible();

  // masukan keluarga menaikkan versi: persetujuan dan skenario lama tidak berlaku
  await ubahDiServer(request, page, { versi: 2, skenario: [], persetujuan: [] });
  await page.reload();
  await expect(judul(page, "Sepakati batas pesta dulu")).toBeVisible();
  await expect(judul(page, "Vendor sudah membalas")).toHaveCount(0);
  await page.goto("/skenario");
  await tombol(page, "Hitung ulang skenario").click();
  await expect(judul(page, /^Batas pesta Rp120 juta/)).toBeVisible();
  await tombol(page, "Setujui untuk berdua").click();
  await expect(page).toHaveURL(/\/pesan$/);
  await expect(tombol(page, "Siapkan draf pesan")).toBeVisible();

  // batas pestanya sudah disetujui lagi, tetapi drafnya masih milik versi lama
  await tombol(page, "Siapkan draf pesan").click();
  await expect(judul(page, "Pertanyaan untuk tiga katering")).toBeVisible();
  const r = { versi: 3, skenario: [{ id: "s", versi: 3, label: "300 tamu", jumlah_tamu: 300, biaya_pesta: 120_000_000, sisa_dana: 30_000_000, bulan_menunggu: 20, cicilan_awal: 1, cicilan_lanjut: 1, rasio_bp: 1, alasan: "", detail_hitung: { biaya_brosur: 1, biaya_tambahan: 0, sanggup_dibayar: true, lewat_batas_tunggu: false, lewat_batas_rasio_kpr: false, dampak_kausal: { ringkasan: "", bulanSebelum: 20, bulanSesudah: 20 }, uji_kejut_bunga: [], benturan: [] } }] };
  const id = await idRencana(page);
  const persetujuan = ["calon_a", "calon_b"].map((p) => ({ pihak_id: `${p}-${id}`, versi: 3, objek: "batas_pesta", objek_id: null, keputusan: "setuju" }));
  await ubahDiServer(request, page, { ...r, persetujuan });
  await page.reload();
  await expect(judul(page, "Rencana berubah setelah pesan ini ditulis")).toBeVisible();
  await expect(judul(page, "Vendor sudah membalas")).toHaveCount(0);
  await tombol(page, "Pilih vendor lagi").click();
  await expect(tombol(page, "Siapkan draf pesan")).toBeVisible();
});

test("mengubah angka saat menunggu balasan tetap menampilkan tiga pilihan pesta", async ({ page }) => {
  await bukaPesan(page);
  await page.getByRole("tab", { name: "Vendor nyata / pilih sendiri" }).click();
  await page.getByLabel("Nama vendor").fill("Katering Melati");
  await tombol(page, "Siapkan draf pesan").click();
  await tombol(page, "Setujui untuk berdua").click();
  await tombol(page, "Kirim sekarang").click();
  await expect(judul(page, "Menunggu balasan vendor")).toBeVisible();

  await page.goto("/profil");
  await page.getByLabel("Harga per tamu").fill("190000");
  await tombol(page, "Susun skenario").click();
  await expect(page).toHaveURL(/\/skenario$/);
  for (const tamu of [200, 250, 300]) await expect(judul(page, `${tamu} tamu`)).toBeVisible();
  await expect(judul(page, /^Batas pesta Rp0/)).toHaveCount(0);
  await expect(page.getByText("Balasannya nanti dihitung dengan angka ini.")).toBeVisible();
  await tombol(page, "Buka pesan vendor").click();
  await expect(judul(page, "Menunggu balasan vendor")).toBeVisible();
});

test("pilihan vendor tetap ada saat server menolak, lengkap dengan isiannya", async ({ page }) => {
  await bukaPesan(page);
  await page.getByRole("tab", { name: "Vendor nyata / pilih sendiri" }).click();
  await page.getByLabel("Nama vendor").fill("Gedung Kenanga");
  await page.getByLabel("Kategori").selectOption("gedung");

  await page.route("**/agen/stream", (rute) => rute.fulfill({ status: 429, headers: { "Retry-After": "45" }, json: { ok: false, kode: "BATAS_PEMAKAIAN", pesan: "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi." } }));
  await tombol(page, "Siapkan draf pesan").click();
  const galat = page.getByRole("main").getByRole("alert");
  await expect(galat).toHaveText("Terlalu banyak permintaan. Tunggu 45 detik, lalu coba lagi.");
  await expect(galat).toBeFocused();
  await expect(galat).toBeInViewport();
  await expect(page.getByLabel("Nama vendor")).toHaveValue("Gedung Kenanga");
  await expect(page.getByLabel("Kategori")).toHaveValue("gedung");

  await page.unroute("**/agen/stream");
  await page.route("**/agen/stream", (rute) =>
    rute.fulfill({ contentType: "text/event-stream", body: `event: galat\ndata: ${JSON.stringify({ ok: false, kode: "DATA_TIDAK_VALID", pesan: "Vendor ini tidak bisa ditanyai.", status: 400 })}\n\n` }),
  );
  await tombol(page, "Siapkan draf pesan").click();
  await expect(galat).toHaveText("Vendor ini tidak bisa ditanyai.");

  await page.unroute("**/agen/stream");
  await tombol(page, "Siapkan draf pesan").click();
  await expect(page.getByText("Untuk Gedung Kenanga, lewat portal vendor. Belum terkirim.")).toBeVisible();
  await expect(galat).toHaveCount(0);
});

test("sambungan putus memberi jalan untuk mengganti pilihan vendor", async ({ page }) => {
  await bukaPesan(page);
  await page.route("**/agen/stream", (rute) => rute.abort());
  await tombol(page, "Siapkan draf pesan").click();
  await expect(judul(page, "Agen belum bisa melanjutkan")).toBeVisible();
  await tombol(page, "Ubah pilihan vendor").click();
  await expect(tombol(page, "Siapkan draf pesan")).toBeVisible();
  await expect(judul(page, "Agen belum bisa melanjutkan")).toHaveCount(0);
});

test("paket bisa ditekan untuk mengisi vendor, lalu drafnya bisa ditukar dengan vendor lain", async ({ page }) => {
  await bukaPesan(page);
  await page.getByText(/^Lihat 1 kombinasi paket/).click();
  await tombol(page, /WO Hari-H Contoh/).click();
  await expect(page.getByLabel("Nama vendor")).toHaveValue("WO Hari-H Contoh");
  await expect(page.getByLabel("Kategori")).toHaveValue("wo");
  await expect(page.getByLabel("Nama vendor")).toBeInViewport();
  await tombol(page, "Siapkan draf pesan").click();
  await expect(page.getByText("Untuk WO Hari-H Contoh, lewat portal vendor. Belum terkirim.")).toBeVisible();

  await tombol(page, "Setujui sebagai Laki-Laki").click();
  await tombol(page, "Pilih vendor lain").click();
  // pilihan terakhir masih terisi, dan vendor simulasi bisa dipilih lagi
  await expect(page.getByLabel("Nama vendor")).toHaveValue("WO Hari-H Contoh");
  await page.getByRole("tab", { name: "Vendor simulasi" }).click();
  await tombol(page, "Siapkan draf pesan").click();
  await expect(judul(page, "Pertanyaan untuk tiga katering")).toBeVisible();
  await expect(tombol(page, "Setujui semua sebagai Laki-Laki")).toBeVisible();
});

test("email hanya untuk rencana nyata, setelah pasangan bergabung", async ({ page, browser, request }) => {
  await page.route("**/api-sejalan/kesehatan", (rute) => rute.fulfill({ json: { ok: true, data: { email_resend: { aktif: true } } } }));
  await bukaPesan(page);
  await page.getByRole("tab", { name: "Vendor nyata / pilih sendiri" }).click();
  const saluran = page.getByLabel("Saluran kirim");
  const email = (p: Page) => p.getByLabel("Saluran kirim").locator("option", { hasText: "Email vendor" });
  await expect(saluran.locator("option")).toHaveText(["Vendor simulasi, langsung dibalas", "Portal vendor, dibalas dari tab atau HP lain", "Email vendor (khusus rencana nyata)"]);
  await expect(email(page)).toBeDisabled();

  await page.goto("/profil");
  await tombol(page, "Mulai rencana nyata").click();
  await page.getByLabel("Nama kamu (Calon A)").fill("Nadia");
  await page.getByLabel("Nama pasangan (Calon B)").fill("Raihan");
  await tombol(page, "Buat rencana nyata").click();
  await tombol(page, "Buat tautan pasangan").click();
  const tautan = new URL(await page.getByText(/\/gabung\?kode=/).innerText());
  const id = (await page.evaluate(() => sessionStorage.getItem("sejalan.rencana_aktif")))!;
  const siap = await request.post(`${BACKEND}/api/uji/${id}`, { data: { status: "MENYUSUN_PESAN" } });
  expect(siap.ok()).toBe(true);
  const persetujuan = ["calon_a", "calon_b"].map((p) => ({ pihak_id: `${p}-${id}`, versi: 1, objek: "batas_pesta", objek_id: null, keputusan: "setuju" }));
  await request.post(`${BACKEND}/api/uji/${id}`, { data: { rencana: { persetujuan } } });

  await page.goto("/pesan");
  await expect(tombol(page, "Siapkan draf pesan")).toBeVisible();
  // tidak ada vendor simulasi di Mode Nyata, baik sebagai tab maupun saluran
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("main").getByText(/Vendor simulasi/)).toHaveCount(0);
  await expect(saluran.locator("option")).toHaveText(["Portal vendor, dibalas dari tab atau HP lain", "Email vendor (setelah pasangan bergabung)"]);
  await expect(email(page)).toBeDisabled();

  const konteks = await browser.newContext();
  const b = await konteks.newPage();
  await b.goto(tautan.pathname + tautan.search);
  await tombol(b, "Gabung ke ruang pasangan").click();
  await expect(judul(b, /Berhasil bergabung sebagai Raihan/)).toBeVisible();
  await konteks.close();
  await expect(email(page)).toBeEnabled();
  await saluran.selectOption("email_resend");
  await page.getByLabel("Nama vendor").fill("Katering Melati");
  await page.getByLabel("Alamat email vendor").fill("halo@melati..id");
  await expect(page.getByText("Periksa format alamat email vendor.")).toBeVisible();
  await expect(tombol(page, "Siapkan draf pesan")).toHaveAttribute("aria-disabled", "true");
  await page.getByLabel("Alamat email vendor").fill("halo@melati.id");
  await tombol(page, "Siapkan draf pesan").click();
  await expect(page.getByText("Untuk Katering Melati, lewat email halo@melati.id. Belum terkirim.")).toBeVisible();
});

test("harga gedung mengikuti kota yang dipilih sebelum disimpan", async ({ page }) => {
  await page.goto("/profil");
  await page.getByRole("button", { name: /^Lihat perkiraan harga gedung di Kab. Bogor/ }).click();
  await expect(page.getByText("Gedung Serbaguna Contoh Bogor")).toBeVisible();
  const ubahan: string[] = [];
  page.on("request", (q) => {
    if (q.method() === "PUT") ubahan.push(q.url());
  });
  await page.getByLabel("Lokasi", { exact: true }).selectOption("Kota Depok");
  await expect(page.getByText("Gedung Contoh Depok")).toBeVisible();
  await expect(page.getByText("Gedung Serbaguna Contoh Bogor")).toHaveCount(0);
  await expect(page.getByText("Tandanya memakai angka dana yang terakhir disimpan.")).toHaveCount(0);
  await page.getByLabel("Tabungan").fill("200000000");
  await expect(page.getByText("Tandanya memakai angka dana yang terakhir disimpan.")).toBeVisible();
  await tombol(page, "Pakai angka mulai").click();
  await expect(page.getByLabel("Sewa venue / gedung")).toHaveValue("Rp12.500.000");
  expect(ubahan).toEqual([]);
});

test("uang muka di luar 10, 15, dan 20% ikut dibandingkan, dan grafiknya hilang untuk pembelian tunai", async ({ page }) => {
  const diminta: string[] = [];
  page.on("request", (q) => {
    const { pathname, search } = new URL(q.url());
    if (pathname.endsWith("/komparasi-dp")) diminta.push(decodeURIComponent(search));
  });
  await page.goto("/profil");
  await page.getByLabel("Uang muka", { exact: true }).fill("25");
  await tombol(page, "Susun skenario").click();
  await expect(page).toHaveURL(/\/skenario$/);
  await expect(judul(page, "Cicilan setelah promo")).toBeVisible();
  expect(diminta.at(-1)).toBe("?daftar_dp_bp=1000,1500,2000,2500");

  await page.goto("/profil");
  await page.getByLabel("Cara beli").selectOption("cash_keras");
  await tombol(page, "Susun skenario").click();
  await expect(page).toHaveURL(/\/skenario$/);
  await expect(judul(page, "KPR subsidi")).toBeVisible();
  await expect(judul(page, /^Cicilan (setelah promo|per bulan)$/)).toHaveCount(0);
});

test("harga pasar dicari sekali tekan, dengan sumber yang bisa dibuka", async ({ page }) => {
  const alamat: string[] = [];
  page.on("request", (q) => {
    if (q.url().includes("/referensi/cari")) alamat.push(decodeURIComponent(new URL(q.url()).search));
  });
  await page.goto("/skenario");
  await tombol(page, "Cek promo KPR").click();
  await expect(page.getByText("Ini bunga KPR per tahun dari situs resmi bank:")).toBeVisible();
  await expect(page.getByRole("region", { name: "Isi temuan" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("Dari web dan catatan Sejalan")).toBeVisible();
  const sumber = page.getByRole("list", { name: "Sumber" }).getByRole("link");
  await expect(sumber).toHaveCount(1);
  await expect(sumber).toHaveAttribute("href", "https://bank.contoh.test/kpr");
  // yang dikirim hanya kata kunci tetap, tanpa angka pasangan
  expect(alamat).toEqual(["?kueri=promo+bunga+KPR+terbaru&topik=bunga_kpr"]);
});

test("rencana terkunci menutup semua perubahan, dengan jalan membuat versi baru", async ({ page }) => {
  await sampaiUsulanGedung(page);
  await tombol(page, "Lihat usulan").click();
  await tombol(page, "Setujui untuk berdua").click();
  await expect(judul(page, "Rencana terkunci")).toBeVisible();
  await page.getByRole("button", { name: /^Aktivitas agen/ }).click();
  const panel = page.getByRole("dialog", { name: "Aktivitas agen" });
  await expect(panel.getByText("Buat versi baru dulu untuk memakai saran ini.")).toBeVisible();
  await expect(panel.getByRole("button", { name: "Perbarui biaya gedung ke Rp28.000.000" })).toHaveAttribute("aria-disabled", "true");

  await page.goto("/profil");
  await page.getByText("Undang masukan keluarga").click();
  await expect(page.getByText("Buat versi baru dulu untuk menerima masukan keluarga.")).toBeVisible();
  await page.goto("/penawaran?bandingkan");
  await expect(judul(page, "Rencana kalian sudah terkunci")).toBeVisible();
  await expect(tombol(page, /^Coba \d vendor contoh/)).toHaveCount(0);
  await tombol(page, "Buat versi baru").click();
  await expect(tombol(page, /^Coba \d vendor contoh/)).toBeVisible();
});

for (const tema of ["light", "dark"] as const) {
  test(`harga pasar dan penolakan vendor tanpa pelanggaran WCAG A dan AA (${tema})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" });
    await page.goto("/skenario");
    await tombol(page, "Cek promo KPR").click();
    await expect(page.getByRole("list", { name: "Sumber" })).toBeVisible();
    await tanpaPelanggaran(page);

    await bukaPesan(page);
    await page.route("**/agen/stream", (rute) => rute.fulfill({ status: 400, json: { ok: false, kode: "DATA_TIDAK_VALID", pesan: "Vendor ini tidak bisa ditanyai." } }));
    await tombol(page, "Siapkan draf pesan").click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await page.getByText(/^Lihat 1 kombinasi paket/).click();
    await tanpaPelanggaran(page);
  });

  test(`saran gedung dan hitung ulang tanpa pelanggaran WCAG A dan AA (${tema})`, async ({ page, request }) => {
    await page.emulateMedia({ colorScheme: tema, reducedMotion: "reduce" });
    await sampaiUsulanGedung(page);
    await expect(judul(page, "Sewa gedungnya berbeda dengan rencana kalian")).toBeVisible();
    await tanpaPelanggaran(page);
    await ubahDiServer(request, page, { versi: 2, skenario: [], persetujuan: [] });
    await page.goto("/persetujuan");
    await expect(tombol(page, "Hitung ulang skenario")).toBeVisible();
    await tanpaPelanggaran(page);
  });
}
