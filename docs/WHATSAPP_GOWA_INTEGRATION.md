# Arsitektur Integrasi WhatsApp — GOWA API Gateway

Tanggal pembaruan: 16 Desember 2026

## 1. Keputusan arsitektur

Seluruh pengiriman WhatsApp SiZisNur menggunakan **GOWA sebagai WhatsApp API Gateway**, dengan backend SiZisNur sebagai satu-satunya klien GOWA. Alur produksi yang dituju:

`PWA Vanilla JS → API backend SiZisNur → GOWA REST API → WhatsApp pengguna`

PWA hanya berbicara ke API milik SiZisNur. Basic Auth/API credential, device ID, alamat internal GOWA, dan rahasia deployment hanya berada pada konfigurasi server. Jangan menanamkan rahasia tersebut pada file JavaScript, HTML, Service Worker, `localStorage`, atau konfigurasi publik.

GOWA menyediakan lapisan transport WhatsApp; bukan pemilik state machine autentikasi, identitas Muzakki, tenant, notifikasi, maupun transaksi. Semua aturan bisnis tetap berada pada domain/backend SiZisNur.

Referensi resmi GOWA:

- Situs: https://gowaoss.dev/
- Quick Start: https://gowaoss.dev/docs/quickstart
- Authentication: https://gowaoss.dev/docs/authentication

Dokumentasi Quick Start mencontohkan pengiriman pesan melalui `POST /send/message`, header `X-Device-Id`, dan payload nomor tujuan serta isi pesan. Dokumentasi Authentication menjelaskan autentikasi API GOWA. Detail deployment/versi GOWA yang dipakai harus diverifikasi lagi saat backend dibuat; jangan menganggap contoh tersebut sebagai pengganti pengujian terhadap instance GOWA yang akan dipasang.

## 2. Cakupan pesan

Gateway yang sama menjadi jalur untuk:

- Magic Link verifikasi nomor WhatsApp pada registrasi, login step-up, pemulihan akun, perubahan kontak, dan verifikasi identitas Portal Publik.
- Notifikasi transaksi dan perubahan status pembayaran.
- Pengiriman/pemberitahuan kartu Muzakki, pengingat, serta notifikasi operasional yang sudah memperoleh persetujuan dan mempunyai tujuan sah.

Semua kategori di atas harus melewati backend SiZisNur. Jangan membuat jalur GOWA terpisah langsung dari masing-masing halaman frontend. Pada prototype, antrean notifikasi manual di menu **Notifikasi** memakai adapter yang sama ketika Admin memilih saluran WhatsApp dan menyatakan persetujuan penerima. Jika base URL backend tersedia, record tersebut dikirim ke `POST /api/notifications/whatsapp`; tanpa backend, status tetap simulasi lokal. Pemberitahuan otomatis kartu Muzakki dan antrean yang dibuat oleh alur transaksi masih berupa simulasi karena belum memiliki dasar persetujuan/notifikasi server yang lengkap.

## 3. Magic Link — dua tahap

### Tahap A: meminta tautan

PWA mengirim:

`POST /api/auth/whatsapp/magic-link`

```json
{
  "challenge_id": "challenge-id",
  "destination": "628xxxxxxxxxx",
  "purpose": "account-verification",
  "tenant_id": "tenant-id-or-null"
}
```

Backend harus memverifikasi sesi/purpose, normalisasi nomor, kepemilikan challenge, scope tenant, consent yang relevan, serta kebijakan rate limit. Backend membuat token kriptografis acak berentropi tinggi dan sekali pakai; simpan hash token, bukan token mentah. Ikat token ke `challenge_id`, `purpose`, `destination`, tenant, waktu kedaluwarsa, dan status pemakaian. TTL challenge prototype saat ini 5 menit; kebijakan produksi harus dikonfigurasi konsisten di server.

Setelah token dan record challenge tersimpan secara aman, backend membentuk URL HTTPS dan mengirim pesan WhatsApp melalui GOWA. Pengiriman pesan dan pembuatan challenge perlu mempunyai idempotency boundary agar retry jaringan tidak membuat token/challenge ganda yang tidak terkendali.

Kedua status HTTP wajib memuat `retry_after` sebagai jumlah detik non-negatif:

**HTTP 200 — permintaan diterima**

```json
{
  "message": "Permintaan Magic Link diterima",
  "retry_after": 60
}
```

**HTTP 429 — dibatasi/cooldown**

```json
{
  "message": "Terlalu banyak permintaan",
  "retry_after": 59
}
```

`retry_after` adalah kontrak API aplikasi SiZisNur, bukan properti respons GOWA. Nilai pada HTTP 200 juga merupakan cooldown sebelum pengguna boleh meminta kiriman berikutnya; 429 menyampaikan sisa waktu rate limit. Frontend Vanilla JS membaca properti yang sama pada kedua status, menonaktifkan tombol **Kirim Link WA**, dan memperbarui countdown mundur setiap detik. Server tetap menjadi penentu akhir rate limit—UI cooldown hanya pencegah klik ganda dan petunjuk pengguna.

### Tahap B: membuka tautan dan konfirmasi eksplisit

Magic Link mengarah ke halaman konfirmasi SiZisNur dengan token pembawa pada fragmen URL (`#wa_magic_token=...`), sehingga fragmen tidak dikirim sebagai bagian request HTTP GET. JavaScript membaca token dari fragmen lalu membersihkan address bar dengan History API. Request `GET` hanya memuat dokumen/halaman dan menampilkan konteks konfirmasi. GET, crawler, browser prefetch, pemeriksa keamanan, maupun WhatsApp link preview **tidak boleh** memvalidasi untuk konsumsi, menandai challenge verified, atau menghabiskan token.

Hanya setelah pengguna benar-benar menekan tombol **Konfirmasi**, JavaScript menjalankan:

`POST /api/auth/whatsapp/magic-link/confirm`

```json
{
  "token": "raw-one-time-token-from-link"
}
```

Backend memvalidasi hash token, TTL, challenge, purpose, tujuan, tenant, dan status penggunaan. Konsumsi token serta transisi status challenge dilakukan atomik dalam satu transaksi. Token yang sudah digunakan/kedaluwarsa ditolak; replay tidak boleh menghasilkan transisi kedua. Respons harus menyertakan `verified: true` secara eksplisit dan metadata challenge minimum yang diperlukan untuk melanjutkan alur bisnis asal dengan aman. HTTP 200 tanpa penanda tersebut tidak dianggap berhasil oleh frontend.

Jangan mengonfirmasi melalui GET, image beacon, redirect otomatis, page-load handler, atau `navigator.sendBeacon`. Jangan memasukkan token mentah ke log, analytics, referrer pihak ketiga, atau cache. Halaman konfirmasi harus membatasi resource pihak ketiga dan mengatur kebijakan referrer yang sesuai. Service Worker prototype juga melewatkan URL query `wa_magic_token` (untuk kompatibilitas tautan lama) dari cache; tautan baru memakai fragmen URL yang tidak ikut dikirim pada request HTTP.

Untuk prototype, modal pesan simulasi mempunyai dua tindakan yang terpisah: **Buka tautan verifikasi** hanya mengganti modal ke halaman konfirmasi; **Konfirmasi** menjalankan adapter `confirmMagicLink`. Keberhasilan konfirmasi baru memanggil state transition verifikasi lama.

## 4. Dampak pada alur bisnis yang sudah ada

Verifikasi WhatsApp dipakai oleh dua state machine yang sudah ada:

1. `js/authentication.js` — registrasi Muzakki, pengajuan lembaga, login/step-up, OAuth simulasi, pemulihan password, perubahan kontak, dan pengaturan akun.
2. `js/public-intake.js` — verifikasi identitas pada Portal Publik sebelum pencocokan person, pemeriksaan kartu/tenant, pembuatan person/kartu, dan transaksi publik.

Perubahan provider tidak boleh melewati atau mengganti pemeriksaan lanjutan tersebut. Email tetap memakai OTP simulasi. Kebijakan hanya satu kanal kontak yang dipilih, TTL challenge, batas percobaan, batas resend, pencocokan identitas tenant-scoped, kepemilikan kartu, dan alur transaksi tetap menjadi invariant business logic. Pada prototype, status yang tersimpan pada browser bukan bukti kepemilikan nomor pada perangkat lain.

Tautan yang dibuka pada perangkat berbeda memerlukan mekanisme backend untuk mengikat token dengan challenge/purpose dan melanjutkan flow asal setelah POST berhasil. Jangan mengandalkan `localStorage` perangkat asal sebagai sumber kebenaran lintas-perangkat.

## 5. Notifikasi WhatsApp

Adapter frontend menyediakan kontrak internal:

`POST /api/notifications/whatsapp`

```json
{
  "notification_id": "notification-id",
  "tenant_id": "tenant-id",
  "destination": "628xxxxxxxxxx",
  "message": "Pesan yang sudah dirender/diizinkan backend",
  "consent": true
}
```

Backend wajib menentukan tenant dari sesi tepercaya (bukan mempercayai tenant ID kiriman browser saja), mengotorisasi aktor, memeriksa consent/purpose, memvalidasi tujuan, mengendalikan template, deduplikasi `notification_id`, mencatat status antrean/delivery yang tersedia, serta meneruskan pengiriman ke GOWA. API tidak boleh memberi browser kemampuan mengirim isi bebas sebagai pihak lain atau lintas tenant. Untuk pesan bisnis yang sensitif, lebih baik browser meminta jenis notifikasi dan referensi record, lalu backend membentuk konten dari data otoritatif.

Status “diterima backend”, “diterima GOWA”, dan “terkirim/terkirim ke perangkat” harus dibedakan. Jangan melabeli pesan terkirim hanya karena permintaan lokal atau enqueue berhasil. Retry pengiriman harus idempotent dan tidak menggandakan notifikasi.

## 6. Konfigurasi adapter dan file prototype

- `js/whatsapp-magic-link.js` — adapter PWA; endpoint aplikasi Magic Link/notifikasi, parsing `retry_after`, countdown, deep-link token, dan simulasi lokal. Base URL backend dibaca dari `window.__SIZISNUR_API_CONFIG__.baseUrl` atau `window.SIZISNUR_API_BASE`.
- `js/authentication.js` — mengintegrasikan permintaan link dan hasil POST ke state machine akun yang sudah ada.
- `js/public-intake.js` — menggunakan adapter yang sama untuk Portal Publik; aturan pencocokan person/kartu/transaksi tetap berada di modul ini.
- `js/verification-simulation.js` — modal pesan simulasi dua tahap dan layar Konfirmasi.
- `service-worker.js` — cache shell versi baru dan pengecualian cache untuk parameter `wa_magic_token`.
- `index.html` — memuat adapter sebelum modul autentikasi.

Urutan deployment backend yang disarankan: pasang/konfigurasi GOWA dan pairing device; simpan credential/device secret pada secret manager server; implementasikan API internal serta persistence challenge; uji idempotensi dan retry; integrasikan pengiriman notifikasi; lalu aktifkan base URL backend pada PWA. Jangan mengaktifkan mode produksi hanya dengan mengisi URL GOWA di browser.

## 7. Batas implementasi saat ini

ZIP prototype yang disertakan adalah frontend statis/local-first. Tidak ada service/backend, database server, GOWA instance, perangkat WhatsApp yang dipasangkan, atau kredensial provider. Karena itu:

- Pengiriman Magic Link WhatsApp masih ditampilkan sebagai modal simulasi pada browser.
- Adapter memiliki fallback lokal untuk retry/cooldown dan token sekali pakai khusus demonstrasi.
- Kontrak endpoint SiZisNur telah disiapkan di adapter dan dokumentasi, tetapi belum ada implementasi server-side untuk endpoint tersebut.
- Antrean manual menu Notifikasi memanggil adapter `POST /api/notifications/whatsapp` hanya setelah persetujuan eksplisit; status `diterima-backend` tidak dianggap sebagai bukti delivery. Antrean otomatis kartu/transaksi masih simulasi dan tidak mengirim tanpa consent yang tercatat.
- Status verifikasi lokal tidak membuktikan kepemilikan nomor WhatsApp dan tidak cocok untuk produksi.

## 8. Regression gate

Sebelum rilis, jalankan `npm run verify`. Tes terkait mencakup adapter WhatsApp (HTTP 200/429 + `retry_after`, countdown, POST konfirmasi, token sekali pakai, consent notifikasi), modal dua tahap, autentikasi, Portal Publik, shell Service Worker, dan aturan bisnis transaksi/identitas. Uji integrasi backend/GOWA, multi-device, keamanan token, delivery WhatsApp, rate limit server-side, dan beban produksi masih harus dilakukan terpisah.
