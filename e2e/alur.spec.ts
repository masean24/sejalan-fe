import { expect, test, type Browser, type Page } from "@playwright/test";

const BACKEND = `http://localhost:${process.env.E2E_PORT_BACKEND ?? 8799}`;

const tombol = (p: Page, nama: string | RegExp) => p.getByRole("main").getByRole("button", { name: nama });
const idRencana = (p: Page) => p.evaluate(() => sessionStorage.getItem("sejalan.rencana_aktif"));

/** Rencana nyata milik perangkat pertama, dengan pasangan yang bergabung lewat tautan di perangkat kedua. */
async function duaPerangkat(browser: Browser, a: Page) {
  await a.goto("/profil");
  await tombol(a, "Mulai rencana nyata").click();
  await a.getByLabel("Nama kamu (Calon A)").fill("Nadia");
  await a.getByLabel("Nama pasangan (Calon B)").fill("Raihan");
  await tombol(a, "Buat rencana nyata").click();
  await tombol(a, "Buat tautan pasangan").click();
  const tautan = new URL(await a.getByText(/\/gabung\?kode=/).innerText());

  const konteks = await browser.newContext();
  const b = await konteks.newPage();
  await b.goto(tautan.pathname + tautan.search);
  await tombol(b, "Gabung ke ruang pasangan").click();
  await expect(b.getByRole("heading", { name: /Berhasil bergabung sebagai Raihan/ })).toBeVisible();
  return { b, tautan, tutup: () => konteks.close() };
}

test("isian diperiksa, disimpan, lalu skenario tampil", async ({ page }) => {
  await page.goto("/profil");
  const gaji = page.getByLabel("Gaji gabungan");
  await gaji.fill("0");
  await tombol(page, "Susun skenario").click();
  const daftar = page.getByRole("alert").filter({ hasText: "Lengkapi dulu" });
  await daftar.getByRole("button", { name: "Isi gaji gabungan." }).click();
  await expect(gaji).toBeFocused();
  await expect(gaji).toHaveAttribute("aria-invalid", "true");

  // kesalahan di bagian yang dilipat harus membukanya sendiri
  await page.getByText("Atur lebih rinci").click();
  await page.getByLabel("Tipe / ukuran").fill("");
  await page.getByText("Atur lebih rinci").click();
  await expect(page.getByLabel("Tipe / ukuran")).toBeHidden();
  await tombol(page, "Susun skenario").click();
  await expect(page.getByLabel("Tipe / ukuran")).toBeVisible();
  // dilipat lagi, lalu dibuka lewat daftar kesalahannya
  await page.getByText("Atur lebih rinci").click();
  await expect(page.getByLabel("Tipe / ukuran")).toBeHidden();
  await daftar.getByRole("button", { name: "Isi tipe atau ukuran rumah." }).click();
  await expect(page.getByLabel("Tipe / ukuran")).toBeFocused();
  await page.getByLabel("Tipe / ukuran").fill("36/60");

  await gaji.fill("15000000");
  await tombol(page, "Susun skenario").click();
  await expect(page).toHaveURL(/\/skenario$/);
  await expect(page.getByRole("heading", { name: "250 tamu" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Batas pesta Rp/ })).toBeVisible();
});

test("rencana contoh bisa langsung dipakai dari layar pertama Profil", async ({ page }) => {
  await page.goto("/profil");
  const pakai = tombol(page, "Pakai angka ini");
  await expect(pakai).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("300 tamu").first()).toBeVisible();

  // isian yang salah ada jauh di bawah, jadi layarnya harus pindah ke sana
  const gaji = page.getByLabel("Gaji gabungan");
  await gaji.fill("0");
  await pakai.click();
  await expect(gaji).toBeFocused();
  await expect(gaji).toBeInViewport();
  await gaji.fill("13500000");
  await pakai.click();
  await expect(page).toHaveURL(/\/skenario$/);
  await expect(page.getByRole("heading", { name: /^Batas pesta Rp/ })).toBeVisible();
});

test("tenor 40 tahun hanya untuk KPR subsidi, dan turun saat pindah ke KPR biasa", async ({ page }) => {
  await page.goto("/profil");
  const cara = page.getByLabel("Cara beli");
  const tenor = page.getByLabel("Tenor KPR");
  await page.getByText("Atur lebih rinci").click();
  await tenor.fill("40");
  await expect(tenor).toHaveValue("30");

  await cara.selectOption("subsidi");
  await tenor.fill("40");
  await expect(tenor).toHaveValue("40");
  await tombol(page, "Susun skenario").click();
  await expect(page).toHaveURL(/\/skenario$/);
  // bunga subsidi tetap, jadi tidak ada masa promo atau kenaikan bunga
  await expect(page.getByRole("heading", { name: "Cicilan per bulan" })).toBeVisible();
  await expect(page.getByText("Bunga tetap 5% sampai lunas.")).toBeVisible();
  await expect(page.getByText("Kalau bunga naik lagi")).toHaveCount(0);

  await page.goto("/profil");
  await page.getByText("Atur lebih rinci").click();
  await expect(tenor).toHaveValue("40");
  await cara.selectOption("biasa");
  await expect(tenor).toHaveValue("30");
  await tombol(page, "Susun skenario").click();
  await expect(page).toHaveURL(/\/skenario$/);
  await expect(page.getByRole("heading", { name: "Cicilan setelah promo" })).toBeVisible();
  await expect(page.getByText("Kalau bunga naik lagi")).toBeVisible();
});

test("halaman Setujui hanya menyebut promo untuk KPR biasa", async ({ page, browser, request }) => {
  const { tutup } = await duaPerangkat(browser, page);
  await tutup();
  const id = await idRencana(page);
  for (const [status, judul] of [["MENUNGGU_KUNCI", "Pilih, lalu setujui berdua"], ["TERKUNCI", "Rencana terkunci"]]) {
    for (const jenis of ["subsidi", "cash_bertahap", "cash_keras", "biasa"]) {
      const biasa = jenis === "biasa";
      const jawaban = await request.post(`${BACKEND}/api/uji/${id}`, { data: { status, kpr: { jenis } } });
      expect(jawaban.ok()).toBe(true);
      await page.goto("/persetujuan");
      await expect(page.getByRole("heading", { name: judul })).toBeVisible();
      await expect(page.getByText("Cicilan per bulan", { exact: true })).toHaveCount(biasa ? 0 : 1);
      await expect(page.getByText("Cicilan setelah promo", { exact: true })).toHaveCount(biasa ? 1 : 0);
      await expect(page.getByText("Cicilan masa promo", { exact: true })).toHaveCount(biasa && status === "MENUNGGU_KUNCI" ? 1 : 0);
      // cash keras dibayar penuh, jadi tidak punya uang muka
      await expect(page.getByText("Uang muka rumah", { exact: true })).toHaveCount(status === "TERKUNCI" && jenis !== "cash_keras" ? 1 : 0);
    }
  }
});

test("isi skenario tampil walau daftar rumah lambat", async ({ page }) => {
  let lepas = () => {};
  const ditahan = new Promise<void>((lanjut) => (lepas = lanjut));
  await page.route("**/rumah-terdekat", async (r) => {
    await ditahan;
    await r.continue();
  });
  await page.goto("/skenario");
  await expect(page.getByRole("heading", { name: /^Batas pesta Rp/ })).toBeVisible();
  await expect(page.getByText("Mencari rumah yang masih terjangkau")).toBeVisible();
  lepas();
  await expect(page.getByRole("heading", { name: "Rumah yang masih terjangkau" })).toBeVisible();
  await expect(page.getByText("Mencari rumah yang masih terjangkau")).toBeHidden();
});

test("kunjungan pertama langsung membuat rencana contoh dan mengambil isinya sekali", async ({ page }) => {
  const diminta: string[] = [];
  page.on("request", (q) => {
    const { pathname } = new URL(q.url());
    if (/^\/api-sejalan\/rencana(\/[^/]+)?$/.test(pathname)) diminta.push(`${q.method()} ${pathname.split("/").length}`);
  });
  await page.goto("/profil");
  await expect(page.getByLabel("Batas dana pribadi")).not.toHaveValue("");
  // satu kali membuat rencana, lalu satu kali mengambilnya dari sudut pandang calon B
  expect(diminta).toEqual(["POST 3", "GET 4"]);
});

test("muat ulang membuka rencana yang sama tanpa permintaan ganda, dengan batas dana sendiri", async ({ page }) => {
  await page.goto("/profil");
  await expect(page.getByRole("heading", { name: "Data kalian" })).toBeVisible();
  const batas = page.getByLabel("Batas dana pribadi");
  const semula = await batas.inputValue();
  expect(semula).not.toBe("");

  const diminta: string[] = [];
  const pustakaLogin: string[] = [];
  page.on("request", (q) => {
    const { pathname, search } = new URL(q.url());
    if (/^\/api-sejalan\/rencana/.test(pathname)) diminta.push(pathname.replace("/api-sejalan", "") + search);
    if (pathname.startsWith("/auth/v1/")) pustakaLogin.push(pathname);
  });
  await page.reload();
  await expect(batas).toHaveValue(semula);
  await expect.poll(() => diminta.some((x) => x.endsWith("/komparasi-dp"))).toBe(true);
  expect(diminta.filter((x) => x === "/rencana")).toHaveLength(1);
  expect(diminta.filter((x) => /^\/rencana\/[^/]+$/.test(x))).toHaveLength(1);
  expect(new Set(diminta).size).toBe(diminta.length);
  expect(pustakaLogin).toEqual([]);
});

test("pilihan pesta tetap tampil saat hitungan cicilan lambat atau gagal", async ({ page }) => {
  await page.goto("/skenario");
  await expect(page.getByRole("heading", { name: "Perbandingan 4 cara beli rumah" }).or(page.getByRole("heading", { name: /^Cicilan / })).first()).toBeVisible();

  let lepas = () => {};
  const tahan = new Promise<void>((selesai) => (lepas = selesai));
  await page.route("**/komparasi-dp", async (rute) => {
    await tahan;
    await rute.abort();
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "250 tamu" })).toBeVisible();
  await expect(page.getByText("Menghitung cicilan rumah kalian...")).toBeVisible();
  lepas();
  await expect(page.getByText("Hitungan cicilan belum bisa dimuat.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "250 tamu" })).toBeVisible();

  await page.unroute("**/komparasi-dp");
  await tombol(page, "Coba lagi").click();
  await expect(page.getByRole("heading", { name: "Cicilan setelah promo" })).toBeVisible();
  await expect(page.getByText("Hitungan cicilan belum bisa dimuat.")).toHaveCount(0);
});

test("pesan dikirim setelah disetujui, lalu vendor membalas lewat portal", async ({ page, browser }) => {
  await page.goto("/skenario");
  await tombol(page, "Setujui untuk berdua").click();
  await expect(page).toHaveURL(/\/pesan$/);
  await page.getByRole("tab", { name: "Vendor nyata / pilih sendiri" }).click();
  await page.getByLabel("Nama vendor").fill("Katering Melati");
  await tombol(page, "Siapkan draf pesan").click();
  await expect(tombol(page, "Kirim sekarang")).toHaveCount(0);
  await tombol(page, "Setujui untuk berdua").click();
  await tombol(page, "Kirim sekarang").click();
  await expect(page.getByRole("heading", { name: "Menunggu balasan vendor" })).toBeVisible();
  const kode = (await page.getByText("Kode ruang").locator("xpath=following-sibling::*[1]").innerText()).trim();

  const konteks = await browser.newContext();
  const vendor = await konteks.newPage();
  await vendor.goto(`/portal-vendor?kode=${kode}`);
  await expect(vendor.getByRole("region", { name: "Percakapan dengan pasangan" })).toBeVisible();
  // kode rahasia hilang dari alamat, tetapi memuat ulang tetap membuka ruang yang sama
  await expect(vendor).toHaveURL(/\/portal-vendor$/);
  await vendor.reload();
  await expect(vendor.getByRole("region", { name: "Percakapan dengan pasangan" })).toBeVisible();
  await vendor.getByLabel("Isi balasan").fill("Rp200.000 per tamu, belum termasuk layanan 15%.");
  await tombol(vendor, "Kirim balasan").click();
  await konteks.close();

  await expect(page.getByRole("heading", { name: "Vendor sudah membalas" })).toBeVisible();
  await page.goto("/penawaran");
  await expect(page.getByRole("heading", { name: "Katering Melati" })).toBeVisible();
});

test("ruang vendor tetap terbuka saat batas pemakaian habis, dan kodenya tidak ada di alamat permintaan", async ({ page }) => {
  await page.goto("/profil");
  await expect(page.getByLabel("Batas dana pribadi")).not.toHaveValue("");
  const kode = await page.evaluate(async () => {
    const kunci = Object.keys(localStorage).find((k) => k.endsWith("-auth-token"))!;
    const { access_token } = JSON.parse(localStorage.getItem(kunci)!) as { access_token: string };
    const { id } = JSON.parse(localStorage.getItem("sejalan.rencana_terakhir")!) as { id: string };
    const res = await fetch(`/api-sejalan/rencana/${id}/portal-vendor/kode`, { method: "POST", headers: { Authorization: `Bearer ${access_token}` } });
    return ((await res.json()) as { data: { kode_portal: string } }).data.kode_portal;
  });

  const alamat: string[] = [];
  page.on("request", (q) => {
    if (q.url().includes("/api-sejalan/portal-vendor/")) alamat.push(q.url());
  });
  await page.clock.install();
  await page.goto(`/portal-vendor?kode=${kode}`);
  const ruang = page.getByRole("button", { name: "Kirim balasan" });
  await expect(ruang).toBeVisible();

  await page.route("**/portal-vendor/ruang", (rute) => rute.fulfill({ status: 429, json: { ok: false, kode: "BATAS_PEMAKAIAN", pesan: "Terlalu banyak permintaan." } }));
  const sebelum = alamat.length;
  // tiga kali giliran menyegarkan: jedanya tetap, dan galatnya tidak ditampilkan
  for (let i = 1; i <= 3; i++) {
    await page.clock.runFor(5000);
    await expect.poll(() => alamat.length).toBe(sebelum + i);
  }
  await expect(ruang).toBeVisible();
  await expect(page.getByText("Terlalu banyak permintaan.")).toHaveCount(0);
  expect(alamat.join()).not.toContain(kode);
});

test("perbandingan vendor tetap ada setelah dimuat ulang, dan kosong lagi saat rencana berubah", async ({ page }) => {
  const harga: Record<string, [number, number]> = { "Katering A": [51_000_000, 15_000_000], "Katering B": [58_000_000, 1_000_000] };
  await page.route("**/penawaran-manual", async (rute) => {
    const isi = rute.request().postDataJSON() as { vendor_nama: string; kategori: string; isi_chat_penawaran: string };
    const [paket, tambahan] = harga[isi.vendor_nama];
    const skor = { skor: 70, tingkat_risiko: "sedang", total_paket_utama: paket, total_biaya_tambahan: tambahan, jumlah_biaya_tersembunyi: 1, jumlah_perlu_ditanyakan: 0, pertanyaan_wajib: [] };
    const penawaran = { id: `uji-${isi.vendor_nama}`, vendor_nama: isi.vendor_nama, kategori: isi.kategori, sumber: "manual", isi_asli: isi.isi_chat_penawaran, biaya: [] };
    await rute.fulfill({ json: { ok: true, data: { penawaran, mode_cadangan: false, vendor_penuh: false, terdeteksi_injeksi: false, total_biaya_terbongkar: paket + tambahan, skor_transparansi: skor } } });
  });
  const banding = page.getByRole("list", { name: "Perbandingan katering" });
  const tersimpan = () => page.evaluate(() => localStorage.getItem("sejalan.tempelan"));

  await page.goto("/penawaran?bandingkan");
  for (const nama of Object.keys(harga)) {
    await page.getByLabel("Nama vendor").fill(nama);
    await page.getByLabel("Isi chat").fill(`Paket dari ${nama} untuk 300 tamu.`);
    await tombol(page, "Bongkar biayanya").click();
    await expect(page.getByRole("heading", { name: nama }).first()).toBeVisible();
  }
  await expect(banding.getByRole("heading")).toHaveText(["Katering B", "Katering A"]);
  await page.reload();
  await expect(banding.getByRole("heading")).toHaveText(["Katering B", "Katering A"]);
  await expect(banding.getByText("Rp66 juta")).toBeVisible();

  // versi rencana naik, jadi angka yang lama tidak berlaku lagi
  await page.goto("/profil");
  await page.getByLabel("Jumlah tamu").fill("250");
  await tombol(page, "Susun skenario").click();
  await expect(page).toHaveURL(/\/skenario$/);
  await page.goto("/penawaran?bandingkan");
  await expect(tombol(page, "Coba 3 vendor contoh")).toBeVisible();
  await expect(banding).toHaveCount(0);

  expect(await tersimpan()).not.toBeNull();
  await page.goto("/profil");
  await tombol(page, "Keluar dari perangkat ini").click();
  await tombol(page, "Ya, keluar").click();
  await expect(page).toHaveURL(/\/$/);
  expect(await tersimpan()).toBeNull();
});

test("keluarga dan pasangan diberi tahu bahwa tautan masukan hanya untuk sekali kirim", async ({ page }) => {
  const kode = "KODE-UJI-KELUARGA-0001";
  await page.route("**/api-sejalan/**/tautan-keluarga", (rute) =>
    rute.fulfill({ json: { ok: true, data: { pihak_id: "k1", nama: "Orang Tua", kode, berlaku_sampai: "2027-01-01T00:00:00.000Z", catatan: "" } } }),
  );
  const keterangan = page.getByText("Satu tautan hanya bisa dipakai untuk sekali kirim.");
  await page.goto("/profil");
  await page.getByText("Undang masukan keluarga").click();
  await expect(keterangan).toBeVisible();
  await page.getByLabel("Nama pihak keluarga").fill("Orang Tua");
  await tombol(page, "Buat tautan").click();
  await expect(page.getByText(`/keluarga?kode=${kode}`)).toBeVisible();
  await expect(keterangan).toBeVisible();

  await page.goto(`/keluarga?kode=${kode}`);
  await expect(page.getByText("Masukan hanya bisa dikirim sekali.")).toBeVisible();
});

test("dua perangkat menyetujui pilihan yang sama, lalu rencana terkunci", async ({ page, browser, request }) => {
  const { b, tautan, tutup } = await duaPerangkat(browser, page);
  // undangan sekali pakai
  await expect(b).toHaveURL(/\/gabung$/);
  const id = await idRencana(page);
  await request.post(`${BACKEND}/api/uji/${id}`, { data: { status: "MENUNGGU_KUNCI" } });

  await page.goto("/persetujuan");
  await b.goto("/persetujuan");
  await expect(tombol(page, "Setujui untuk berdua")).toHaveCount(0);
  await tombol(page, "Setujui sebagai Nadia").click();
  await expect(tombol(page, /Menunggu Raihan/)).toBeVisible();
  await tombol(b, "Setujui sebagai Raihan").click();
  for (const p of [page, b]) await expect(p.getByRole("heading", { name: "Rencana terkunci" })).toBeVisible();
  await tutup();

  const lain = await browser.newContext();
  const c = await lain.newPage();
  await c.goto(tautan.pathname + tautan.search);
  await tombol(c, "Gabung ke ruang pasangan").click();
  await expect(c.getByRole("main").getByRole("alert")).toContainText("sudah dipakai");
  await lain.close();
});

test("pembuat menghapus rencana, pasangan tidak bisa", async ({ page, browser }) => {
  const { b, tutup } = await duaPerangkat(browser, page);
  const id = await idRencana(page);
  await tombol(b, "Buka profil & isi batas rahasiamu").click();
  await expect(b.getByRole("heading", { name: "Data kalian" })).toBeVisible();
  await expect(tombol(b, "Hapus rencana")).toHaveCount(0);

  await tombol(page, "Hapus rencana").click();
  await tombol(page, "Ya, hapus rencana").click();
  await expect(page.getByText("Ini rencana contoh.")).toBeVisible();
  expect(id).not.toBeNull();
  expect(await idRencana(page)).not.toBe(id);
  expect(await page.evaluate(() => localStorage.getItem("sejalan.rencana_terakhir"))).not.toContain(id);
  await tutup();
});

test("jawaban agen bisa dihentikan, tetap ada setelah pindah halaman, dan bisa dilaporkan", async ({ page }) => {
  await page.goto("/profil");
  const panel = page.getByRole("dialog", { name: "Aktivitas agen" });
  const buka = async () => {
    await page.getByRole("button", { name: /^Aktivitas agen/ }).click();
    await panel.getByRole("tab", { name: "Tanya agen" }).click();
  };
  const tanya = async (teks: string) => {
    await panel.getByLabel("Pertanyaan untuk agen").fill(teks);
    await panel.getByRole("button", { name: "Tanyakan" }).click();
  };
  await buka();
  await tanya("Pertanyaan yang lama sekali");
  await panel.getByRole("button", { name: "Berhenti" }).click();
  await expect(panel.getByText("Dihentikan sebelum ada jawaban")).toBeVisible();

  await tanya("Jawabannya kosong");
  await expect(panel.getByText("Agen tidak menemukan jawaban")).toBeVisible();

  await tanya("Berapa harga katering?");
  await expect(panel.getByText("Dari pencarian web")).toBeVisible();
  await tanya("Cek promo bunga KPR");
  await expect(panel.getByText("Dari catatan Sejalan")).toBeVisible();

  await tanya("Berapa batas aman kami?");
  await expect(panel.getByText("Batas aman kalian 250 tamu.")).toBeVisible();
  await panel.getByRole("button", { name: "Tutup", exact: true }).click();
  await page.getByRole("link", { name: "Skenario" }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/skenario$/);
  await buka();
  await expect(panel.getByText("Batas aman kalian 250 tamu.")).toBeVisible();

  const laporan = page.waitForRequest((r) => r.url().endsWith("/lapor") && (r.postData() ?? "").includes("jawaban_keliru"));
  await panel.getByRole("button", { name: "Laporkan jawaban ini keliru" }).click();
  const isi = (await laporan).postData() ?? "";
  expect(isi).not.toContain("250 tamu");
  expect(isi).not.toContain("Berapa batas aman");
});
