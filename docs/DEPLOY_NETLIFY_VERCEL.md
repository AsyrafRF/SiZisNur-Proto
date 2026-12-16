# Panduan deploy prototype SiZisNur

Panduan ini khusus untuk aplikasi web front-end statis yang dijalankan dari folder project. Deployment publik tidak mengubah prototype menjadi sistem transaksi produksi; distribusi HTML satu file/standalone telah dihapus.

## Netlify

1. Ekstrak arsip project.
2. Buka https://app.netlify.com/drop.
3. Unggah folder project yang berisi `index.html`, `css`, `js`, `assets`, `manifest.webmanifest`, dan `service-worker.js`.
4. Pastikan root publish adalah folder yang memuat `index.html`.
5. File `netlify.toml` sudah menyiapkan fallback SPA untuk URL dalam. Buka URL HTTPS hasil deploy, lalu uji membuka dan memuat ulang beberapa URL seperti `/app/ringkasan`, `/app/penerimaan-verifikasi`, dan `/publik` secara langsung.

## Vercel

1. Unggah folder project ke repository Git atau gunakan alur deploy statis Vercel.
2. Build command tidak diperlukan.
3. Tetapkan output/publish directory ke root project. `vercel.json` menyediakan rewrite URL aplikasi yang tidak berupa file ke `/index.html`.
4. Deploy melalui HTTPS dan uji direct-open serta refresh pada URL `/app/...`, `/masuk`, `/publik`, dan `/error/404`.


## Konfigurasi backend WhatsApp GOWA

PWA tidak terhubung langsung ke GOWA. Jika backend SiZisNur sudah tersedia, konfigurasi hanya base URL API aplikasi sebelum `js/whatsapp-magic-link.js` dimuat (misalnya melalui file konfigurasi runtime yang dikelola deployment):

```html
<script>
  window.__SIZISNUR_API_CONFIG__ = {
    baseUrl: 'https://api.example.org'
  }
</script>
<script src="js/whatsapp-magic-link.js"></script>
```

Ganti URL contoh dengan origin backend HTTPS milik deployment. Pastikan backend menyediakan `POST /api/auth/whatsapp/magic-link`, `POST /api/auth/whatsapp/magic-link/confirm`, dan `POST /api/notifications/whatsapp`; kedua status request Magic Link (200 dan 429) harus menyertakan `retry_after` dalam detik, sedangkan respons konfirmasi hanya sukses bila memuat `verified: true`. Jika backend berbeda origin, konfigurasi CORS dan cookie/session `credentials: include` harus dibatasi pada origin PWA yang sah.

Jangan mengatur base URL langsung ke GOWA. Basic Auth/API key, device ID/secret, pairing, token Magic Link, TTL, rate limit, one-time consumption, tenant authorization, dan idempotensi berada di backend SiZisNur. Backend itulah yang memanggil GOWA API. Tanpa backend dan instance GOWA terpasang, adapter akan memakai simulasi lokal; pengisian base URL GOWA ke browser tidak akan mengaktifkan pengiriman.

Rincian kontrak endpoint dan alur GET-read-only → POST Konfirmasi dijelaskan pada [`WHATSAPP_GOWA_INTEGRATION.md`](WHATSAPP_GOWA_INTEGRATION.md).

## Menjalankan di komputer lokal

```bash
python -m http.server 8000
```

Buka `http://localhost:8000/`. Untuk akses kamera dan pengujian PWA di perangkat lain, gunakan HTTPS atau localhost sesuai dukungan browser.


## Rute SPA dan hosting

Aplikasi memakai History API tanpa mengganti renderer SPA. Untuk direct-link, refresh, dan pembukaan dari bookmark, server hosting harus mengembalikan `index.html` untuk rute aplikasi yang tidak memiliki berkas fisik. Konfigurasi Netlify (`netlify.toml`) dan Vercel (`vercel.json`) sudah disertakan. Pada hosting lain, buat fallback/rewrite yang setara dan pastikan aset statis seperti `/js/router.js`, `/css/...`, serta `/assets/...` tetap disajikan dari file aslinya.

Rute lengkap dan perilaku Back/Forward didokumentasikan pada `CLIENT_SIDE_ROUTING.md`. Project diasumsikan dipublikasikan pada root domain/origin, sesuai pengaturan `<base href="/">` pada shell HTML.

## Konfigurasi sinkronisasi API

Secara default tidak ada server yang dikonfigurasi. Jika backend uji sudah tersedia, sebelum memuat `js/revision-v5.js` tetapkan `window.SIZISNUR_API_BASE` ke base URL API yang benar dan terproteksi HTTPS. Endpoint `/sync` harus dibangun secara khusus untuk menerima envelope event versi skema 5, memvalidasi identitas pengguna dan lembaga di server, menerapkan idempotensi, menangani konflik, serta mengembalikan JSON `acknowledgedEventIds` berisi ID event yang benar-benar sudah diterima dan diproses. Jangan mengaktifkan URL contoh atau endpoint yang belum memenuhi kontrak tersebut.

Klien hanya menghapus event dari antrean ketika ID-nya tercantum pada `acknowledgedEventIds`. Event tanpa acknowledgement akan tetap disimpan dan dicoba kembali.

Variabel ini hanya mengaktifkan percobaan pengiriman antrean. Ia bukan konfigurasi backend otomatis dan tidak boleh dianggap sebagai layanan sinkronisasi cloud yang telah tersedia.

## Pemeriksaan sebelum demo

- Gunakan hanya data fiktif. Jangan masukkan NIK, nomor HP nyata, alamat rumah, rekening, data keluarga, atau transaksi sesungguhnya.
- Form login prototype memakai email/password dan PBKDF2 browser-side. OTP untuk registrasi, pengajuan lembaga, login kontak yang belum diverifikasi, pengaturan akun, perubahan password, dan pemulihan password sudah disimulasikan; kode ditampilkan di browser dan tidak dikirim ke provider. Ini belum menyediakan OTP nyata, MFA, autentikasi server-side, atau otorisasi API; akses demo langsung tetap terpisah untuk UAT.
- Data tersimpan di `localStorage` per browser dan origin. Perangkat atau domain lain tidak otomatis berbagi data.
- Hash audit SHA-256 hanya membantu mendeteksi perubahan lokal. Pengguna yang menguasai browser dapat memodifikasi data dan hash.
- Kamera memerlukan izin browser. Input token manual tetap tersedia sebagai fallback.
- PDF dibuat lewat dialog cetak browser. Dukungan printer thermal perlu diuji pada perangkat dan driver yang akan digunakan.
- Email dan WhatsApp belum terkirim sungguhan. Laporan operasional hanya tersedia sebagai ekspor berkas lokal.
- Service worker meng-cache application shell. Sinkronisasi antrean tetap memerlukan API backend dan aturan konflik produksi.

## Batas hukum dan tata kelola

Sebelum penggunaan nyata, minta telaah pengurus, penasihat hukum, dan pihak yang berwenang atas pengelolaan zakat serta syariah. Periksa dasar pengelolaan zakat, tata kelola lembaga, dasar pemrosesan data pribadi, retensi, hak subjek data, keamanan, dan perjanjian antar pihak. Lihat `LEGAL_READINESS.md`.
