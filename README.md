# Nojobless • Android 0.1

Prototipe untuk uji terbatas. Demo berisi data fiktif Bogor. Server publik belum disediakan.

## Coba tanpa server

Pasang APK uji pada Android 9 atau lebih baru dengan Android System WebView terkini. Alternatifnya buka Nojobless.html di Chrome untuk demo lokal. Tidak ada pengiriman pesan ke orang sungguhan dalam demo. Data simulasi hilang ketika aplikasi dimuat ulang.

1. Buka **Pindai** dan ketuk **Fotografer ›** di atas figur. Coba panah dan tombol Lurus. Buka **Chat dengan Alya Pratiwi** dan kirim pesan contoh.
2. Buka **Pasang → Jasa → Tukang kebun**. Isi judul, tarif, deskripsi, lalu terbitkan. Di Profil atau Sekitar, ketuk pemberitahuan kebutuhan yang cocok.
3. Coba filter Produk. Ketuk titik peta atau kartu untuk melihat rincian dan chat. Daftar membantu saat beberapa penawaran berada pada titik yang sama.

## Server bersama untuk dua HP

Pakai host Linux dengan Docker Compose, DNS domain uji yang diarahkan ke host, serta port 80 dan 443 tersedia. Gunakan lingkungan terbatas dan akun uji. Dari folder yang berisi compose.yaml, buat .env baru untuk instalasi pertama. Ganti api.contoh.id dengan domain sendiri. Simpan sandi agar volume lama tetap bisa dibuka.

```sh
printf 'DB_PASSWORD=%s\nDOMAIN=api.contoh.id\n' "$(openssl rand -hex 32)" > .env
chmod 600 .env
docker compose -f compose.yaml -f compose.https.yaml up -d --build
docker compose -f compose.yaml -f compose.https.yaml logs --tail 60
curl https://api.contoh.id/health
```

Respons sehat adalah `{"ok":true}`. Caddy menangani HTTPS dan meneruskan ke Node.js. PostgreSQL memakai volume data. Jika sudah punya reverse proxy, cukup gunakan `docker compose up -d --build` dan arahkan satu proxy tepercaya ke 127.0.0.1:3000. Pastikan proxy mengganti header alamat klien. Port ini hanya untuk akses lokal. Untuk menghentikan layanan gunakan perintah compose yang sama dengan `down` menggantikan `up -d --build`. Jangan gunakan opsi penghapusan volume jika data masih dibutuhkan.

### Uji lapangan

1. Di kedua APK pilih **Profil → Hubungkan server / daftar**. Isi URL HTTPS yang sama, gunakan dua email berbeda dan kata sandi uji minimal 8 karakter. Izinkan lokasi presisi. APK uji menyimpan sesi di memori sampai ditutup, versi Expo menggunakan SecureStore.
2. HP A memasang Jasa Fotografer. Di Profil pilih publikasi tersebut, ketuk **Bagikan lokasi langsung untuk AR** dan biarkan aplikasi di depan. Satu publikasi per akun dapat tampil langsung. Sentuh pita hijau untuk berhenti.
3. HP B memasang Butuh Fotografer dalam radius 1 km. HP A mengecek ikon lonceng di Sekitar. Pencocokan menggunakan kategori yang sama, jarak dari titik pemasangan jasa, dan lokasi terakhir penyedia. Ketiganya harus sesuai. Publikasi berlaku 24 jam.
4. Uji di tempat terbuka, jarak 10–25 m dengan kedua HP setinggi dada. HP B membuka Pindai dan mengizinkan kamera. Pegang secara potret, putar perlahan ke HP A, ketuk label dan cek nama. Coba berkirim pesan. Jika label bertumpuk, gunakan daftar bawah kamera. Hentikan berbagi di A lalu pastikan label hilang. Ulangi dengan akun ketiga dan uji blokir.
5. Catat jarak sebenarnya, ketelitian GPS kedua HP, arah, pergeseran label dan waktu pembaruan. Jika izin ditolak, aktifkan ulang melalui Pengaturan Android. Saat sinyal buruk, gunakan daftar dan peta.

## Cara kerja dan batas

- Peta memakai posisi publikasi yang dibulatkan ke 0,001 derajat. Server menghitung jarak Haversine dengan koordinat asli. Informasi kebutuhan ada di aplikasi saat aktif. Daftar diperbarui sekitar 9 detik, percakapan 3 detik (100 pesan terakhir), radar 2,3 detik, dan lokasi AR 4 detik. Belum ada push ketika aplikasi ditutup.
- AR memakai kamera belakang dan orientasi HP. Vektor timur, utara, atas diproyeksikan ke layar. Selisih vertikal = tinggi HP tujuan + 1 m dikurangi tinggi HP pemindai. Bila ketelitian vertikal salah satu sensor tidak tersedia atau melebihi 3 m, kedua HP diasumsikan setinggi sama. Sudut pandang vertikal perkiraan 65 derajat. APK memakai sensor rotation vector dengan koreksi deklinasi, Expo memakai DeviceMotion tanpa koreksi deklinasi.
- Batas radar 100 m, ketelitian horizontal harus 35 m atau lebih baik. Posisi bisa meleset jauh ketika saling berdekatan, di dalam ruangan, atau dekat logam. Tidak ada pengenalan wajah, penentuan identitas dari kamera, pelacakan kepala, atau deteksi tembok. Kamera diproses untuk pratinjau lokal. Tidak ada unggahan gambar.
- Pengguna AR memberi akses koordinat presisi ke akun lain yang melaporkan posisi dalam jangkauan. Lokasi klien dapat dipalsukan. Gunakan hanya untuk peserta uji yang dikenal. Sinyal kedaluwarsa di server setelah 15 detik tanpa pembaruan. Pembersihan data kedaluwarsa berjalan setiap menit. Peta APK memakai ubin OpenStreetMap, versi Expo memakai Google Maps. Penyedia peta dapat melihat area yang dimuat.
- Sebelum peluncuran umum, tambahkan verifikasi akun, pelaporan dan moderasi, pembatasan pelacakan dan pemalsuan GPS, kendali retensi dan penghapusan akun, pengujian keamanan dan perangkat, serta layanan peta sesuai kapasitas. Pesan tersimpan di server tanpa enkripsi ujung-ke-ujung. Produk berupa etalase dan chat, belum ada pembayaran.

## Pengembangan

Gunakan Node.js 24 dan npm. Folder server berisi API Express, skema PostgreSQL dan pengujian. Untuk instalasi mandiri, set DATABASE_URL ke basis data kosong khusus Nojobless lalu jalankan npm ci dan npm start dari folder server. Skema dibuat otomatis. npm test memakai PGlite sementara. Untuk pengujian PostgreSQL terpisah, set TEST_DATABASE_URL ke basis data uji baru yang kosong.

Folder mobile memuat React Native dan Expo SDK 54. Jalankan dari folder tersebut.

```sh
npm ci
node geo.test.mjs
npx expo export --platform android
```

Untuk build native siapkan Android SDK, JDK 17, variabel GOOGLE_MAPS_API_KEY yang dibatasi untuk id.nojobless.app dan sertifikat penandatangan, lalu jalankan `npx expo run:android`. EXPO_PUBLIC_API_URL opsional untuk mengisi URL awal. Profil EAS preview juga tersedia. Gunakan kunci penandatangan sendiri untuk distribusi.

APK terlampir memakai kode layar bersama melalui React Native Web dengan Android WebView dan penghubung Java untuk GPS, orientasi dan izin kamera. Untuk membuat ulang, jalankan `node build.cjs` dari mobile, kemudian dari folder utama jalankan `bash android-test/build.sh` di Linux dengan JDK 17, zip, BT menunjuk folder Android build-tools 36, JAR menunjuk platform android-35/android.jar, KS berisi jalur keystore sendiri dan KSPASS diekspor sebagai sandinya. HTML dan APK dibuat satu tingkat di atas folder utama. Kunci uji privat tidak disertakan. Pemasangan dengan kunci berbeda memerlukan penghapusan APK uji lama.

## Verifikasi selama pembuatan

Lulus uji proyeksi dan API dua akun di PostgreSQL, termasuk jarak sekitar 990 m dan 1.012 m, chat, pemblokiran, serta berhenti berbagi. Antarmuka web diuji di Chromium dengan koordinat dan sensor simulasi serta API lokal. Ekspor Android Expo berhasil. APK hibrida berhasil dikompilasi dan diverifikasi tanda tangannya. Docker Compose, HTTPS publik, kamera dan sensor pada HP fisik belum diuji.
