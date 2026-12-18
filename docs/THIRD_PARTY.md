# Dependensi dan layanan pihak ketiga

## GOWA — WhatsApp API Gateway

- Situs/proyek: https://gowaoss.dev/
- Fungsi: gateway WhatsApp yang di-host sendiri dan dipanggil dari backend SiZisNur.
- Penggunaan: verifikasi kontak Magic Link serta notifikasi transaksional otomatis (struk zakat, kartu Muzakki, dan pengingat fitrah) melalui backend SiZisNur. Admin hanya memantau antrean; pengiriman produksi dipicu event sistem dan wajib memeriksa persetujuan penerima.
- Jalur integrasi: PWA → API backend SiZisNur → GOWA REST API → WhatsApp.
- Kredensial API GOWA dan device ID hanya berada di konfigurasi server. Jangan pernah menyimpan Basic Auth, token GOWA, atau secret pada JavaScript, `localStorage`, HTML, atau bundle PWA.
- Referensi resmi: [Quick Start](https://gowaoss.dev/docs/quickstart) dan [Authentication](https://gowaoss.dev/docs/authentication).

GOWA tidak menggantikan logika verifikasi SiZisNur. Keputusan arsitektur, endpoint internal, kontrak `retry_after`, alur GET/POST Magic Link, dan notifikasi dirinci pada [`WHATSAPP_GOWA_INTEGRATION.md`](WHATSAPP_GOWA_INTEGRATION.md). Backend SiZisNur tetap membuat/menyimpan hash Magic Link, mengatur TTL, retry, cooldown, rate limit, tenant scope, idempotensi, dan one-time use. Preview URL melalui GET harus read-only; konfirmasi token selalu dilakukan melalui POST eksplisit dari tombol pengguna.

## QR code

QR encoder: Kazuhiko Arase, QRCode for JavaScript (MIT), vendored by qrcode-terminal. Implementasi dibundel lokal untuk penggunaan offline; tidak ada CDN atau framework. Lihat atribusi asli pada `js/qrcode.js`.

QR decoder (fallback): Cosmo Wolfe, jsQR v1.4.0 (Apache-2.0 / MIT compatible), vendored lokal pada `js/jsqr.js` untuk fallback offline ketika Web API `BarcodeDetector` tidak tersedia.

Pembacaan QR kamera dan gambar upload mengutamakan Web API `BarcodeDetector` browser dengan fallback lokal `js/jsqr.js` melalui `js/qr-image.js`, tanpa CDN, upload jaringan, atau penyimpanan gambar.

## Status integrasi

Project yang disertakan tetap frontend prototype tanpa backend. Tidak ada pesan WhatsApp eksternal yang dikirim hanya dengan membuka project ini. Event sistem membuat antrean lokal; deployment produksi harus menyediakan worker, endpoint SiZisNur, callback delivery, persistence, dan konfigurasi GOWA server-side. Persetujuan WhatsApp transaksional diberikan oleh pengguna melalui pendaftaran/layanan mandiri, bukan oleh Admin.
