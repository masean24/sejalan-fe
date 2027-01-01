<div align="center">

<img src="src/app/icon.svg" alt="" width="72" height="72">

# Sejalan

**Sepakati biaya nikah sebelum membayar.**

Sejalan membantu calon pengantin di Jabodetabek membongkar biaya vendor di luar brosur,<br>
menyepakati pesta yang sanggup dibayar, dan melihat dampaknya ke rencana rumah.

[![Periksa](https://github.com/masean24/sejalan-fe/actions/workflows/periksa.yml/badge.svg)](https://github.com/masean24/sejalan-fe/actions/workflows/periksa.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-20232a?logo=react)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)

[**Coba langsung**](https://sejalan-fe.vercel.app) · [Dokumen produk](docs/prd/PRD.md) · [Repo backend](https://github.com/masean24/sejalan-be)

<img src="docs/gambar/beranda.webp" alt="Beranda Sejalan: pasangan pengantin berjalan dari pelaminan menuju rumah, dengan label biaya sebenarnya Rp135 juta dan sisa dana Rp15 juta" width="100%">

</div>

## Tentang proyek

Harga di brosur vendor sering belum memuat pajak, layanan, listrik, atau lembur. Selisihnya baru terlihat setelah uang muka dibayar, saat posisi menawar sudah lemah.

> Vendor termurah di brosur belum tentu termurah sebenarnya.

Sejalan membaca chat vendor, menandai biaya tambahannya, lalu menghitung ulang rencana. Tidak ada pesan yang terkirim atau rencana yang terkunci sebelum kedua calon pengantin setuju. Membeli rumah atau tidak tetap keputusan pasangan.

Proyek ini dibuat untuk **Tech League 2026**, cabang Software Development, GDGoC IPB University. Repo ini berisi website. API, basis data, rumus, dan agen AI ada di [sejalan-be](https://github.com/masean24/sejalan-be).

## Daftar isi

- [Fitur utama](#fitur-utama)
- [Teknologi](#teknologi)
- [Kebutuhan sistem](#kebutuhan-sistem)
- [Variabel lingkungan](#variabel-lingkungan)
- [Cara memulai](#cara-memulai)
- [Contoh penggunaan](#contoh-penggunaan)
- [Akun demo](#akun-demo)
- [Struktur dan dokumentasi](#struktur-dan-dokumentasi)
- [Lisensi dan penghargaan](#lisensi-dan-penghargaan)

## Fitur utama

| Fitur | Kegunaan |
| --- | --- |
| **Skenario pesta** | Membandingkan tiga ukuran pesta: biayanya, sisa dana, dan waktu dana awal rumah siap |
| **Pembongkar biaya** | Menemukan biaya di luar brosur dan menunjuk kalimat asalnya di balasan vendor |
| **Perbandingan vendor** | Mengurutkan beberapa vendor dari total sebenarnya, cukup dengan menempel chatnya |
| **Rencana rumah** | Membandingkan cicilan sebelum dan sesudah masa promo, memeriksa syarat awal KPR subsidi, dan mencari promo KPR terbaru di web beserta sumbernya |
| **Persetujuan berdua** | Batas pesta, pesan ke vendor, dan rencana akhir menunggu persetujuan kedua calon |
| **Agen AI yang terbuka** | Menampilkan langkah agen, dan meminta konfirmasi sebelum sarannya mengubah rencana |
| **Mode Nyata** | Tiap calon memakai perangkatnya sendiri. Keluarga dan vendor ikut lewat tautan, tanpa akun |
| **Ringkasan keluarga** | Lembar siap cetak yang tidak memuat batas dana pribadi |

<table>
  <tr>
    <td width="50%"><img src="docs/gambar/skenario.webp" alt="Halaman skenario dengan pilihan 200, 250, dan 300 tamu"><br><b>Skenario.</b> Bandingkan ukuran pesta dan rumah yang masih terjangkau.</td>
    <td width="50%"><img src="docs/gambar/pesan.webp" alt="Halaman pesan berisi draf untuk vendor yang menunggu persetujuan kedua calon"><br><b>Pesan.</b> Baca draf untuk vendor, lalu setujui berdua.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/gambar/penawaran.webp" alt="Halaman penawaran yang menandai biaya layanan, listrik, dan lembur di balasan vendor"><br><b>Penawaran.</b> Lihat biaya di luar brosur dan kalimat asalnya.</td>
    <td width="50%"><img src="docs/gambar/persetujuan.webp" alt="Halaman persetujuan dengan tiga pilihan akhir dan usulan agen"><br><b>Persetujuan.</b> Pilih rencana akhir dan kunci bersama.</td>
  </tr>
</table>

Vendor dan angka di gambar adalah data contoh.

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Kerangka | Next.js 16 (App Router), React 19, TypeScript |
| Tampilan | Tailwind CSS 4, Lenis, Lucide |
| Login tamu | Supabase Anonymous Sign-Ins |
| Pengujian | Vitest, Playwright, axe, ESLint, GitHub Actions |
| Hosting | Vercel |

```mermaid
flowchart LR
    B["Browser"] -->|halaman dan /api-sejalan| W["Website<br>Next.js"]
    B -->|login tamu| S[("Supabase")]
    W -->|diteruskan ke /api| A["Backend<br>sejalan-be"]
    A --> S
    A --> L["Layanan AI<br>Agnes AI, Google Gemini"]
```

**Aturan yang dijaga di seluruh kode:**

- Website dan AI tidak menghitung uang. Angka berasal dari rumus di backend yang diuji.
- Persetujuan hanya berlaku untuk satu versi rencana.
- Batas dana pribadi tidak dikirim ke pasangan, vendor, atau layanan AI.
- Balasan vendor dibaca sebagai data, bukan perintah untuk AI.

## Kebutuhan sistem

- [Node.js](https://nodejs.org) 24 atau lebih baru
- npm, sudah termasuk di Node.js

Backend dan Supabase tidak wajib. Tanpa keduanya, website memutar rekaman contoh, sedangkan perbandingan vendor dan tanya jawab dengan agen tidak aktif.

## Variabel lingkungan

Salin `.env.example` menjadi `.env.local`, lalu isi nilainya. Jangan commit `.env.local`.

| Nama | Kegunaan |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Alamat backend, misalnya `https://sejalan-be.vercel.app`. Kosongkan untuk memutar rekaman contoh |
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek Supabase, untuk login tamu |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Kunci *publishable* Supabase. Jangan isi dengan kunci *secret* |

## Cara memulai

```bash
git clone https://github.com/masean24/sejalan-fe.git
cd sejalan-fe
npm install
npm run dev
```

Buka <http://localhost:3000>. Setelah mengubah `.env.local`, jalankan ulang `npm run dev`.

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan website untuk pengembangan |
| `npm run build` | Membuat versi produksi |
| `npm start` | Menjalankan versi produksi |
| `npm test` | Menjalankan pengujian unit |
| `npm run build:e2e`, lalu `npm run e2e` | Menguji alur utama dan aksesibilitas di browser, dengan backend tiruan |
| `npm run lint` | Memeriksa gaya kode |
| `npm run typecheck` | Memeriksa tipe data |
| `npm run ukur-js` | Memeriksa batas ukuran JavaScript tiap halaman, setelah build |
| `npm run cari-rahasia` | Mencari kunci rahasia yang ikut masuk Git |

Pengujian browser memerlukan `npx playwright install chromium` satu kali. Setelah `npm run build:e2e`, jalankan `npm run build` lagi sebelum memakai website, karena hasilnya tersambung ke backend tiruan.

Semua pemeriksaan ini, ditambah `npm audit`, berjalan otomatis di setiap pull request.

## Contoh penggunaan

**Cara tercepat.** Buka [Bandingkan vendor](https://sejalan-fe.vercel.app/penawaran?bandingkan), lalu tekan **Coba 3 vendor contoh**. Kalian juga bisa menempel chat vendor sendiri.

**Alur lengkap:**

1. Di **Profil**, tekan **Pakai angka ini**. Kalau angkanya diubah dulu, tekan **Susun skenario** di akhir halaman.
2. Di **Skenario**, setujui batas pesta sebagai Laki-Laki. Tekan **Lanjut sebagai Perempuan**, lalu setujui juga.
3. Di **Pesan**, setujui pesan sebagai keduanya. Pesan terkirim ke vendor simulasi.
4. Di **Penawaran**, lihat biaya di luar brosur dan usulan baru dari agen.
5. Di **Setujui**, setujui pilihan yang sama sebagai keduanya. Rencana langsung terkunci.

**Hasil pada data contoh, 300 tamu:**

| Tahap | Biaya pesta | Dana awal rumah siap |
| --- | --- | --- |
| Sesuai harga brosur | Rp120 juta | 20 bulan |
| Setelah biaya tambahan Rp15 juta ditemukan | Rp135 juta | 23 bulan, lewat batas |
| Usulan agen: 250 tamu, tanpa lembur | Rp120 juta | 20 bulan |

## Akun demo

Tidak perlu mendaftar. Sesi tamu dibuat otomatis saat Profil dibuka.

| Mode | Cara memakai |
| --- | --- |
| **Contoh** | Satu perangkat, dan pengunjung berpindah peran antara Laki-Laki dan Perempuan. Tombol **Setujui untuk berdua** mencatat persetujuan keduanya sekaligus. Data dihapus setelah 7 hari |
| **Nyata** | Di Profil, tekan **Mulai rencana nyata**, lalu bagikan tautan ke pasangan. Tiap calon menyetujui dari perangkatnya sendiri |

## Struktur dan dokumentasi

```text
sejalan-fe/
├── src/
│   ├── app/         Halaman dan tata letak
│   ├── komponen/    Komponen tampilan
│   ├── data/        Penghubung ke backend dan rekaman contoh
│   └── lib/         Fungsi bantu, misalnya format rupiah
├── public/gambar/   Ilustrasi mode terang dan gelap
├── tests/           Pengujian unit
├── e2e/             Pengujian di browser dan backend tiruannya
├── scripts/         Pemeriksaan untuk CI
└── docs/            Dokumen tim
```

| Dokumen | Isi |
| --- | --- |
| [PRD](docs/prd/PRD.md) | Masalah, bukti, fitur, dan batas yang diketahui |
| [SDLC](docs/sdlc/SDLC.md) | Proses pengembangan. Masih memakai nama lama, JanjiSama |
| [Struktur folder](docs/STRUKTUR.md) | Isi tiap folder dan batas antarfolder |
| [Catatan keputusan](docs/KEPUTUSAN.md) | Keputusan teknis dan alasannya |
| [Uji biaya vendor](docs/uji/UJI-BIAYA-VENDOR.md) | Uji ketepatan pembongkar biaya |
| [Catatan penggunaan AI](docs/CATATAN-AI.md) | Bagian yang dikerjakan dengan bantuan AI |

## Lisensi dan penghargaan

Lisensi proyek belum ditentukan. Sampai ada lisensi, hak cipta tetap pada tim Sejalan.

Proyek ini memakai karya berikut:

| Karya | Lisensi |
| --- | --- |
| Next.js, React, Tailwind CSS, Lenis, Supabase Auth JS, Vitest, ESLint | MIT |
| TypeScript, Playwright | Apache-2.0 |
| axe-core | MPL-2.0 |
| Lucide | ISC |
| Plus Jakarta Sans | SIL Open Font License 1.1 |

Data survei di beranda berasal dari Populix, September 2024. Sumber lengkapnya ada di [PRD](docs/prd/PRD.md).
