# Pusat Notifikasi Otomatis SiZisNur

Tanggal pembaruan: 18 Desember 2026

## 1. Sasaran dan batas

Menu **Notifikasi** pada Admin Lembaga adalah pusat monitoring event sistem, bukan alat broadcast. Tidak ada composer, penerima bebas, input isi pesan, atau tindakan kirim manual. Admin dapat melihat antrean, memfilter status, membuka preview, dan membatalkan job yang belum mulai diproses. Pembatalan selalu meminta konfirmasi.

Implementasi pada Repo ini berjalan di browser dengan schema V5 dan `localStorage`. Modul `js/features/notification-center.js` mengelola representasi antrean dan dipanggil dari event bisnis V5. Ia belum mengirim email atau WhatsApp sungguhan; pengiriman produksi membutuhkan backend, worker, database server, provider, dan callback status.

## 2. Event yang membentuk job

| Event | Kanal antrean | Pemicu |
|---|---|---|
| Struk transaksi zakat + terima kasih | Email dan WhatsApp | Transaksi zakat berubah menjadi `paid` setelah pembayaran fisik dan akad dikonfirmasi Amil. Transaksi non-zakat tidak membuat job struk zakat. |
| Kartu Muzakki | Email dan WhatsApp | Kartu baru terbit saat registrasi/membership; permintaan kirim ulang oleh pemilik dari layanan Kartu Muzakki membuat event permintaan terpisah. |
| Kartu Mustahik | Email | Admin menerbitkan kartu setelah status survei `terverifikasi`. WhatsApp tidak digunakan untuk kategori ini dalam kebijakan prototype. |
| Pengingat zakat fitrah tahunan | Email dan WhatsApp | Admin memicu kampanye sekali pada periode Ramadhan aktif, atau pemeriksaan otomatis pada 15 Ramadhan. |
| OTP / WhatsApp Magic Link | Mengikuti satu kanal pilihan yang sudah ada | Tetap berada pada state machine autentikasi. Pusat Admin hanya merangkum challenge terkait tenant tanpa menampilkan kode, token, atau link rahasia. |

OTP dan Magic Link tidak disalin ke antrean notifikasi umum karena challenge memiliki TTL, batas percobaan/resend, dan state transition tersendiri. Preview Admin hanya menunjukkan template dengan kode/token disamarkan. Verifikasi Portal Publik yang bersifat sementara di sesi browser tidak diperlakukan sebagai event delivery persisten.

Halaman **Kanal Pesan Demo** (`/pesan-demo`) adalah lapisan evaluasi sisi pengguna yang membaca job Email/WhatsApp dari `db.notifications` dan challenge autentikasi yang sama. Kontak dibentuk hanya untuk penerima yang memiliki job/challenge/pesan verifikasi aktif. Inbox dapat menandai pesan dibaca dan mencatat balasan pengguna; status baca serta balasan job operasional langsung terlihat pada preview/baris Notifikasi Admin. OTP dimasukkan kembali oleh pengguna pada inbox dan diperiksa oleh `completeOtpFlow`; Magic Link harus dibuka lalu dikonfirmasi secara eksplisit melalui callback verifikasi asal. Pop-up verifikasi cepat pada registrasi/login tetap dipertahankan.

Lapisan inbox **tidak mengirim pesan ke provider** dan tidak mengubah status antrean provider menjadi `terkirim`. Status inbox demo, persetujuan WhatsApp, dan status antrean adalah dimensi berbeda. Job WhatsApp dengan consent belum tersedia tetap ditampilkan sebagai belum masuk dan tidak dapat dibalas. Balasan pengguna juga merupakan catatan simulasi lokal, bukan percakapan yang diteruskan ke backend/provider. Detail UI dan skenario uji tersedia pada `docs/KANAL_PESAN_SIMULASI.md`.

## 3. Aturan kanal

### Email

Job Email mengikuti urutan antrean normal dan tidak memakai jeda throttle khusus di sisi prototype. Status `terkirim` hanya boleh diberikan setelah provider memberikan konfirmasi delivery yang sesuai; enqueue saja tidak boleh dianggap terkirim.

### WhatsApp

Kategori yang diizinkan pada antrean non-autentikasi adalah:

- Struk transaksi zakat dan ucapan terima kasih.
- Kartu Muzakki ketika diterbitkan atau diminta ulang oleh pemilik.
- Pengingat zakat fitrah tahunan.

Kartu Mustahik tetap Email-only. OTP/Magic Link mengikuti state machine autentikasi dan pilihan satu kanal yang sudah ada; ia tidak dipaksa terkirim pada dua kanal sekaligus.

Job WhatsApp memerlukan persetujuan khusus untuk notifikasi transaksional. Persetujuan penggunaan data umum tidak otomatis dianggap sebagai persetujuan ini. Jika consent belum tercatat, job berada pada status **Menunggu persetujuan** dan tidak memperoleh jadwal pengiriman.

Guardrail antrean prototype: maksimum 50 job WhatsApp per hari per lembaga dan jarak minimum 30 menit untuk penerima yang sama. Ketika batas harian tercapai, jadwal bergeser ke pukul 08.00 WIB pada hari Jakarta berikutnya. Guardrail frontend bukan pengganti rate limit backend. Tidak diterapkan jeda acak 3–5 menit maupun rotasi isi pesan untuk menyamarkan otomasi atau menghindari pemblokiran. Pengiriman produksi harus transparan, memakai template/konten yang disetujui, mengikuti ketentuan provider, serta menyediakan opt-out yang dapat ditindaklanjuti.

Footer WhatsApp yang ditampilkan pada preview bersifat kontekstual, misalnya menyimpan nomor resmi SiZisNur agar bukti transaksi atau kartu Muzakki mudah ditemukan kembali. Isi final harus tetap akurat terhadap konteks pesan dan tidak boleh memberi kesan hubungan atau persetujuan yang tidak ada.

## 4. Pengingat Ramadhan

Kampanye terkait tenant dan periode aktif. Tombol **Jalankan pengingat fitrah** hanya tersedia saat periode aktif diklasifikasikan `isRamadan === true`; Admin mengonfirmasi tindakan melalui dialog. Setelah kampanye tercatat untuk kombinasi tenant+period, tombol tidak dapat menjalankan ulang pada periode yang sama.

Pemeriksaan otomatis memakai kalender `islamic-umalqura`, zona waktu `Asia/Jakarta`, serta offset `hijriDayOffset` lembaga yang sudah tersedia pada aturan prototype. Saat tanggal sistem yang disesuaikan tepat 15 Ramadhan dan periode Ramadhan aktif, kampanye otomatis dibuat jika belum ada kampanye untuk periode itu.

Pemeriksaan otomatis pada Repo dilakukan ketika browser memuat aplikasi, ketika halaman terlihat/focus, dan melalui interval satu menit. Browser yang tertutup tidak dapat menjalankan scheduler. Produksi wajib memindahkan trigger tanggal ke backend/cron persisten dengan unique key tenant+periode agar kampanye tidak terduplikasi.

## 5. Preview, pembatalan, status, dan retensi

Setiap baris antrean mewakili satu pesan pada satu kanal. Preview menampilkan tujuan, penerima, jenis event, status, isi pesan lengkap, jadwal WhatsApp, dan lampiran kartu jika tersedia. Untuk OTP/Magic Link hanya template yang ditampilkan; rahasia verifikasi selalu disamarkan.

Admin dapat membatalkan status **Menunggu**, **Terjadwal**, atau **Menunggu persetujuan** setelah mengonfirmasi dialog. Job `Sedang mengirim` tidak dapat dibatalkan dari UI karena sudah memasuki proses pemrosesan. Job yang masuk status terminal mengikuti retensi:

| Status | Kebijakan retensi |
|---|---|
| Terkirim | Dihapus setelah lewat 24 jam dari waktu terkirim |
| Dibatalkan | Dihapus setelah lewat 24 jam dari waktu pembatalan |
| Gagal | Dihapus setelah lewat 7 hari dari waktu gagal |
| Menunggu / Terjadwal / Menunggu persetujuan / Sedang mengirim | Tidak dihapus otomatis sampai status berubah |

Retensi dijalankan ketika modul aktif, halaman dibuka, window focus, tab kembali terlihat, dan interval satu menit. Retensi browser lokal bukan kebijakan audit/retensi produksi.

## 6. Isolasi dan keamanan

Semua job operasional dibatasi oleh `tenantId` aktif. Preview melakukan escaping pada pesan teks dan menampilkan hanya record dari tenant aktif. Kode OTP, token Magic Link, dan token sesi tidak dimasukkan ke event notifikasi umum, template preview, atau audit menu notifikasi. Penggunaan lampiran kartu pada prototype berasal dari renderer kartu internal; backend produksi sebaiknya membentuk lampiran dari referensi record otoritatif, bukan menerima markup dari browser.

Pemeriksaan role Admin pada frontend adalah perlindungan UX, bukan batas keamanan. Backend wajib mengotorisasi tenant/role dari sesi tepercaya dan memvalidasi semua aksi.

## 7. Kebutuhan sebelum produksi

1. Persistensi server untuk notification job, campaign key, consent, status dan timestamp provider.
2. Worker antrean terpisah per kanal, dengan idempotency key dan retry terbatas.
3. Adapter Email dan API backend WhatsApp yang meneruskan ke gateway sesuai ketentuan provider; rahasia gateway hanya di server.
4. Webhook/callback untuk membedakan diterima backend, diterima gateway, delivered, read (jika tersedia), gagal, dan dibatalkan.
5. Scheduler Ramadhan server-side berdasarkan tanggal dan aturan kalender lembaga yang disahkan.
6. Pencatatan consent khusus, mekanisme opt-out, template yang disetujui, audit, observability, dan pengujian beban.
7. Kebijakan redaksi dan minimisasi data untuk preview Admin, khususnya data verifikasi identitas.

## 8. Regression tests

`tests/notification-center.test.cjs` menguji pembuatan job per kanal, consent WhatsApp, daftar jenis yang diizinkan, jeda penerima dan batas harian, idempotensi kampanye Ramadhan, retensi, preview aman, serta tidak adanya aksi kirim manual. Regression gate keseluruhan adalah `npm run verify`.
