# Handoff frontend Sejalan

Tanggal: 24 Desember 2026, diperbarui 3 Januari 2027
Untuk: siapa pun di tim yang melanjutkan `sejalan-fe`
Kode: commit yang memuat dokumen ini. Versi sebelumnya `fbc8aeb` (27 Desember)
Mulai dari: [HANDOFF-2027-01-03](HANDOFF-2027-01-03.md), untuk keadaan terakhir kedua repo dan langkah berikutnya

## 1. Keadaan sekarang

- Semua fitur P0 di [PRD](prd/PRD.md) berjalan. Alur contoh selesai dari Profil sampai rencana terkunci.
- Website tayang di <https://sejalan-fe.vercel.app>. Setiap push ke `main` langsung tayang lewat Vercel.
- Backend live `https://sejalan-be.vercel.app` memakai kontrak API v2.4.0, termasuk PR #5 (1 Januari).
- 272 tes unit, 124 tes browser, lint, pemeriksaan tipe, build, dan batas ukuran JavaScript lulus.

### Yang berubah sejak 24 Desember

| Perubahan | Berkas utama | Oleh |
| --- | --- | --- |
| Tanya tiga katering sekaligus, lalu bandingkan total sebenarnya | `src/app/pesan/KartuKelompok.tsx`, `src/app/penawaran/TotalKatering.tsx` | Khalil |
| Tombol "Skip" menjadi "Setujui untuk berdua", dan menu "Persetujuan" menjadi "Setujui" | `src/komponen/ui/Persetujuan.tsx`, `src/komponen/kerangka/menu.ts` | Khalil |
| Hapus rencana dan keluar dari perangkat | `src/app/profil/DataKalian.tsx` | Khalil |
| Halaman lebih cepat terbuka, dan pustaka Motion diganti CSS | `src/data/pembuka.ts`, `src/data/sesi.ts`, `src/komponen/ui/Muncul.tsx` | Khalil |
| Tes browser, batas ukuran JavaScript, dan pencarian kunci rahasia di CI | `e2e/`, `scripts/`, `.github/workflows/periksa.yml` | Khalil |
| Pilih vendor dulu, baru agen menulis pesan | `src/app/pesan/KartuKelompok.tsx` | Raihan |
| Sewa gedung dipisah dari kebutuhan lain | `src/app/profil/PerkiraanGedungPanel.tsx` | Raihan |

### Yang berubah 1 Januari, mengikuti PR #5 di backend

| Perubahan | Berkas utama |
| --- | --- |
| Halaman Setujui tidak lagi kosong, dan Pesan tidak lagi macet, saat versi rencana naik di tengah jalan | `src/data/selaras.ts`, `src/komponen/kerangka/PerluHitungUlang.tsx`, `src/app/pesan/IsiPesan.tsx` |
| Pilihan vendor tetap ada beserta isiannya saat server menolak, dan draf bisa ditukar lewat "Pilih vendor lain" | `src/app/pesan/KartuKelompok.tsx`, `src/app/pesan/KartuDraf.tsx` |
| Vendor simulasi hanya untuk rencana contoh. Email hanya untuk Mode Nyata setelah pasangan bergabung | `src/data/pesan-vendor.ts` |
| Harga gedung langsung mengikuti kota yang dipilih, dan sewa dari penawaran bisa dipakai di rencana | `src/app/profil/PerkiraanGedungPanel.tsx`, `src/app/penawaran/IsiPenawaran.tsx` |
| Promo KPR dan harga vendor bisa dicari di web dari halaman Skenario | `src/app/skenario/CekPasar.tsx` |
| Rencana terkunci menutup tempel chat, tautan keluarga, dan saran agen, karena backend menolaknya | `src/app/penawaran/BandingkanVendor.tsx`, `src/komponen/kerangka/LiveAgenPanel.tsx` |

### Yang berubah 30 Desember

| Perubahan | Berkas utama |
| --- | --- |
| Judul rumah di beranda menjadi "Rencana rumah setelah pesta". Judul lama terkesan menyindir | `src/komponen/beranda/AdeganRumah.tsx` |
| Tombol "Pakai angka ini" di layar pertama Profil, khusus rencana contoh | `src/app/profil/ModeNyataKartu.tsx`, `src/app/profil/IsiProfil.tsx` |
| Istilah teknis di jejak agen diganti kalimat biasa | `tanpaIstilah` di `src/data/turunan.ts` |
| Hasil Bandingkan vendor tetap ada setelah halaman dimuat ulang | `src/data/tempelan.ts` |
| Harga rumah yang disusun tim berlabel "Perkiraan tim", dan tautannya disebut "Acuan tren harga" | `src/komponen/rumah/AsalHarga.tsx` |
| Pilihan vendor membedakan "Harga brosur" dari "Kisaran di" kotanya | `src/app/pesan/KartuKelompok.tsx` |

## 2. Mulai bekerja

Butuh Node.js 24 atau lebih baru.

```bash
git clone https://github.com/masean24/sejalan-fe.git
cd sejalan-fe
npm install
npm run dev
```

Sebelum `npm run dev`, salin `.env.example` menjadi `.env.local` dan isi tiga nilainya. URL dan kunci publishable Supabase ada di dashboard Supabase milik backend, yang dipegang Raihan. Tanpa `NEXT_PUBLIC_API_URL`, website memutar rekaman dari `src/data/rekaman.json`, jadi tampilan tetap bisa dikerjakan tanpa backend.

Baca dulu `AGENTS.md`, [STRUKTUR](STRUKTUR.md), [KEPUTUSAN](KEPUTUSAN.md), dan PRD. Alur data singkatnya:

1. `src/data/klien.ts` memanggil API lewat `/api-sejalan/...`, yang diteruskan Next.js ke backend.
2. `src/data/rencana.tsx` menyimpan status untuk semua halaman (`useDataRencana`).
3. `src/data/turunan.ts` menyiapkan data untuk ditampilkan, tanpa rumus uang.

## 3. Menunggu backend

### Usulan katering berubah-ubah

Perbaikannya sudah ada di cabang `perbaiki-tanda-ragu-ai` di `sejalan-be` (2 Januari), tetapi belum digabung ke `main` dan belum diuji dengan AI sungguhan. Selama belum digabung, hasil di website live masih bisa berbeda-beda.

Sebelum diperbaiki, alur tiga katering di rencana contoh diulang 6 kali pada 1 Januari, dengan backend live dan AI sungguhan:

| Hasil akhir | Berapa kali |
| --- | --- |
| Agen mengusulkan Pawon Kirana Asih: 200 tamu, Rp114,7 juta, 19 bulan | 5 |
| Agen mengusulkan Rasa Asri: 250 tamu, Rp120 juta, 20 bulan, seperti di README dan PRD | 1 |

Penyebabnya, AI sering menandai lembur Rasa Asri `perlu_ditanyakan: true` karena bersyarat ("lewat pukul 21.00"). Padahal angkanya tertulis, Rp3,5 juta, dan sudah masuk total. `perbandingan-vendor.ts` di backend lalu menganggap harga Rasa Asri belum pasti. Website hanya menampilkan hasilnya.

Setelah digabung, ulangi alurnya minimal 5 kali sebelum merekam video. Hasilnya harus selalu 250 tamu, Rp120 juta, dan 20 bulan. Langkahnya ada di [HANDOFF-2027-01-03 bagian 3](HANDOFF-2027-01-03.md#3-uji-alur-tiga-katering).

### Periksa setelah website tayang

Alur gedung sudah dicoba dengan backend live dan AI sungguhan pada 1 Januari, dari komputer lokal. Setelah website tayang, pastikan hasilnya sama:

- [ ] Buka Pesan di rencana contoh. Rasa Asri Rp60 juta, Pawon Kirana Asih Rp55,5 juta, Saji Wening Rp45 juta, dan Aula Taman Teduh Rp28 juta berlabel "Lewat batas".
- [ ] Tanyai Aula Taman Teduh saja. Di Penawaran muncul saran memperbarui sewa gedung ke Rp28 juta. Setelah dipakai, agen memeriksa ulang dan halaman Setujui tetap berisi tiga pilihan.

### Riwayat migrasi Supabase

Menurut catatan backend, semua migrasi sampai 019 sudah aktif, tetapi riwayatnya tidak cocok dengan nama berkas: 013–017 belum tercatat (27 Desember), 018 tercatat sebagai `20261227155102`, dan 019 sebagai `20270101130102`. Jangan menjalankan `supabase db push` sebelum ini dirapikan. Dari folder `sejalan-be` yang sudah tertaut ke proyeknya, cek dulu keadaannya:

```bash
npx supabase migration list --linked
```

Kalau masih sama, pemegang proyek Supabase (Raihan) menjalankan dua perintah ini. Keduanya hanya mengubah catatan riwayat, bukan isi database.

```bash
npx supabase migration repair --linked --status applied 202612250001 202612250002 202612250003 202612250004 202612260001 202612270001 202701010001
npx supabase migration repair --linked --status reverted 20261227155102 20270101130102
```

Tulis `--linked` di setiap perintah. Tanpa itu, versi CLI yang baru mengubah riwayat database lokal.

### Email vendor

Kodenya sudah ada, tetapi belum aktif. Backend butuh `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `RESEND_REPLY_DOMAIN`, dan `RESEND_WEBHOOK_SECRET`.

## 4. Pekerjaan berikutnya

### 4.1 Uji yang belum dilakukan

- [ ] Mode Nyata dengan dua ponsel sungguhan.
- [ ] 5 orang di luar tim mencoba website, lalu menjelaskan ulang mengapa satu vendor lebih hemat.
- [ ] Kebocoran batas dana rahasia. Target PRD 20 percobaan, dan baru 2 yang tercatat di sana.
- [ ] Firefox, iPhone sungguhan, dan pembaca layar.

### 4.2 Waktu tunggu agen saat merekam video

Diukur satu kali pada 1 Januari, dengan backend live dan AI sungguhan:

| Langkah | Lama |
| --- | --- |
| Menyusun skenario | 8 detik |
| Menulis pesan untuk tiga katering | 2 detik |
| Mengirim, menerima balasan, dan memeriksa biaya | 11 detik |

Video lomba paling lama 3 menit, jadi siapkan narasi untuk mengisi waktu tunggunya.

### 4.3 Perbaikan kecil

- **Label harga di beranda.** Masih tertulis "Sampai Rp500 juta" walau harganya tunggal. Pakai `hargaTunggal` dari `src/data/katalog.ts` di `src/komponen/beranda/AdeganRumah.tsx`.
- **Perbandingan vendor hanya ada di browser yang menempel chatnya.** Supaya terlihat di HP pasangan, backend perlu mengirim `total_biaya_terbongkar` dan `skor_transparansi` di `GET /api/rencana/:id/penawaran`.
- **31 dari 52 harga rumah masih perkiraan tim,** terutama rumah bekas dan siap huni. Ganti hanya bila ada harganya di halaman resmi pengembang. Ubah CSV di backend dulu, lalu rekam ulang ke `src/data/katalog-rumah.json` dan `src/data/rumah-contoh.json`.

### 4.4 Batas yang sudah diketahui

- Dua orang yang menyimpan pada detik yang hampir sama masih bisa saling menimpa, karena backend belum memeriksa versi saat menyimpan.
- `script-src` di header keamanan belum dibatasi.
- Kalimat pemberitahuan data yang dibaca AI belum diperiksa orang yang paham hukum.

## 5. Hal yang mudah salah

- **Website tidak menghitung uang.** Kalau angka salah, perbaiki di backend.
- **Teks harus halus.** Jangan menyindir atau menghakimi pembaca. Alasannya ada di [KEPUTUSAN](KEPUTUSAN.md).
- **Harga brosur bukan total.** Selalu tulis bahwa biaya tambahannya belum terhitung. Harga yang disusun tim tidak boleh disebut "Sumber".
- **Persetujuan berlaku untuk satu versi.** Hasil perbandingan vendor juga kosong lagi saat versi rencana berubah.
- **Versi naik tidak mengubah status.** Backend mengosongkan skenario dan menolak draf lama, tetapi statusnya tetap. Setelah mengubah rencana, panggil `selaraskanVersi`. Versi juga bisa naik dari HP pasangan atau masukan keluarga, jadi tiap halaman harus punya tampilan saat skenarionya kosong.
- **Batas dana rahasia** pihak lain tidak pernah ditampilkan atau disimpan di browser.
- **"Setujui untuk berdua" hanya ada di mode contoh.** Backend menolak persetujuan atas nama pasangan di Mode Nyata.
- **JavaScript tiap halaman dibatasi 200 KB,** dan halaman Pesan sudah 196 KB. Jangan memasang lagi pustaka animasi. Pakai CSS.
- **`rapikanChatVendor`** di `src/lib/teks-vendor.ts` hanya merapikan tulisan, misalnya "/pax" menjadi "per pax". Jangan mengubah angkanya.
- **Mengganti gambar** harus dengan nama berkas baru, karena Next.js menyimpan gambar lama berdasarkan namanya. Tiap gambar punya versi `-terang` dan `-malam`.
- **Warna** hanya dari token di `src/app/globals.css`. Periksa 1440 dan 375 px, mode terang dan gelap.
- **Beranda** memakai adegan yang ditambat saat digulir. Setelah mengubahnya, muat ulang halaman di tengah adegan dan pastikan tidak berkedip atau melompat.
- **`docs/wawancara/privat/`** tidak dibaca dan tidak dimasukkan ke Git.

## 6. Sebelum push

```bash
npm run lint
npm run typecheck
npm run test:cakupan
npm run build
npm run ukur-js
npm run cari-rahasia
```

Tes browser butuh browser dari Playwright, atau Chrome yang sudah terpasang:

```bash
npx playwright install chromium
npm run build:e2e
npm run e2e
```

Di Windows, `$env:E2E_CHROMIUM = "C:/Program Files/Google/Chrome/Application/chrome.exe"` di PowerShell memakai Chrome yang ada, jadi baris pertama tidak perlu. Setelah selesai, jalankan `npm run build` lagi, karena hasil `build:e2e` tersambung ke backend tiruan.

- Tambahkan satu baris di [CATATAN-AI](CATATAN-AI.md) jika memakai AI.
- Jangan menambahkan AI sebagai co-author atau kontributor.
- Perbarui [STRUKTUR](STRUKTUR.md) jika ada folder atau layar baru.

## 7. Berkas dan tenggat lomba

| Tanggal | Yang harus selesai |
| --- | --- |
| 1 Januari | Fitur dibekukan (jadwal tim) |
| **4 Januari** | **Pendaftaran ditutup** |
| **6 Januari, 23.59 WIB** | **Pengumpulan ditutup.** Setelah itu kode tidak boleh diubah |

Ke-17 kotak di [daftar periksa](lomba/DAFTAR-PERIKSA.md) masih kosong. Di repo belum ada proposal, poster, video, surat orisinalitas, maupun lisensi.

Kolom "Diperiksa oleh" di [CATATAN-AI](CATATAN-AI.md) masih "(isi)" di hampir semua baris, dan di sekitar separuh baris `sejalan-be`. Isi sendiri setelah membaca hasilnya, karena catatan itu menjadi bahan deklarasi AI di surat orisinalitas.

Yang masih harus diputuskan tim:

1. Lisensi repositori.
2. Pemakaian nama usaha asli di harga acuan vendor saat demo.
3. Nama Sejalan, setelah merek dan domainnya dicek.
4. Apakah panitia menerima dua repositori.
