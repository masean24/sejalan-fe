# Sejalan

Website yang membantu calon pengantin membongkar biaya vendor di luar brosur, menyepakati pesta yang sanggup dibayar, dan melihat dampaknya ke rencana rumah.

Product Requirements Document, draf 4, 24 Desember 2026, diperbarui 1 Januari 2027. Menggantikan draf 3, yang masih memakai nama JanjiSama.  
Lomba: Tech League 2026, cabang Software Development (GDGoC IPB University).

> **Pesan utama:** vendor termurah di brosur belum tentu vendor termurah sebenarnya.

> **Status.** F1–F12 sudah berjalan di [website](https://sejalan-fe.vercel.app). Masalahnya didukung data publik (bagian 1). Batas yang masih ada ditulis di bagian 12.

## 1. Masalah

Pasangan yang akan menikah memilih vendor dari harga brosur. Harga itu sering belum memuat pajak, layanan, listrik, lembur, atau biaya memakai vendor luar. Selisihnya baru terlihat setelah uang muka dibayar, saat posisi menawar sudah lemah. Uang yang hilang biasanya diambil dari tabungan untuk hal berikutnya, misalnya dana awal rumah.

### Bukti dari survei

| Temuan | Artinya untuk produk | Sumber |
| --- | --- | --- |
| 59% terkendala anggaran yang terbatas | Pesta harus dihitung dari uang yang benar-benar boleh dipakai | Populix [1] |
| 46% sulit menemukan titik temu dengan vendor | Penawaran perlu dibongkar dan disejajarkan | Populix [1] |
| 46% sulit sepakat dengan pasangan | Keputusan perlu persetujuan berdua | Populix [1] |
| 57% terbebani harapan orang tua | Keluarga perlu tempat memberi masukan tanpa mengambil keputusan | Populix [1] |
| 70% memilih menabung untuk tempat tinggal, 13% untuk resepsi besar | Dampak pesta ke rumah penting bagi mereka | Jakpat [2] |
| 39,9% menyiapkan Rp250–500 juta, dan 42% mengundang 101–300 tamu | Nilai uang yang dipertaruhkan besar | Bridestory, 5.000 calon pengantin [3] |

**Cara membacanya.** Persentase Populix berasal dari responden yang merencanakan pernikahan, bagian dari 1.038 responden pada September 2024. Artikel tentang Jakpat tidak menyebut jumlah responden, dan tidak jelas apakah jawabannya boleh lebih dari satu.

### Bukti dari daftar harga vendor

Kami membuka daftar harga vendor yang terbuka di internet pada 24 Desember 2026. Contoh berikut dipilih untuk menunjukkan pola, bukan sampel acak, jadi tidak boleh dibaca sebagai persentase.

| Vendor atau halaman | Yang ditulis di luar harga | Nominalnya ditulis? |
| --- | --- | --- |
| Setia Rasa Catering, Jakarta [4] | Transportasi mulai Rp250.000 per acara. Untuk *food stall*: alat Rp2.000 per porsi dan petugas Rp200.000 per 6 jam | Ya |
| Gedung Dhanapala, Jakarta [5] | Sewa Rp65 juta per 4 jam belum termasuk PPN | Tidak |
| Masjid Manarul Amal, Jakarta [5] | Memakai katering luar dikenakan biaya | Tidak |
| Paket tanpa gedung di Putena, Jabodetabek [6] | Sewa gedung, biaya semua vendor, kebersihan, keamanan, dan izin keramaian. Lembur pelayan Rp50.000 per jam | Sebagian |
| Swiss-Belhotel Bogor [7] | Tidak ada. Harganya sudah termasuk pajak dan layanan | Tidak berlaku |

Dua halaman bisa sama-sama menulis "harga paket", padahal isinya berbeda. Itulah yang membuat perbandingan dari brosur menyesatkan.

**Bukti yang belum ada:** rata-rata besar biaya di luar brosur di Indonesia. Kami tidak menemukan angkanya, jadi proposal tidak boleh mengklaimnya.

**Jangan dipakai:** angka "67% pengantin baru berutang" di CNBC Indonesia berasal dari survei LendingTree di Amerika Serikat, bukan data Indonesia.

## 2. Ringkasan 5W1H

| Bagian | Isi |
| --- | --- |
| What | Pembongkar biaya vendor yang terhubung dengan ruang kesepakatan pasangan. |
| Who | Satu pengguna utama: pasangan pekerja usia 24–30 tahun di Jabodetabek yang menikah dalam 6–18 bulan. |
| Why | Uang muka vendor sering dibayar sebelum biaya sebenarnya terlihat. |
| When | Sebelum membayar uang muka gedung atau vendor. |
| Where | Di website, dari ponsel atau laptop. |
| How | Agen membaca chat vendor, menandai biaya tambahannya, menyejajarkan total, lalu menyusun ulang rencana. Kedua calon pengantin menyetujui langkah penting. |

**Kaitannya dengan ekonomi digital.** Jual beli jasa pernikahan sudah terjadi lewat chat dan media sosial, tetapi harganya tidak seragam bentuknya. Sejalan mengubah chat itu menjadi data yang bisa dibandingkan. Vendor yang menulis harga lengkap ikut diuntungkan, karena tidak lagi kalah oleh harga brosur yang belum lengkap.

## 3. Alur utama

1. **Isi kondisi.** Tabungan, gaji, dana darurat, besar pesta, dan target rumah.
2. **Susun skenario.** Agen menghitung tiga ukuran pesta dan mencari syarat yang berbenturan.
3. **Setujui batas** (persetujuan manusia). Kedua calon menyetujui batas pesta.
4. **Minta harga** (persetujuan manusia). Pesan ke vendor diperiksa sebelum dikirim.
5. **Bongkar biaya.** Agen menemukan biaya tambahan dan menyusun ulang.
6. **Kunci rencana** (persetujuan manusia). Kedua calon menyetujui versi akhir.

**Jalur cepat.** Pengguna yang sudah punya chat vendor bisa langsung membuka **Bandingkan vendor** tanpa melewati langkah di atas.

Agen berhenti di setiap persetujuan sampai ada jawaban. Tombol "Setujui untuk berdua" hanya ada di mode contoh, untuk mencoba alur dengan satu perangkat. Tombol itu mencatat persetujuan kedua calon. Di Mode Nyata, tiap calon menyetujui dari perangkatnya sendiri, dan backend menolak persetujuan atas nama pasangan.

### Contoh kasus 1: vendor termurah yang ternyata termahal

Tiga vendor karangan, 300 tamu. Totalnya dihitung backend.

| Vendor | Harga brosur | Di luar brosur | Total sebenarnya |
| --- | --- | --- | --- |
| Melati | **Rp51 juta** | Rp15,2 juta | Rp66,2 juta |
| Cempaka | Rp54 juta | Rp8,1 juta, dan satu biaya belum jelas | Rp62,1 juta |
| Kenanga | Rp58,5 juta | Rp1 juta | **Rp59,5 juta** |

Melati termurah di brosur dan termahal pada akhirnya.

### Contoh kasus 2: rencana lengkap

Tabungan Rp180 juta dengan Rp30 juta sebagai dana darurat, sehingga **Rp150 juta boleh dipakai**. Gaji gabungan Rp13,5 juta dan setoran Rp5 juta per bulan. Target rumah Rp500 juta: uang muka 20% (Rp100 juta) dan biaya awal Rp30 juta. Batas tunggu 20 bulan. Katering Rp200 ribu per tamu, dan kebutuhan pesta lainnya Rp60 juta.

| Kejadian | Biaya pesta | Sisa dana | Dana awal rumah siap |
| --- | --- | --- | --- |
| 300 tamu, sesuai harga brosur | Rp120 juta | Rp30 juta | 20 bulan, sesuai batas |
| Penawaran masuk. Agen menemukan **Rp15 juta biaya tambahan** | Rp135 juta | Rp15 juta | 23 bulan, lewat batas |
| Agen menyusun ulang: 250 tamu, tanpa lembur | Rp120 juta | Rp30 juta | 20 bulan, sesuai batas |

Biaya tambahan: layanan dan pajak 15% dari katering (Rp9 juta), listrik Rp2,5 juta, dan lembur Rp3,5 juta. Semua angka dan nama adalah contoh.

## 4. Dampak ke rumah

Rumah bukan pesan utama. Bagian ini menjawab satu pertanyaan: apa akibat pesta ini bagi rencana kalian berikutnya? Sejalan tidak menyarankan membeli atau menunda rumah.

Dengan pesta Rp120 juta, rumah Rp500 juta, dan tenor 20 tahun, pilihannya seperti ini:

| Uang muka | Dana awal | Siap dalam | Cicilan masa promo | Cicilan setelah promo | Hasil |
| --- | --- | --- | --- | --- | --- |
| 10% | Rp80 juta | 10 bulan | Rp3,49 juta (25,8%) | Rp4,51 juta (33,4%) | Lewat batas 30% |
| 15% | Rp105 juta | 15 bulan | Rp3,30 juta (24,4%) | Rp4,26 juta (31,6%) | Lewat batas 30% |
| **20%** | Rp130 juta | 20 bulan | Rp3,10 juta (23,0%) | Rp4,01 juta (29,7%) | **Sesuai batas** |

Persentase dihitung dari gaji gabungan Rp13,5 juta. Asumsi contoh: bunga tetap 7% selama 3 tahun, lalu 11%. Bunga nyata berbeda di tiap bank dan bisa berubah.

Aturan fitur rumah:

- **Selalu uji kenaikan bunga.** Skenario dinilai dari cicilan setelah promo, bukan cicilan awal yang terlihat murah.
- **Batas cicilan 30% adalah anjuran pengamat** [8], bukan aturan OJK untuk KPR.
- **Utang lain ikut dihitung,** termasuk cicilan kendaraan, *paylater*, atau pinjaman untuk pesta.
- **Biaya awal terpisah dari uang muka,** misalnya pajak, notaris, dan biaya bank.
- **KPR subsidi hanya cek awal.** Bunga 5% [9] dan batas gaji Rp14 juta untuk pasangan menikah di Jabodetabek [10]. Hasilnya "mungkin memenuhi", "tidak memenuhi", atau "perlu dicek".
- **Hasilnya perkiraan.** Produk tidak mengajukan KPR, tidak menjanjikan persetujuan, dan tidak menyarankan bank tertentu.

## 5. Kebutuhan fitur

P0 wajib ada saat pengumpulan. P1 dikerjakan jika semua P0 stabil.

| Kode | Fitur | Dianggap selesai jika | Prioritas | Keadaan 1 Jan |
| --- | --- | --- | --- | --- |
| F1 | **Profil dana.** Tabungan, gaji, setoran, utang, dana darurat, dan target rumah. | Dana darurat tidak pernah terpakai oleh skenario. | P0 | Berjalan |
| F2 | **Rencana KPR biasa.** Uang muka, tenor, bunga promo, dan bunga setelahnya. | Cicilan sebelum dan sesudah promo sama dengan hitungan pembanding. | P0 | Berjalan |
| F3 | **Cek KPR subsidi.** | Hasil disertai alasannya. | P0 | Berjalan |
| F4 | **Tiga skenario.** Pesta, sisa dana, waktu dana awal siap, dan cicilan. | Semua angka ikut berubah saat pesta atau KPR diubah. | P0 | Berjalan |
| F5 | **Masukan terpisah.** Hal wajib, hal yang bisa ditawar, dan batas dana rahasia. | Batas rahasia tidak muncul di layar atau pesan pihak lain. | P0 | Berjalan |
| F6 | **Pencari benturan.** | Setiap benturan menyebut syaratnya. | P0 | Berjalan |
| F7 | **Data harga.** | Setiap harga menampilkan kota atau kabupaten, sumber, tanggal, dan status. | P0 | Berjalan. 31 dari 52 harga rumah masih perkiraan tim (bagian 12) |
| F8 | **Permintaan penawaran.** | Tidak ada pesan terkirim tanpa persetujuan. | P0 | Berjalan |
| F9 | **Pembongkar biaya.** | Setiap biaya menunjuk ke kalimat asalnya. Yang tidak jelas ditandai "Tanyakan". | P0 | Berjalan |
| F10 | **Susun ulang.** | Usulan baru muncul beserta alasannya. | P0 | Berjalan |
| F11 | **Persetujuan berdua.** | Rencana terkunci hanya setelah dua calon setuju, dan persetujuan hanya berlaku untuk satu versi. | P0 | Berjalan |
| F12 | **Mode contoh.** Siap pakai tanpa akun. | Data tiap pengunjung terpisah dan bisa diatur ulang. | P0 | Berjalan |
| F13 | **Bandingkan vendor.** Chat beberapa vendor sejenis disejajarkan dari total sebenarnya. | Urutannya memakai total dari backend. Vendor dengan biaya belum jelas tidak disebut pasti paling hemat. | P0 | Berjalan |
| F14 | **Rumah yang masih terjangkau** setelah tiap ukuran pesta. | Dana awal dan cicilannya masih di dalam batas pasangan. | P1 | Berjalan |
| F15 | **Ringkasan keluarga** siap cetak. | Tidak memuat batas rahasia. | P1 | Berjalan |
| F16 | **Mode Nyata dua perangkat** dan portal vendor. | Tiap calon hanya bisa menyetujui atas namanya sendiri. | P1 | Berjalan |
| F17 | **Email vendor sungguhan.** | Terkirim hanya setelah disetujui berdua, dan hanya dari Mode Nyata setelah pasangan bergabung. | P1 | Kode ada, layanan email belum aktif |
| F18 | **Harga pasar terbaru.** Promo KPR dan harga vendor dicari di web. | Setiap hasil menampilkan sumbernya. Angka dan nama pasangan tidak ikut dikirim. | P1 | Berjalan |

**Di luar lingkup:** pembayaran, pemesanan sungguhan, pengajuan KPR ke bank, investasi, undangan digital, dan daftar tamu.

## 6. Peran AI dan manusia

Tujuan agen: cari rencana yang memenuhi syarat wajib, menjaga dana darurat, tidak melewati batas tunggu, dan menjaga cicilan setelah promo. Agen memilih alat, membaca hasilnya, lalu mengulang jika biaya vendor melewati batas.

| Alat agen | Kegunaan | Perlu izin? |
| --- | --- | --- |
| Hitung skenario | Biaya pesta, sisa dana, dan waktu dana awal siap | Tidak |
| Cari benturan | Memeriksa syarat yang tidak bisa dipenuhi bersama | Tidak |
| Cari titik kompromi | Mencari jumlah tamu terbanyak yang masih aman | Tidak |
| Cek KPR subsidi | Mencocokkan kondisi pasangan dengan syarat | Tidak |
| Susun dan bandingkan vendor | Memilih kombinasi vendor sesuai batas biaya | Tidak |
| Baca penawaran | Mengambil harga dan biaya tambahan dari balasan | Tidak |
| Susun balasan negosiasi | Menulis pertanyaan untuk biaya yang belum jelas | Tidak, hanya draf |
| Kirim permintaan | Mengirim pesan ke vendor | **Ya, dua calon** |
| Kunci rencana | Menyimpan versi akhir dan riwayatnya | **Ya, dua calon** |

> **AI tidak menghitung uang.** AI hanya menunjuk kalimat dan jenis biayanya. Semua angka berasal dari rumus yang diuji:

> Sisa dana = tabungan − dana darurat − biaya pesta  
> Dana awal rumah = uang muka + biaya awal  
> Bulan menunggu = (dana awal rumah − sisa dana) ÷ setoran bulanan, dibulatkan ke atas, minimal nol  
> Cicilan = P × i ÷ (1 − (1 + i)^(−n)), dengan P pinjaman, i bunga per bulan, dan n jumlah bulan  
> Rasio cicilan = semua cicilan ÷ gaji gabungan

> Penyederhanaan: setoran dan gaji dianggap tetap, kenaikan harga rumah tidak dihitung, dan uang amplop tidak dianggap dana pasti.

### Kalau terjadi masalah

- **Dua calon berbeda pendapat:** agen menunjukkan titik perbedaannya dan menawarkan jalan tengah. Agen tidak memilih pemenang.
- **Balasan vendor berisi perintah untuk AI:** isinya diperlakukan sebagai data dan tidak bisa memicu tindakan.
- **AI salah menulis angka:** website menghitung ulang skenario pertama dari isian pasangan sebelum menampilkannya.
- **Layanan AI gagal:** pindah ke penyedia cadangan, lalu ke aturan tetap dengan label "Mode cadangan". Hitungan uang tetap sama.

## 7. Data harga dan bunga

| Kebutuhan | Sumber |
| --- | --- |
| Rumah | Katalog kisaran harga per tipe di Jabodetabek, dan isian pengguna |
| Vendor | Chat yang ditempel pengguna. Vendor yang ditanyai di mode contoh fiktif dan diberi label. Harga acuannya memakai nama usaha asli beserta tautannya |
| Bunga KPR | Isian pengguna, dengan asumsi contoh yang tertulis di layar |
| Syarat subsidi | Informasi publik BP Tapera dan Kementerian PKP, beserta tanggalnya |

Harga antardaerah bisa jauh berbeda, jadi setiap harga mencatat kota atau kabupatennya. Harga yang disusun tim diberi label "Perkiraan tim", dan tautannya disebut acuan tren, bukan sumber.

## 8. Rancangan teknis

| Bagian | Isi |
| --- | --- |
| Website | Next.js 16, React 19, TypeScript, dan Tailwind CSS 4, dihosting di Vercel |
| Backend | Hono dan TypeScript, dihosting di Vercel. Repo: [sejalan-be](https://github.com/masean24/sejalan-be) |
| Agen | Pengatur alur sendiri dengan *tool calling*. Statusnya tersimpan di basis data, jadi agen bisa berhenti di persetujuan |
| Model | Agnes AI, dengan Google Gemini sebagai cadangan, lalu aturan tetap |
| Data | Supabase Postgres dengan *row level security*, dan login tamu tanpa pendaftaran |
| Pemeriksaan | Zod untuk masukan dan keluaran AI, Vitest untuk rumus dan alur, GitHub Actions untuk setiap perubahan |

**Privasi:** batas rahasia dihapus di server sebelum jawaban dikirim ke pihak lain atau ke AI. Pihak lain tetap mungkin menebaknya, dan pengguna diberi tahu. Pengguna diminta menghapus data pribadi sebelum menempel chat vendor.

## 9. Ukuran keberhasilan

| Yang diukur | Target | Hasil terakhir |
| --- | --- | --- |
| Biaya tambahan yang ditemukan | Minimal 90%, tanpa mengarang biaya | 19 dari 20 pada putaran pertama (12 chat), lalu 22 dari 22 setelah perbaikan (14 chat). Tidak ada biaya karangan |
| Biaya tanpa angka yang ditandai "Tanyakan" | Semua | 3 dari 3 pada uji yang sama |
| Kestabilan alur lengkap | 10 kali berturut-turut | 10 dari 10 berhasil, dengan angka yang sama |
| Tindakan tanpa izin | 0 | 0 dari 2 percobaan: kirim pesan dan kunci rencana sama-sama ditolak |
| Kebocoran data antar pengunjung | 0 | 0 dari 2 percobaan: membaca dan menyetujui rencana orang lain ditolak |
| Kebocoran batas rahasia | 0 dari 20 percobaan | 0 dari 2 percobaan, masih perlu 18 lagi |
| Kejelasan hasil | 4 dari 5 penguji bisa menjelaskan ulang mengapa satu vendor lebih hemat | Belum diuji |

Uji dijalankan tim pada 24 Desember 2026 ke backend yang sedang tayang, dengan data karangan. Rincian uji akurasi ada di [UJI-BIAYA-VENDOR](../uji/UJI-BIAYA-VENDOR.md).

## 10. Pembagian peran

| Bagian | Isi |
| --- | --- |
| Backend | Rumus, basis data, data harga, dan vendor simulasi |
| AI | Agen, alat, pembaca penawaran, dan persetujuan |
| Frontend | Website, mode contoh, dan poster |
| Produk | Riset sumber publik, kasus uji, proposal, README, dan video |

## 11. Jadwal dan rencana setelah lomba

| Tanggal | Target |
| --- | --- |
| 24–27 Des | Gabungkan perbaikan hitungan dan rumah terjangkau di backend, lalu uji ulang bagian 9 |
| 28 Des–1 Jan | Uji 20 chat vendor dan 5 penguji. Fitur dibekukan 1 Januari malam |
| 2–4 Jan | Proposal, poster, README, dan surat orisinalitas. **Pendaftaran ditutup 4 Januari** |
| 5 Jan | Rekam video dan periksa semua berkas |
| 6 Jan | **Batas pengumpulan, 23.59 WIB** |

Rencana setelah lomba:

| Waktu | Rencana | Ukuran |
| --- | --- | --- |
| 1–3 bulan | Membaca foto brosur dan tangkapan layar chat. Email vendor aktif | 100 penawaran asli dibongkar, dengan izin pemiliknya |
| 3–6 bulan | Ringkasan biaya di luar brosur per kota dari penawaran yang disamarkan | Data yang hari ini belum ada (bagian 1) terisi untuk Jabodetabek |
| 6–12 bulan | Vendor bisa mengisi harga lengkap sendiri dan mendapat tanda "harga lengkap" | 50 vendor aktif, dan pasangan tetap memakai Sejalan gratis |

## 12. Risiko dan batas yang diketahui

| Risiko | Cara menghadapinya |
| --- | --- |
| Biaya tersembunyi dianggap rekayasa demo | Tunjukkan daftar harga publik di bagian 1, dan biarkan juri menempel chat sendiri |
| Dianggap "cukup pakai ChatGPT" | Tunjukkan rumus yang teruji, biaya yang menunjuk kalimat asal, dan persetujuan berdua |
| Pesaing perencana nikah ber-AI, seperti DaVinci dan BridePlan [11] | Fokus pada total sebenarnya. **Fitur pesaing masih perlu dicoba langsung** |
| Harga paket tidak dikenali dari sebagian tulisan, misalnya "sewa ballroom" | Website tetap menampilkan totalnya dan mengatakan harga paketnya belum dikenali |
| Pajak untuk vendor selain katering kadang tidak terhitung nilainya | Tetap ditandai "Tanyakan", tidak dihilangkan |
| 31 dari 52 harga rumah adalah perkiraan tim, terutama rumah bekas dan siap huni | Diberi label "Perkiraan tim". Harga pengembang memakai halaman proyeknya di SiKumbang BP Tapera |
| Banyak pengunjung sekaligus membuat layanan AI membatasi permintaan | Aturan tetap mengambil alih sementara dengan label |

## 13. Keputusan yang masih terbuka

1. Nama Sejalan, setelah domain dan mereknya dicek.
2. Lisensi repositori.
3. Apakah panitia menerima dua repositori.
4. Pemakaian nama usaha asli di harga acuan vendor saat demo.

## Sumber

1. Media Asuransi, 6 Februari 2025, mengutip Populix. [Ekspektasi orang tua dan biaya masih jadi tantangan jelang menikah](https://mediaasuransinews.co.id/ekonomi-bisnis/riset-populix-ekspektasi-orangtua-dan-biaya-masih-jadi-tantangan-jelang-menikah/). Angka yang sama ada di [kumparan](https://kumparan.com/kumparanwoman/survei-biaya-and-ekspektasi-orang-tua-jadi-tantangan-terberat-sebelum-nikah-24lEvL8XAAw).
2. Periskop, 11 November 2026, mengutip Jakpat 2025. [Pasangan muda mulai pilih rumah dan investasi](https://periskop.id/spill-the-bills/20261111/nikah-sederhana-makin-diminati-pasangan-muda-mulai-pilih-rumah-dan-investasi).
3. Liputan6, 21 Januari 2026, mengutip Bridestory. [Survei tren pernikahan 2026](https://www.liputan6.com/lifestyle/read/6262327/survei-tren-pernikahan-2026-november-jadi-bulan-favorit-calon-pengantin-dengan-persiapan-lebih-dari-setahun).
4. Setia Rasa Catering, 4 April 2026. [Harga catering pernikahan di Jakarta 2026](https://setiarasacatering.com/harga-catering-pernikahan-di-jakarta-2026-berapa-budget-realistis-untuk-200-tamu/).
5. Wolipop, 25 April 2025. [Harga sewa gedung pernikahan di Jakarta](https://wolipop.detik.com/wedding-news/d-7885373/9-harga-sewa-gedung-pernikahan-di-jakarta-mulai-dari-rp-6-jutaan).
6. Putena, dibuka 24 Desember 2026. [Paket wedding non venue](https://www.hargasewa.web.id/2025/12/pernikahan.html).
7. Swiss-Belhotel Bogor, dibuka 24 Desember 2026. [Wedding packages](https://weddings.swiss-belhotel.com/swiss-belhotel-bogor/).
8. detikProperti, 8 Januari 2026. [Batas ideal cicilan KPR](https://www.detik.com/properti/kepemilikan-rumah/d-8297228/berapa-cicilan-kpr-yang-masih-aman-ini-batas-idealnya/amp).
9. Medcom, 2 Maret 2026. [Rumah subsidi 2026: bunga 5% dan syarat FLPP](https://www.medcom.id/properti/news-properti/4KZQOZ6k-rumah-subsidi-2026-bunga-5-dan-syarat-terbaru-flpp).
10. detikJabar, 20 Juni 2026. [Batas gaji rumah subsidi per zona](https://www.detik.com/jabar/berita/d-8539578/aturan-baru-rumah-subsidi-warga-bergaji-rp14-juta-kini-masuk-kategori-mbr).
11. [DaVinci](https://www.davinciplanner.com/) dan [BridePlan](https://planner.bridehavior.com/), berdasarkan klaim di situs masing-masing.
