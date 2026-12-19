# Kanal Pesan Simulasi Pengguna SiZisNur

Tanggal pembaruan: 19 Desember 2026

## 1. Tujuan dan akses

Halaman **Kanal Pesan Demo** adalah alat evaluasi alur prototype, bukan implementasi pengiriman pesan produksi. Halaman dapat dibuka dari **Login → Akses Demo Langsung → Buka kanal pesan demo** atau melalui rute publik `/pesan-demo`. Halaman juga menyediakan tombol kembali ke Akses Demo Langsung.

Terdapat dua kanal yang dapat dipilih sebagai penerima: Email dengan pola tata letak kotak masuk bergaya Gmail dan WhatsApp dengan pola percakapan bergaya WhatsApp. Keduanya memakai identitas SiZisNur, warna hijau/teal, dan layout responsif. Pemilih kontak memungkinkan evaluator melihat inbox dari sisi penerima yang memiliki pesan sistem.

## 2. Sumber kontak dan pesan

Kontak inbox bukan daftar broadcast bebas. Kontak diturunkan dari akun, person, dan membership yang berelasi dengan: (a) job Email/WhatsApp pada `db.notifications`, (b) challenge autentikasi pada `db.authOtpChallenges`, atau (c) pesan verifikasi sementara yang dibuat oleh alur verifikasi aktif. Kontak tanpa job/challenge tidak ditampilkan. Pesan dibatasi ke kanal Email dan WhatsApp.

Pesan non-autentikasi membaca record `db.notifications` yang juga ditampilkan oleh **Admin Lembaga → Notifikasi**. Cakupannya mengikuti event yang sudah ada di pusat notifikasi otomatis, antara lain struk transaksi zakat, kartu Muzakki, kartu Mustahik (Email-only), dan pengingat Ramadhan. Halaman inbox tidak membuat event transaksi/kartu baru. Lampiran kartu ditampilkan sebagai metadata/referensi lampiran yang berasal dari job sistem.

OTP dan Magic Link tetap terpisah dari antrean notifikasi umum karena keduanya adalah challenge autentikasi dengan masa berlaku dan state transition tersendiri. Halaman inbox menggabungkan tampilannya untuk evaluasi, tetapi tidak menyalin rahasia verifikasi ke job notifikasi.

## 3. Interaksi Email dan WhatsApp

### Email OTP

Pesan Email menampilkan kode OTP simulasi, kontrol salin, serta input enam digit. Evaluator memasukkan kode dari pesan dan mengirim form **Verifikasi OTP**. Nilai input diteruskan melalui callback proses asal atau `__SIZISNUR_AUTH.completeOtpFlow`; kode salah tetap menambah percobaan melalui state machine, dan keberhasilan tetap mengikuti TTL, batas lima percobaan, batas resend, serta tahapan penyelesaian registrasi/login yang sudah ada.

### WhatsApp Magic Link

Pesan WhatsApp menampilkan informasi tautan verifikasi. Tindakan **Buka tautan verifikasi** hanya menampilkan tahap konfirmasi; token tidak digunakan oleh tindakan buka. Evaluator harus menekan **Konfirmasi Magic Link** agar callback proses asal mengirim konfirmasi POST simulasi. Challenge harus masih aktif dan sesi proses asal harus tersedia. Ini mempertahankan kontrak dua tahap GET read-only lalu POST konfirmasi yang digunakan prototype.

### Balasan pengguna

Pesan notifikasi operasional yang tersedia dapat dibalas dari inbox. Balasan dibatasi 1.000 karakter dan dicatat pada `record.simulation.replies` dengan arah `user-to-system`. Balasan pada challenge autentikasi disimpan pada `challenge.mailboxReplies`; balasan pesan verifikasi sementara hidup pada sesi browser. Balasan bersifat catatan evaluasi lokal dan tidak diproses sebagai perintah bisnis, tidak mengubah transaksi, status pembayaran, kartu, membership, atau status challenge.

Pesan WhatsApp yang masih **Menunggu persetujuan** tidak diperlakukan seolah-olah telah diterima; inbox menandainya terblokir oleh consent dan menonaktifkan balasan. Job gagal atau dibatalkan juga tidak dapat dibalas.

## 4. Sinkronisasi dengan Notifikasi Admin

Untuk job pada `db.notifications`, ketika pesan dipilih, inbox menulis `simulation.readAt`; ketika pengguna membalas, inbox menambahkan item ke `simulation.replies`. Kolom ringkasan dan preview Admin membaca properti yang sama sehingga status dibaca dan balasan sinkron dalam storage prototype browser. Untuk challenge autentikasi, kolom ringkasan/preview verifikasi Admin membaca `mailboxReadAt` dan `mailboxReplies`.

Status inbox demo berbeda dari status antrean. Membuka pesan atau menulis balasan tidak mengubah `status` antrean, tidak mengisi `sentAt`, dan tidak mengklaim provider telah mengirim/deliver/read. Status `terkirim` tetap tunduk pada konfirmasi provider yang pada prototype ini belum tersedia. Perubahan dapat dilihat lintas halaman pada browser/storage prototype yang sama; tidak ada sinkronisasi lintas perangkat atau server.

Preview Admin tetap menyamarkan kode OTP, token, dan URL Magic Link. Admin hanya melihat status challenge, status inbox dibaca/belum dibaca, dan jumlah/isi balasan yang dibuat pada simulasi.

## 5. Pop-up verifikasi existing tetap dipertahankan

Pop-up Email OTP dengan salin kode dan auto-dismiss, serta pop-up WhatsApp Magic Link dengan tindakan buka dan konfirmasi, tetap dipanggil oleh alur registrasi, login, pemulihan/penggantian password, Akun & Keamanan, dan Formulir Publik sebagaimana sebelumnya. Kanal pesan demo adalah tampilan tambahan untuk evaluasi; pengguna tidak diwajibkan meninggalkan langkah registrasi/login untuk membuka inbox.

## 6. Batas dan persiapan produksi

- Seluruh data dan interaksi berjalan lokal melalui browser dan `localStorage`; callback verifikasi hanya berlaku pada sesi/tab yang menyimpan proses asal. Setelah reload atau berpindah browser, pesan verifikasi sementara yang kehilangan callback tidak dapat menyelesaikan challenge; ulangi proses verifikasi melalui alur asal.
- Tidak ada pengiriman provider Email, WhatsApp, GOWA, webhook, atau sinkronisasi lintas perangkat dari halaman ini.
- Kontrol role/tenant pada prototype tetap bersifat frontend. Jangan memasukkan kontak, OTP, atau data transaksi nyata ke demo publik.
- Produksi memerlukan backend otoritatif untuk inbox/job, autentikasi pemilik kontak, otorisasi tenant, penyimpanan balasan, worker provider, callback delivery, idempotensi, retensi, audit, consent, dan rate limit. UI simulasi tidak menggantikan komponen tersebut.

## 7. Checklist evaluasi

1. Dari halaman login, buka Akses Demo Langsung lalu Kanal Pesan Demo; pastikan rute langsung `/pesan-demo` juga dapat dibuka tanpa sesi login.
2. Jalankan registrasi/login dengan Email; pop-up OTP lama tetap muncul. Kunjungi inbox, pilih kontak, masukkan kode benar, lalu ulangi dengan kode salah untuk melihat percobaan challenge bertambah.
3. Jalankan verifikasi WhatsApp; buka Magic Link tanpa konfirmasi dan pastikan status belum terverifikasi. Tekan Konfirmasi dan pastikan proses asal selesai satu kali.
4. Buat event transaksi/kartu/pengingat sesuai pemicu existing; pastikan job tampil di kanal yang sesuai dan penerima sama dengan tujuan job.
5. Baca pesan dan kirim balasan; pastikan status dibaca dan balasan muncul pada Notifikasi Admin/preview job.
6. Uji job WhatsApp tanpa consent; pastikan ditandai menunggu persetujuan, tidak diklaim diterima, dan tidak dapat dibalas.
7. Pastikan status antrean provider tidak berubah hanya karena pesan dibaca/dibalas dan preview Admin tidak menampilkan rahasia verifikasi.
