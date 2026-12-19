# Nojobless Live 1.0 | Panduan VPS dan Android

Paket ini memuat server Node.js, PostgreSQL, antarmuka web yang sudah dibangun, APK Android terpisah dan kode sumber. Tidak ada akun bawaan, titik lokasi contoh atau percakapan awal. Tim menentukan domain sendiri. Gunakan satu subdomain khusus tanpa awalan jalur untuk API dan web.

## 1. Persiapan administrator

Instalasi otomatis ditujukan untuk VPS Debian atau Ubuntu dengan systemd, situs di sites-available dan sites-enabled, serta satu reverse proxy langsung yang menghadap internet. Untuk panel hosting, beberapa lapis proxy atau instalasi yang sudah ada, tinjau berkas deploy sebelum menerapkan konfigurasi. Jangan menimpa situs yang ada. Jalankan dari folder hasil ekstraksi yang berisi server dan deploy.

- Arahkan DNS A ke IPv4 VPS. Gunakan AAAA hanya jika IPv6 sudah dikonfigurasi pada web server. Siapkan port TCP 80 dan 443. Pertahankan akses SSH tim. Jangan buka PostgreSQL atau port 3187 ke internet.
- Siapkan Node.js 24 dan npm secara global di /usr/bin atau /usr/local/bin. Periksa dengan node -v dan npm -v. Gunakan PostgreSQL lokal yang aktif di port 5432 dengan akses administrasi lokal oleh akun postgres. Pastikan basis data dan role nojobless serta port 3187 belum digunakan.
- Gunakan Nginx atau Apache yang sudah aktif. Pasang dependensi sesuai pilihan berikut. Cadangkan konfigurasi lama terlebih dahulu.

### Nginx

```bash
sudo apt-get update
sudo apt-get install postgresql postgresql-client curl openssl iproute2 certbot python3-certbot-nginx nginx
read -rp "Subdomain tanpa https://: " DOMAIN
sudo bash deploy/install.sh "$DOMAIN" nginx
```

### Apache

```bash
sudo apt-get update
sudo apt-get install postgresql postgresql-client curl openssl iproute2 certbot python3-certbot-apache apache2
read -rp "Subdomain tanpa https://: " DOMAIN
sudo bash deploy/install.sh "$DOMAIN" apache
```

Pilih satu prosedur. Ikuti dialog Certbot. Skrip membuat akun layanan Linux, database kosong, kata sandi acak, kode pendaftaran, berkas /etc/nojobless.env dengan izin 600, dan layanan nojobless. Aplikasi disimpan di /opt/nojobless/server. Installer hanya untuk pemasangan pertama. Jangan mengirim berkas .env ke pengguna atau menyimpan ZIP di direktori web publik.

## 2. Verifikasi sebelum membagikan akses

```bash
sudo systemctl status nojobless --no-pager
curl -fsS http://127.0.0.1:3187/health
bash deploy/check.sh "$DOMAIN"
sudo grep '^INVITE_CODE=' /etc/nojobless.env
sudo certbot renew --dry-run
```

Hasil health harus memuat {"ok":true}. Skrip check menguji akses HTTPS, halaman web, penolakan akses anonim dan header aplikasi Android tanpa memasukkan data. Pastikan HTTP beralih ke HTTPS. Jika sertifikat gagal, periksa DNS dan firewall lalu jalankan sudo certbot --nginx --redirect -d "$DOMAIN" atau gunakan --apache. Jangan jalankan ulang installer di atas instalasi parsial. Jika 502, lihat sudo journalctl -u nojobless -n 80 --no-pager dan uji health lokal. Jika kode 429, periksa apakah proxy memberikan IP klien yang benar. Nginx dan Apache di sini diasumsikan sebagai satu-satunya proxy.

Bagikan alamat https:// diikuti domain resmi dan kode undangan hanya kepada pengguna yang diizinkan. Kode ini berlaku untuk pendaftaran, tidak diminta saat login. Ganti nilainya melalui sudoedit /etc/nojobless.env lalu sudo systemctl restart nojobless. Nilai INVITE_CODE yang kosong membuka pendaftaran untuk semua orang. Pertahankan undangan sampai ada moderasi, prosedur penghapusan akun, verifikasi identitas dan peninjauan privasi.

## 3. Menjalankan aplikasi melalui internet

1. Pasang Nojobless_Live.apk di dua HP Android 9+ dengan WebView yang mutakhir. Aplikasi memakai paket id.nojobless.live dan dapat berdampingan dengan versi lama. Buka Nojobless Live. Alternatif web tersedia di alamat HTTPS yang sama. Gunakan APK untuk akses sensor Android yang lebih lengkap.
2. Gunakan jaringan berbeda, misalnya data seluler dan Wi-Fi. Alamat server sudah tertanam di aplikasi (mobile/config.js) dan tidak ditanyakan kepada pengguna. Masukkan nama, email, kata sandi dan kode undangan. Gunakan akun berbeda. Token hanya di memori APK dan web. Jika aplikasi ditutup penuh, masuk lagi.
3. Izinkan GPS presisi. Pada HP A pilih Pasang, Jasa, kategori dan informasi yang benar lalu terbitkan. Pengguna B yang berada dalam 1 km dapat melihat publikasi dan memulai percakapan. Selain Jasa, Butuh dan Produk tersedia jenis Tujuan (teks bebas, misalnya Menuju kampus UIKA). Atur dari Profil, Tujuan saya. Tujuan aktif pemilik tampil sebagai label tambahan pada AR dan berlaku 24 jam. B juga dapat memasang Butuh pada kategori sama. Periksa lonceng di A. Publikasi berakhir dalam 24 jam.
4. Untuk lokasi privat, B mengirim pesan lebih dahulu. Di A buka Profil, pilih publikasi, pilih Hanya nama pengguna B dan tekan Bagikan lokasi langsung untuk AR. Opsi Semua akun dalam 100 m mengungkapkan koordinat presisi kepada semua akun dalam radius tersebut, terus-menerus selama aktif termasuk saat layar mati. Pilih dengan hati-hati. Pada APK, tekan Aktifkan: dapat dipindai AR. Berbagi berjalan di latar belakang (notifikasi Nojobless Live aktif tampil) sehingga aplikasi A tidak perlu dibuka, dan terus berjalan sampai dimatikan dengan tombol Matikan di aplikasi atau pada notifikasi. Tidak ada batas waktu otomatis. Berbagi berhenti sendiri hanya jika publikasi berakhir (24 jam), sesi tidak valid atau sistem menghentikan aplikasi. Pada web di browser, berbagi tetap berhenti saat tab ditinggalkan.
5. Di B pilih Pindai, izinkan kamera, pegang vertikal dan arahkan ke A di area terbuka sekitar 15–30 m. Periksa label, nama dan jarak. Pilih Peta langsung untuk mengikuti pergerakan. Coba berpindah beberapa meter. Pastikan akun ketiga tidak melihat posisi privat. Tekan pita hijau di A dan pastikan sinyal hilang di B. Ulangi dengan internet terputus dan tunggu kedaluwarsa.
6. Jika tidak muncul, periksa izin, kualitas sinyal kedua perangkat, pilihan penerima, pemblokiran, kamera belakang, sensor orientasi dan koneksi HTTPS. Buka kembali Pindai setelah memperbaiki izin. Browser tanpa orientasi absolut mungkin hanya menampilkan daftar dan peta.

## 4. Operasional dan perlindungan data

- Gunakan sudo bash deploy/backup.sh untuk membuat dump PostgreSQL di /var/backups/nojobless. Sesi dan posisi langsung tidak dicadangkan. Enkripsi dan pindahkan salinan ke penyimpanan terbatas, atur rotasi, lalu uji pemulihan di database terpisah menggunakan pg_restore --no-owner. Cadangkan konfigurasi secara aman. Untuk pembaruan, simpan versi lama dan dump, perbarui server beserta public/index.html, schema.sql dan lockfile (skema otomatis diperbarui saat server dinyalakan, termasuk jenis Tujuan pada database lama), jalankan npm ci --omit=dev --ignore-scripts di direktori server dan restart layanan. Uji ulang check.sh.
- Posisi publikasi dibulatkan pada peta umum. Server menerima koordinat asli untuk pencarian. Pada APK, berbagi AR berjalan sebagai layanan latar belakang Android (izin notifikasi diminta saat pertama diaktifkan, wake lock dan GPS aktif selama berbagi sehingga baterai lebih cepat terkuras; beberapa merek HP perlu pengecualian penghemat baterai). Posisi dikirim sekitar 4 detik sekali dan memindai sekitar 2,3 detik sekali. Batas akurasi 35 m. Posisi tanpa pembaruan selama 15 detik disaring server. Pembersihan fisik berjalan setiap menit. Tidak ada riwayat lintasan. Percakapan disimpan sampai 90 hari, sesi maksimum 30 hari. Akun dan blokir tetap tersimpan. Pesan dapat dibaca administrator database. Kamera ditampilkan secara lokal.
- AR menggunakan GPS dan orientasi untuk memproyeksikan label sekitar satu meter di atas posisi HP. Ini perkiraan arah, tanpa pengenalan wajah atau pelacakan tubuh. Lokasi klien dapat dipalsukan. Jarak pendek dan gangguan kompas dapat menggeser label. Jangan gunakan sebagai bukti identitas. Peta memakai tile OpenStreetMap eksternal. Evaluasi penyedia ubin sesuai skala trafik.
- Sebelum distribusi luas, lakukan uji beban, audit keamanan, pengujian perangkat fisik, kebijakan persetujuan dan retensi, serta pengelolaan laporan penyalahgunaan. Belum ada verifikasi email, pemulihan sandi, push latar belakang atau pembayaran.

## 5. Kode sumber dan pembaruan APK

Server siap dipasang tanpa build mobile. Folder mobile dan android tersedia untuk perubahan tim. Uji pengembangan dengan npm ci dan npm test dari server di lingkungan terpisah tanpa INVITE_CODE. TEST_DATABASE_URL hanya boleh menunjuk database uji kosong. Pengujian membuat data sementara. Tidak ada pengisian otomatis saat server dinyalakan.

Untuk membangun APK dari Linux, gunakan JDK 17, Android SDK platform 35, build-tools 36, zip, Node.js 24, dan keystore milik tim. Atur BT ke folder build-tools, JAR ke android.jar, KS ke keystore dan ekspor KSPASS. Jalankan dari akar paket. Build kini mengompilasi Main.java dan ShareService.java (layanan latar belakang), dan versionCode menjadi 11.

```bash
(cd mobile && npm ci && node geo.test.mjs && node build.cjs)
cp ../Nojobless_Live.html server/public/index.html
bash android/build.sh
```

HTML dan APK dihasilkan satu folder di atas akar paket. Alamat server aplikasi diatur di mobile/config.js (konstanta DEFAULT_API_URL), atau ekspor EXPO_PUBLIC_API_URL sebelum node build.cjs untuk menimpanya. Setelah mengubahnya, bangun ulang HTML, salin ke server/public/index.html dan bangun ulang APK. APK terlampir ditandatangani dengan kunci build sementara. Kunci privat tidak disertakan. Untuk pembaruan jangka panjang, gunakan kunci rilis milik tim sejak distribusi pertama dan tingkatkan versionCode. Pindah kunci memerlukan pencopotan APK lama. Akun dan publikasi tetap disimpan di server.
