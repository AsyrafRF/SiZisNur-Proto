QR encoder: Kazuhiko Arase, QRCode for JavaScript (MIT), vendored by qrcode-terminal. The implementation is bundled locally for offline use; no CDN or framework. See original attribution in js/qrcode.js.

QR decoder (fallback): Cosmo Wolfe, jsQR v1.4.0 (Apache-2.0 / MIT compatible), vendored locally at `js/jsqr.js` for offline use when browser Web API `BarcodeDetector` is unavailable. 

Pembacaan QR dari kamera dan gambar upload mengutamakan Web API `BarcodeDetector` bawaan browser dengan fallback lokal `js/jsqr.js` melalui helper internal `js/qr-image.js` tanpa CDN, upload jaringan, atau penyimpanan gambar.
