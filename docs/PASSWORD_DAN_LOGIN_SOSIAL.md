# Kebijakan Password dan Ikon Login Sosial SiZisNur

Tanggal implementasi: 9 Desember 2026  
Cakupan: prototype browser SiZisNur V5; autentikasi tetap simulasi lokal.

## 1. Aturan password baru

Setiap password yang dimasukkan pengguna pada proses pembuatan atau penggantian password wajib memenuhi seluruh kriteria berikut:

- Minimal 12 karakter.
- Memuat setidaknya satu huruf besar (`A–Z`).
- Memuat setidaknya satu huruf kecil (`a–z`).
- Memuat setidaknya satu angka (`0–9`).
- Memuat setidaknya satu simbol/non-alfanumerik.

Kebijakan ini diterapkan pada:
- Registrasi mandiri Muzakki.
- Pembuatan akun Panitia oleh Admin lembaga dan penggantian password saat edit akun.
- Penetapan password Admin awal melalui konsol Admin SiZisNur.
- Penggantian password pertama setelah login menggunakan kredensial sementara.
- Perubahan password dari menu Akun & Keamanan.
- Pemulihan/reset password setelah verifikasi OTP.

Password login dan password saat ini hanya digunakan untuk autentikasi, sehingga tidak ditampilkan sebagai indikator pembuatan password.

## 2. Progressive UI/UX

`js/password-strength.js` menambahkan lapisan presentasi pada form yang dirender dinamis:
- Meter progres dan status kekuatan berubah ketika pengguna mengetik.
- Lima kriteria ditandai satu per satu ketika terpenuhi.
- Kolom konfirmasi menampilkan status cocok/tidak cocok secara langsung.
- Tombol tampil/sembunyikan password tersedia untuk membantu pemeriksaan input.
- Komponen mengikuti warna tema SiZisNur dan mendukung tampilan gelap.

Validasi otoritatif pada level alur prototype berada di `js/authentication.js` melalui `validateStrongPassword()`. UI progresif bukan pengganti validasi proses: setiap handler pembuatan/perubahan/reset password tetap memeriksa ulang sebelum menyimpan hash atau memulai tahap OTP.

## 3. Ikon provider

Login sosial dan bagian **Akun tertaut & login cepat** menggunakan ikon brand Iconify untuk Google, Facebook, dan Microsoft. Ini hanya perubahan presentasi. Penautan/login provider tetap `local-simulation`, memerlukan OTP SiZisNur sesuai alur yang sudah ada, dan belum merupakan OAuth. Tidak ada token provider atau integrasi eksternal yang ditambahkan.

## 4. Batas keamanan prototype

Akun, hash PBKDF2, dan OTP masih diproses di browser/perangkat lokal. Tidak ada backend autentikasi, rate limit server-side, pengiriman OTP nyata, OAuth, atau manajemen sesi server. Kebijakan ini meningkatkan konsistensi validasi UX dan proses lokal, tetapi tidak menjadikan prototype siap produksi. Akun demo bawaan yang sudah ada dipertahankan untuk kompatibilitas skenario demonstrasi; jangan gunakan kredensial demo sebagai standar password akun nyata.

## 5. Berkas terkait

- `js/authentication.js` — validasi password di jalur proses dan markup autentikasi.
- `js/password-strength.js` — interaksi progresif dan konfirmasi password.
- `css/password-strength.css` — styling tema SiZisNur.
- `index.html` — pemuatan aset baru.
- `service-worker.js` — cache shell versi baru.
