# Struktur folder

Repo ini (`sejalan-fe`) berisi website Sejalan. Backend, basis data, rumus, dan agen ada di repo [sejalan-be](https://github.com/masean24/sejalan-be).

| Folder | Isi |
| --- | --- |
| `src/app/` | Halaman dan tata letak. `error.tsx` tampil bila satu halaman gagal, `global-error.tsx` bila tata letaknya sendiri yang gagal. `lapor/` menerima laporan galat dan kecepatan dari browser lalu menulisnya ke log server. `robots.ts`, `sitemap.ts`, dan `opengraph-image.jpg` untuk mesin pencari dan pratinjau tautan |
| `src/komponen/kerangka/` | Navbar, tab bar ponsel, sakelar tema, kepala halaman, transisi antarhalaman (`Transisi.tsx`), agen yang berjalan saat menunggu (`AgenBerjalan.tsx`), kartu hitung ulang saat rencana naik versi (`PerluHitungUlang.tsx`), dan skrip awal di `<head>`. Isi panel Aktivitas agen (`IsiAktivitasAgen.tsx`) baru diunduh saat panelnya dibuka, dan halaman lain baru dipramuat setelah isi halaman tampil (`prapemuatan.ts`). Pemandangan tiap halaman ditulis sebagai data di `Pemandangan.tsx` |
| `src/komponen/ui/` | Tombol, pil status, kartu, isian, tab bergeser (`Tab.tsx`), tombol salin yang melapor bila gagal (`TombolSalin.tsx`), pemberitahuan data yang dibaca AI (`CatatanAi.tsx`), dan gerak saat masuk layar (`Muncul.tsx`) |
| `src/komponen/rumah/` | Gambar dan kartu rumah, asal harganya (`AsalHarga.tsx`), serta katalog di Profil (`DaftarKatalog.tsx`) |
| `src/komponen/beranda/` | Tujuh adegan beranda. Hasil survei sebagai barisan tamu ada di `AdeganBukti.tsx`. Rumah yang terjangkau setelah pesta ada di `AdeganRumah.tsx`. Adegan pulang, fitur, dan amplop ditambat saat digulir; hitungan geraknya di `gerak.ts`, gulir halusnya di `GulirHalus.tsx`, tampilan saat dimuat ulang di `Lanjut.tsx`. Intro diatur `Intro.tsx` dan `globals.css`, judul yang hurufnya berpindah di `JudulBerubah.tsx` dan `huruf.ts` |
| `src/data/` | Penghubung ke backend: `klien.ts` memanggil API, `sesi.ts` login tamu (hanya memakai pustaka login Supabase), `rencana.tsx` menyimpan status untuk halaman, `pembuka.ts` meminta rencana terakhir sejak HTML dibuka lewat skrip kecil di `<head>`, `nama-peran.ts` mengganti nama calon dengan Laki-Laki dan Perempuan, `langkah-agen.ts` mengubah kabar agen menjadi pos dan kalimat di layar tunggu, `tipe.ts` bentuk data kontrak 2.4.0, `isian-profil.ts` memeriksa isian Profil sebelum disimpan, `selaras.ts` menyamakan rencana setelah versinya naik, `pesan-vendor.ts` aturan memilih vendor dan saluran di halaman Pesan, `katalog.ts` saringan dan isian dari katalog rumah (`katalog-rumah.json` rekamannya), `rumah-contoh.json` rekaman rumah terjangkau untuk pasangan contoh, `bukti.ts` angka survei di beranda, `contoh-chat.ts` tiga chat vendor karangan, `tempelan.ts` menyimpan hasil perbandingan vendor di browser per versi rencana, `klien-contoh.ts`, `rekaman.json`, dan `rekaman-gedung.json` pengganti saat backend tidak dipasang |
| `src/lib/` | Format rupiah, dan `teks-vendor.ts` yang merapikan tulisan harga di chat vendor sebelum dibaca backend, `baca-angka.ts` yang membaca angka tempelan, `email.ts` yang memeriksa alamat email dengan pola backend, `salin.ts` untuk papan klip, `fokus.ts` yang menjaga fokus keyboard saat tombolnya hilang, `kode-tautan.ts` yang mengeluarkan kode rahasia dari alamat halaman, `lapor.ts` yang menyamarkan laporan sebelum dikirim, serta `gerak-layar.ts` untuk gerak saat digulir. Tidak ada rumus uang di sini |
| `public/gambar/` | Ilustrasi kertas dalam format WebP, satu untuk tiap mode: `-terang` dan `-malam`. `pulang-1` sampai `pulang-4` adalah lapisan satu adegan, dan `elemen/` berisi benda satuan untuk pemandangan halaman |
| `tests/` | Pengujian unit untuk data, format, dan laporan |
| `e2e/` | Pengujian alur utama dan aksesibilitas di browser. `backend-tiruan.ts` menggantikan `sejalan-be` dan login, dengan angka dari `rekaman.json` |
| `scripts/` | Pemeriksaan untuk CI: ukuran JavaScript, kunci rahasia, dan build untuk E2E |
| `docs/` | Dokumen tim. `gambar/` berisi tangkapan layar untuk README |

## Layar

| Alamat | Layar |
| --- | --- |
| `/` | Beranda tujuh adegan |
| `/profil` | Kondisi dana, rumah, dan masukan tiap pihak. Di sini juga pasangan menghapus rencana atau keluar dari perangkat |
| `/skenario` | Tiga skenario pesta, rumah yang masih terjangkau setelahnya, rencana KPR, dan pencarian harga pasar di web (`CekPasar.tsx`) |
| `/pesan` | Pesan ke vendor dan izin kirim. Di rencana contoh, satu pertanyaan bisa dikirim ke tiga katering simulasi sekaligus |
| `/penawaran` | Balasan vendor, biaya sebenarnya, total tiga katering yang ditanyai bersama dan pilihan kateringnya (`TotalKatering.tsx`), dan perbandingan vendor dari chat yang ditempel (`?bandingkan` membuka tab itu langsung) |
| `/persetujuan` | Pilihan akhir, katering yang dipakai, persetujuan berdua, dan rencana terkunci |

## Batas antarfolder

1. Website tidak menghitung uang. Angka di layar datang dari backend, atau dari rekaman jawaban backend.
2. Komponen tidak memanggil API langsung. Semua pemanggilan lewat `src/data/`.
3. Batas dana rahasia pihak lain tidak pernah disimpan di browser.
4. Warna hanya dari token di `src/app/globals.css`. Cetakan selalu memakai warna terang.
