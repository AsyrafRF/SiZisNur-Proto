# Alur Verifikasi Akun SiZisNur — Simulasi Prototype

Tanggal pembaruan: 14 Desember 2026

## 1. Ruang lingkup dan prinsip

Dokumen ini menjelaskan alur verifikasi yang berjalan pada prototype browser SiZisNur. Seluruh proses masih simulasi lokal. Tidak ada pesan email sungguhan, WhatsApp sungguhan, FlowKirim endpoint, SMS gateway, OAuth provider, SDK, redirect, token OAuth, maupun koneksi PocketBase yang dipanggil. Challenge dan status disimpan pada `localStorage`; ini bukan bukti kepemilikan kontak dan bukan kontrol keamanan produksi.

Setiap proses verifikasi kontak hanya memakai **satu kanal**. Jika email dan nomor WhatsApp tersedia sekaligus, pengguna memilih salah satu melalui modal sebelum challenge dibuat. Kontak yang tidak dipilih tidak menerima challenge dan tidak otomatis menjadi terverifikasi. Nomor yang dipakai untuk verifikasi wajib terdaftar pada WhatsApp; SMS tidak didukung untuk OTP.

## 2. Kanal yang tersedia

### Email — OTP enam digit

Ketika pengguna memilih email, aplikasi membuat satu challenge OTP enam digit. Sebuah pop-up bergaya pesan email sementara muncul di layar dengan alamat tujuan dan kode demo. Tombol **Salin kode** menyalin kode dengan satu klik. Pop-up tertutup otomatis setelah 20 detik, atau dapat ditutup manual. Pengguna kemudian memasukkan kode pada halaman verifikasi yang berfokus pada satu input kode dan aksi **Verifikasi**, **Kirim ulang kode**, serta **Batalkan proses**.

Jika pop-up tertutup sebelum kode disalin, pengguna dapat memakai aksi kirim ulang setelah cooldown. Challenge baru menggantikan kode sebelumnya dan pop-up pesan baru ditampilkan.

### WhatsApp — FlowKirim Verify Tap-to-Verify

Ketika pengguna memilih WhatsApp, aplikasi menampilkan pop-up pesan bergaya FlowKirim Verify. Pengguna menyelesaikan simulasi dengan tombol **Tap-to-Verify**. Tidak ada kode yang harus diketik atau disalin. Halaman proses menampilkan status/aksi Tap-to-Verify, **Kirim ulang permintaan WhatsApp**, dan **Batalkan proses**.

Ini hanya simulasi pengalaman FlowKirim Verify. Nomor harus terdaftar di WhatsApp, tetapi aplikasi tidak mengirim pesan atau meminta persetujuan kepada WhatsApp sungguhan.

### OAuth — Google, Facebook, dan Microsoft

Login dan penautan Google, Facebook, serta Microsoft memakai modal simulasi persetujuan OAuth2 melalui PocketBase. Pengguna melihat identitas provider demo dan menyetujui atau membatalkan proses. Tidak ada redirect, callback, SDK, token, endpoint, atau server PocketBase yang dipanggil. OAuth sosial tidak memakai OTP kontak pada flow persetujuan simulasi ini.

## 3. Titik alur

| Area | Perilaku verifikasi |
|---|---|
| Registrasi Muzakki mandiri | Memerlukan minimal satu kontak valid. Jika email dan WhatsApp tersedia, pilih satu kanal sebelum challenge dibuat. Akun baru disimpan setelah proses pilihan berhasil. |
| Pendaftaran lembaga | Verifikasi pemohon dilakukan melalui satu kontak pilihan. Nomor penanggung jawab yang dipakai sebagai kontak akun Admin awal harus terdaftar pada WhatsApp. |
| Login akun Muzakki/Panitia | Jika akun belum memiliki kontak terverifikasi, satu kanal dipilih dan diselesaikan. Jika minimal satu kontak sudah terverifikasi, login berikutnya tidak memaksa verifikasi kontak kedua. |
| Lupa password / ubah password | Satu kanal kontak dipilih pada proses tersebut; aturan password dan pemeriksaan password lama tetap berlaku sesuai flow. |
| Akun & Keamanan | Perubahan profil/username dan verifikasi kontak tetap melalui satu kanal pilihan. Kontak baru yang tidak menjadi tujuan challenge tetap belum terverifikasi dan dapat diverifikasi terpisah. |
| Formulir Publik | Jika email dan WhatsApp diisi, modal pilihan tampil sebelum challenge dibuat. Hanya kanal terpilih yang diverifikasi sebelum identitas dan proses publik dilanjutkan. |
| Input Transaksi Konter | **Tidak menggunakan OTP.** Nomor HP biasa atau nomor WhatsApp dapat dicatat sebagai kontak operasional; petugas mengonfirmasi identitas/perubahan secara langsung, tatap muka, dengan warga. |

## 4. Batas challenge

Aturan challenge OTP autentikasi akun dipertahankan:

- Masa berlaku challenge: **5 menit**.
- Maksimum percobaan kode: **5 kali**.
- Maksimum kirim ulang: **3 kali**.
- Cooldown kirim ulang: **30 detik**.
- Pop-up pesan simulasi: tampil maksimum **20 detik** sebelum tertutup otomatis.
- Satu proses: maksimum **satu challenge kontak aktif**, yaitu email atau WhatsApp.

Batas flow publik mengikuti implementasi Portal Publik yang sudah ada: challenge berlaku 5 menit, maksimal 5 percobaan, maksimal 3 kirim ulang, serta jeda 30 detik.

## 5. Dampak pada status akun

Hanya kanal yang berhasil diselesaikan yang menerima timestamp verifikasi (`emailVerifiedAt` atau `phoneVerifiedAt`). Kontak kedua tetap belum terverifikasi sampai pengguna menjalankan proses verifikasi terpisah. Untuk login normal, satu kontak akun yang sudah terverifikasi sudah cukup; verifikasi kontak kedua tidak menjadi syarat login.

Pemilihan email tidak otomatis menyetujui nomor WhatsApp, dan pemilihan WhatsApp tidak otomatis menyetujui email. Jika kanal terpilih gagal atau dibatalkan, proses yang membutuhkan verifikasi tidak boleh diselesaikan.

## 6. Implementasi kode

- `js/verification-simulation.js` — komponen popup pesan simulasi, salin OTP email, Tap-to-Verify WhatsApp, penutupan otomatis, dan tombol tutup.
- `js/authentication.js` — pemilihan kanal, challenge autentikasi akun, tampilan input OTP, kirim ulang/batal, OAuth sosial simulasi, dan pembaruan status akun.
- `js/public-intake.js` — pemilihan kanal dan challenge pada Formulir Publik.
- `js/platform-admin.js` — pendaftaran lembaga dan kontak WhatsApp Admin awal.
- `css/ui-enhancements.css` — tampilan popup, modal pilihan kanal, dan form verifikasi yang ringkas.
- `index.html` — memuat simulator sebelum modul yang memakainya.
- `service-worker.js` — memasukkan simulator ke cache shell offline versi `sizisnur-shell-20261214-verification-simulation-v1`.

## 7. Batas produksi

Semua state lokal dapat dibaca atau diubah oleh pemilik perangkat. Prototype belum menyediakan verifikasi provider, validasi challenge server-side, rate limit server, anti-enumeration, pencegahan replay, audit immutable, atau pengelolaan sesi terpusat. Sebelum produksi, challenge harus dibuat dan diverifikasi di backend serta terikat pada akun, tujuan, aksi, dan masa berlaku; email/WhatsApp harus dikirim melalui provider yang tervalidasi; dan semua pembatasan harus ditegakkan server-side. Integrasi PocketBase OAuth2 aktual baru boleh dilakukan setelah konfigurasi callback, validasi token, pengaitan identitas, dan kebijakan akun ditetapkan.

Gunakan data sintetis saja. Jangan memasukkan kontak, identitas, alamat, atau transaksi warga sungguhan ke prototype.
