# Pusat Notifikasi Otomatis SiZisNur

Tanggal pembaruan: 20 Desember 2026

## 1. Sasaran dan batas

Menu **Notifikasi** pada Admin Lembaga adalah pusat monitoring event sistem, bukan alat broadcast. Tidak ada composer, penerima bebas, isi pesan bebas, atau tombol kirim manual. Admin dapat melihat antrean, memfilter status, membuka preview aman, dan membatalkan job yang belum mulai diproses.

Implementasi pada repo ini berjalan di browser dengan schema V5 dan storage lokal. Modul `js/features/notification-center.js` mengelola representasi antrean; pengiriman produksi memerlukan backend, database server, worker, provider Email/GOWA, serta callback status. Status lokal bukan bukti delivery.

## 2. Event yang membentuk job

| Event | Kanal antrean | Pemicu dan guardrail |
|---|---|---|
| Struk transaksi zakat + terima kasih | Email dan WhatsApp | Transaksi zakat berubah menjadi `paid` setelah pembayaran fisik dan akad dikonfirmasi Amil. Transaksi non-zakat tidak membuat job struk zakat. WhatsApp memerlukan consent transaksional. |
| Kartu Muzakki | Email dan WhatsApp | Kartu terbit saat registrasi/membership atau saat pemilik meminta ulang. WhatsApp memerlukan consent transaksional. |
| Kartu Mustahik | Email dan WhatsApp setelah handshake; atau Email saja melalui fallback | Perubahan status survei menjadi `terverifikasi` tidak otomatis menerbitkan kartu. Admin harus memulai Consent-Based Delivery/Two-Factor Handshake; hanya sesudah penerima membalas `YA` dan kode Admin tervalidasi, kartu diterbitkan dan kedua job dibuat. Jalur **Terbitkan Email/lokal** secara eksplisit hanya membuat job Email. |
| Pengingat zakat fitrah tahunan | Email dan WhatsApp | Admin memicu kampanye sekali pada periode Ramadhan aktif, atau pemeriksaan otomatis pada 15 Ramadhan. WhatsApp tetap memerlukan consent. |
| Email OTP / WhatsApp Reverse OTP | Di luar antrean notifikasi umum | Challenge autentikasi mempunyai TTL, percobaan, penerbitan ulang, dan state machine sendiri. Monitor Admin hanya menampilkan metadata dengan rahasia disamarkan. |

Kanal Pesan Demo (`/pesan-demo`) membaca job dan challenge yang sama untuk menyimulasikan percakapan pengguna. Reverse OTP akun menggunakan pesan masuk pengguna dan tidak membuat job WhatsApp OTP outbound. Detail interaksinya ada di `docs/KANAL_PESAN_SIMULASI.md`.

## 3. Consent dan kontrol kanal

### WhatsApp transaksi

Persetujuan umum penggunaan data tidak otomatis menjadi persetujuan pesan transaksional WhatsApp. Job WhatsApp tanpa consent berada pada `menunggu-persetujuan`, tidak memperoleh jadwal, dan tidak ditampilkan seolah-olah sudah diterima. Consent dapat dicabut; `reconcileConsentQueues` akan menahan job yang belum diproses.

### Kartu Mustahik

Kartu Mustahik memerlukan consent spesifik per kategori melalui handshake:

- Admin memulai sesi hanya setelah survei `terverifikasi`; sesi tidak langsung mengirim outbound.
- Pengguna memulai chat dengan `START`/`MULAI`, lalu memberikan persetujuan khusus dengan `YA` atau menolak dengan `TIDAK`.
- Setelah `YA`, kode enam digit dibuat dan hanya ditampilkan ke Admin. Pengguna membuka tautan satu kali dan menginput kode Admin dari jalur komunikasi terpisah.
- Kode berlaku 10 menit, maksimal lima percobaan; sesi awal 24 jam. `STOP` sebelum penerbitan membatalkan proses; setelah penerbitan, `STOP` mencabut consent dan membatalkan job WhatsApp yang belum diproses. Job Email independen tidak dibatalkan.
- Setelah pemeriksaan dua faktor berhasil, kartu diterbitkan dan Email/WhatsApp dibuat sebagai job. Job WhatsApp mengikuti antrean normal dan jadwal tetap.

Fallback Email/lokal hanya membuat job Email, tidak menciptakan job WhatsApp yang menunggu consent.

## 4. Aturan kanal dan antrean

### Email

Job Email mengikuti urutan normal tanpa throttle khusus prototype. Status `terkirim` hanya boleh diberikan setelah provider memberikan konfirmasi delivery.

### WhatsApp

Kategori operasional yang didukung adalah struk transaksi zakat, kartu Muzakki, Kartu Mustahik setelah handshake, dan pengingat fitrah tahunan. OTP Reverse OTP tidak masuk antrean ini.

Guardrail frontend prototype: maksimal 50 job WhatsApp per hari per lembaga dan jeda minimum tetap 30 menit untuk penerima yang sama. Ketika batas harian tercapai, jadwal bergeser ke pukul 08.00 WIB pada hari Jakarta berikutnya. Jadwal dihitung deterministik di `Asia/Jakarta`. Tidak diterapkan jeda acak atau rotasi template untuk menyamarkan otomasi/menghindari penegakan provider. Pesan harus sesuai tujuan, transparan, dan mengikuti kebijakan provider; consent dan opt-out harus dapat dibuktikan.

Saat waktu antrean tercapai, `processScheduledWhatsApp()` mengubah job menjadi `simulasi-terkirim` agar tampil pada Kanal Pesan Demo. Status ini sengaja berbeda dari `terkirim`: ia hanya simulasi lokal, bukan konfirmasi GOWA, provider, atau perangkat penerima.

## 5. Pengingat Ramadhan

Kampanye terikat pada tenant dan periode aktif. Tombol **Jalankan pengingat fitrah** tersedia saat periode aktif diklasifikasikan `isRamadan === true`; Admin mengonfirmasi dialog. Setelah record kampanye tenant+periode dibuat, pemicu manual/otomatis lain pada periode yang sama ditolak.

Pemeriksaan otomatis menggunakan kalender `islamic-umalqura`, zona waktu `Asia/Jakarta`, dan `hijriDayOffset` lembaga. Pada tanggal 15 Ramadhan ketika periode Ramadhan aktif, kampanye otomatis dibuat jika belum ada.

Prototype menjalankan pemeriksaan saat aplikasi aktif, halaman terlihat/focus, serta interval satu menit. Browser tertutup tidak menjalankan scheduler. Produksi wajib memakai scheduler backend persisten dengan unique key tenant+periode dan idempotency.

## 6. Preview, pembatalan, status, dan retensi

Preview menampilkan penerima, jenis event, kanal, isi pesan, jadwal, dan attachment kartu yang tersedia. Challenge Email OTP/WhatsApp Reverse OTP hanya memperlihatkan template; kode dan secret tidak pernah ditampilkan kepada Admin. Job berstatus `Menunggu`, `Terjadwal`, atau `Menunggu persetujuan` dapat dibatalkan setelah konfirmasi. Job `Sedang mengirim` tidak dapat dibatalkan dari UI.

| Status | Kebijakan retensi prototype |
|---|---|
| Terkirim / Dibatalkan | Dihapus setelah lewat 24 jam |
| Gagal | Dihapus setelah lewat 7 hari |
| Menunggu / Terjadwal / Menunggu persetujuan / Sedang mengirim | Dipertahankan sampai status berubah |
| Simulasi lokal · belum terkirim | Tetap diperlakukan sebagai simulasi lokal; bukan delivery provider |

Retensi browser bukan pengganti audit/retensi produksi.

## 7. Isolasi dan keamanan

Job dibatasi `tenantId` aktif pada prototype; preview melakukan escaping. OTP, kode Admin handshake, token sesi, dan secret autentikasi tidak dimasukkan ke event notifikasi umum. Kode handshake hanya ditampilkan pada panel Admin; kartu dibuat dari renderer internal setelah faktor kedua lolos.

Validasi role/tenant frontend hanya perlindungan UX. Backend produksi harus mengotorisasi tenant dari sesi tepercaya, memeriksa relasi data, consent, status Mustahik, idempotency, opt-out, dan semua transisi state secara server-side. Jangan menerima markup kartu atau tenant ID browser sebagai sumber otoritatif.

## 8. Kebutuhan sebelum produksi

1. Persistensi server untuk notification jobs, campaign key, consent/revoke, challenge, handshake, dan status provider.
2. Worker terpisah Email/WhatsApp dengan idempotency key, retry terbatas, jadwal deterministik, dan rate limit server-side.
3. Adapter GOWA hanya pada backend, secret management, autentikasi webhook, verifikasi sender metadata, dan callback status.
4. Scheduler Ramadhan server-side berdasarkan tanggal dan aturan kalender lembaga.
5. Consent khusus per kategori, opt-out yang ditindaklanjuti, template transparan, audit, observability, serta kebijakan minimisasi data.
6. Uji multi-tenant, replay, rate-limit, duplicate webhook, perubahan nomor/status, kedaluwarsa, dan kegagalan provider.

## 9. Regression tests

`tests/notification-center.test.cjs` menguji job per kanal, consent umum dan consent khusus Kartu Mustahik, revoke, Email-only fallback, jadwal due ke simulasi lokal, jeda penerima, batas harian, idempotensi kampanye Ramadhan, retensi, preview aman, serta tidak adanya kirim manual. Regression gate keseluruhan adalah `npm run verify`.
