# Catatan perbaikan: GPS tidak terbaca dan layar berkedip

Berkas yang diubah: android/Main.java, android/ShareService.java, mobile/device.web.js, mobile/App.js, server/public/index.html (hasil build ulang).

1. Siklus jeda dan lanjut. Dialog izin hanya memicu onPause. Kode lama menjeda WebView dan melepas GPS di onPause, sehingga halaman dianggap tersembunyi, kamera di-unmount, lalu dipasang lagi dan meminta izin lagi. Sekarang jeda hanya di onStop.
2. update() tidak lagi melepas dan mendaftar ulang GPS setiap dipanggil (motion() dulu memanggilnya). Pendaftaran hanya berubah bila keadaan berubah.
3. Fix lokasi tidak lagi dibuang bila elapsedRealtimeNanos bernilai 0 (terjadi pada sebagian HP untuk penyedia jaringan). Ditambah penyedia fused, getLastKnownLocation sebagai awal, dan pemeriksaan Lokasi HP mati.
4. Race pada device.web.js: pembersihan GPS lama bisa mematikan GPS yang baru dimulai. Kini memakai handler per pemanggilan.
5. Izin ditolak permanen tidak lagi diminta ulang berulang. Pesan jelas muncul untuk lokasi presisi dan kamera.
6. Setelah 12 detik tanpa fix, aplikasi menampilkan status penyedia lokasi (gps/network/fused aktif atau mati) untuk diagnosis.

Bangun ulang:
  (cd mobile && npm ci && node geo.test.mjs && node build.cjs)   # menghasilkan ../Nojobless_Live.html
  bash android/build.sh                                             # perlu BT, JAR, KS, KSPASS; versionCode naikkan ke 12 di AndroidManifest.xml
Web server: salin Nojobless_Live.html ke server/public/index.html (sudah dilakukan di paket ini).
