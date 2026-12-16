# Alur Verifikasi Akun SiZisNur — GOWA Magic Link

Tanggal pembaruan: 16 Desember 2026

## 1. Ruang lingkup dan prinsip

Dokumen ini menjelaskan alur verifikasi email dan WhatsApp pada prototype SiZisNur. Email tetap menggunakan OTP enam digit simulasi. WhatsApp menggunakan pola **GOWA WhatsApp API Gateway + Magic Link**. Saat ini aplikasi belum memiliki backend produksi; akibatnya pengiriman WhatsApp aktual belum berlangsung dan pengalaman WhatsApp dijalankan melalui modal pesan simulasi.

GOWA adalah gateway WhatsApp yang akan dipanggil oleh backend SiZisNur. PWA tidak boleh memanggil GOWA secara langsung dan tidak boleh menyimpan kredensial Basic Auth, token API, atau rahasia device di JavaScript/browser. Kontrak `retry_after` dan endpoint Magic Link adalah kontrak backend aplikasi SiZisNur, bukan fitur bawaan endpoint pengiriman pesan GOWA.

Setiap proses verifikasi kontak hanya memakai **satu kanal**. Jika email dan nomor WhatsApp tersedia sekaligus, pengguna memilih salah satu sebelum challenge dibuat. Kanal yang tidak dipilih tidak menerima permintaan verifikasi dan tidak otomatis menjadi terverifikasi. Nomor untuk proses WhatsApp harus terdaftar di WhatsApp; SMS bukan kanal OTP.

## 2. Alur email

Ketika pengguna memilih email, aplikasi membuat satu challenge OTP enam digit dan menampilkannya pada pop-up pesan sementara. Kode dapat disalin satu kali klik dan pop-up tertutup otomatis setelah 20 detik. Email masih simulasi browser dan belum terhubung ke provider produksi.

## 3. Alur WhatsApp — Magic Link dua tahap

1. Pengguna menekan tombol **Kirim Link WA**. Frontend Vanilla JS mengirim permintaan ke backend SiZisNur melalui `POST /api/auth/whatsapp/magic-link`.
2. Backend membuat token acak sekali pakai, menyimpan hash token bersama challenge/purpose/destination/tenant/expiry, lalu mengirim pesan menggunakan GOWA. Token mentah hanya dimasukkan ke URL Magic Link yang dikirim kepada penerima.
3. Respons `HTTP 200` maupun `HTTP 429` wajib berisi `retry_after` dalam detik. Frontend membaca properti yang sama pada kedua status, menonaktifkan tombol, dan menghitung mundur sampai tombol **Kirim Link WA** dapat digunakan lagi. Permintaan ganda ditolak selama cooldown aktif.
4. Untuk respons 200, pengguna menerima Magic Link melalui WhatsApp. Pada prototype tanpa backend, aplikasi menampilkan modal pesan WhatsApp simulasi dengan tautan demonstrasi. Tombol **Buka tautan verifikasi** membuka layar konfirmasi.
5. Membuka URL Magic Link (token pada fragmen `#wa_magic_token=...`) hanya memuat halaman konfirmasi; token dibaca oleh JavaScript dan dihapus dari address bar. Fragmen tidak ikut dikirim dalam request GET. GET tidak memvalidasi, tidak mengonsumsi, dan tidak menandai token sebagai terpakai. Hal ini penting karena WhatsApp dapat mengambil preview halaman secara otomatis.
6. Hanya setelah pengguna menekan tombol **Konfirmasi**, JavaScript mengirim `POST /api/auth/whatsapp/magic-link/confirm` dengan token. Backend memvalidasi token, masa berlaku, tujuan, challenge, dan status pemakaian secara atomik. Token menjadi terpakai hanya setelah POST berhasil.
7. Jika konfirmasi berhasil, aplikasi melanjutkan state machine yang telah ada—registrasi akun, login, pemulihan, perubahan kontak, atau verifikasi identitas Portal Publik—tanpa mengubah validasi bisnis setelah verifikasi.

### Kontrak API backend SiZisNur

**Meminta Magic Link**

`POST /api/auth/whatsapp/magic-link`

```json
{
  "challenge_id": "OTP-or-PWA-id",
  "destination": "628xxxxxxxxxx",
  "purpose": "account-verification",
  "tenant_id": "tenant-id-or-null"
}
```

Kedua respons berikut harus memiliki `retry_after` berupa integer detik:

```json
{
  "message": "Permintaan diterima",
  "retry_after": 60
}
```

```json
{
  "message": "Terlalu banyak permintaan",
  "retry_after": 59
}
```

Status yang diharapkan adalah 200 untuk permintaan diterima dan 429 untuk cooldown/rate limit. Frontend tetap menonaktifkan tombol pada keduanya.

**Mengonfirmasi Magic Link**

`POST /api/auth/whatsapp/magic-link/confirm`

```json
{
  "token": "raw-one-time-token-from-link"
}
```

Backend wajib mengembalikan `verified: true` secara eksplisit (selain metadata challenge yang dibutuhkan aplikasi) agar frontend melanjutkan state machine. Contoh respons berhasil:

```json
{
  "verified": true,
  "challenge_id": "OTP-or-PWA-id",
  "purpose": "account-verification"
}
```

Respons HTTP 200 tanpa `verified: true` tidak dianggap sebagai verifikasi berhasil. Endpoint ini harus idempotent secara aman atau menolak replay dengan status yang jelas; token tidak boleh dikonsumsi pada GET. Validasi token dan perubahan status challenge harus dilakukan dalam satu transaksi atomik.

### Batas challenge

TTL challenge verifikasi tetap 5 menit, maksimal 5 percobaan dan maksimal 3 kali kirim ulang. Cooldown pengiriman ditentukan backend melalui `retry_after`; contoh simulasi lokal menggunakan 60 detik. Nilai cooldown 30 detik yang digunakan pada OTP email tidak menjadi sumber cooldown WhatsApp. Batas TTL, percobaan, resend, dan status tetap menjadi bagian dari aturan bisnis SiZisNur.

## 4. Kontrak GOWA di sisi backend

Backend SiZisNur menjadi satu-satunya komponen yang berkomunikasi dengan GOWA. Integrasi server-side menggunakan autentikasi API GOWA dan device yang sudah dipasangkan. Contoh endpoint pengiriman pesan GOWA pada dokumentasi Quick Start adalah `POST /send/message`, dengan header `X-Device-Id` dan payload berisi nomor tujuan serta isi pesan. Kredensial GOWA mengikuti konfigurasi server dan tidak boleh diekspos ke PWA.

- Situs resmi: https://gowaoss.dev/
- Quick Start: https://gowaoss.dev/docs/quickstart
- Authentication: https://gowaoss.dev/docs/authentication

GOWA menangani transport WhatsApp. Pembuatan token, hash token, masa berlaku, retry/cooldown, tujuan bisnis, pencegahan replay, dan proses verifikasi merupakan tanggung jawab backend SiZisNur.

## 5. Integrasi notifikasi WhatsApp

Semua pengiriman WhatsApp produksi—Magic Link autentikasi, notifikasi transaksi, kartu Muzakki, pengingat, dan notifikasi operasional lain—harus menggunakan backend SiZisNur yang meneruskan pesan ke GOWA. Modul PWA tidak boleh mengakses endpoint GOWA secara langsung.

Kontrak backend notifikasi umum yang disiapkan adapter adalah `POST /api/notifications/whatsapp`. Backend wajib memeriksa autentikasi/otorisasi, tenant dari sesi server, persetujuan komunikasi, tujuan yang sah, idempotency key/notification ID, dan template pesan. Antrean manual pada menu Notifikasi memanggil adapter ini ketika Admin memilih WhatsApp dan memberi persetujuan eksplisit. Tanpa backend terkonfigurasi, record berstatus simulasi lokal. Status `diterima-backend` hanya berarti permintaan masuk antrean backend, bukan bukti pesan terkirim/diterima perangkat. Pengiriman otomatis pada notifikasi kartu/transaksi lama masih simulasi dan tetap memerlukan desain consent serta delivery-state server.

## 6. File dan tanggung jawab

- `js/whatsapp-magic-link.js` — adapter PWA untuk request/confirm Magic Link, parsing `retry_after`, countdown tombol, deep-link token, dan kontrak notifikasi WhatsApp melalui backend. Mode tanpa konfigurasi backend hanya simulasi lokal.
- `js/authentication.js` — state machine autentikasi akun dan penyelesaian challenge setelah konfirmasi POST.
- `js/public-intake.js` — verifikasi identitas Portal Publik menggunakan challenge Magic Link yang sama, tanpa mengubah pencocokan identitas, tenant, kartu, atau transaksi.
- `js/verification-simulation.js` — modal pesan WhatsApp demonstrasi, tombol buka tautan, dan tombol Konfirmasi.
- `service-worker.js` — file adapter masuk shell cache versi baru; request dengan parameter `wa_magic_token` dilewatkan ke jaringan dan tidak dimasukkan ke cache shell.

## 7. Batas keamanan prototype

Tanpa backend SiZisNur dan konfigurasi GOWA, tidak ada pesan WhatsApp sungguhan yang dikirim. Challenge simulasi dan status bisnis lokal tidak membuktikan kepemilikan nomor. Jangan gunakan data pribadi warga atau kredensial nyata pada demo.

Sebelum produksi, backend harus menyimpan hash token, menerapkan TTL dan one-time use, mengikat token ke challenge/purpose/tujuan/tenant, melakukan throttling per nomor/IP/perangkat, menerapkan anti-enumeration, melindungi endpoint dari CSRF/penyalahgunaan, memvalidasi signature/session, mencatat audit server, dan memastikan token tidak tampil di log/cache/analytics. PWA hanya boleh memulai POST konfirmasi dari interaksi pengguna yang eksplisit. GET, crawler, dan preview fetch harus read-only.
