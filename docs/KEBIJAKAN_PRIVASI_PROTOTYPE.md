# Catatan Kebijakan Privasi Prototype SiZisNur

Halaman publik `privacy-policy` pada `js/site-pages.js` disusun mengikuti batas implementasi project: database demo dan tiket kontak disimpan pada `localStorage`, tidak ada backend default, formulir kontak tidak mengirim email, dan service worker meng-cache shell aplikasi. Project memiliki konfigurasi opsional untuk antrean sinkronisasi apabila deployment mengaktifkan `window.SIZISNUR_API_BASE`; aktivasi tersebut memerlukan pemberitahuan dan pengaturan privasi tersendiri.

Peran pengendali/prosesor data, dasar pemrosesan, retensi operasional, alur permintaan subjek data, dan pengelolaan insiden belum ditetapkan untuk layanan produksi. Halaman ini karena itu menjelaskan prototype, bukan dokumen kepatuhan final. Jangan hapus keterangan batas prototype sebelum proses tata kelola dan legal readiness dituntaskan. Lihat juga `LEGAL_READINESS.md` dan `IDENTITAS_KOLABORASI_DAN_KONTAK.md`.

## Identitas Muzakki dan kartu QR pada prototype — 1 Desember 2026

Identitas akun Muzakki disimpan terpisah dari person/membership pada setiap Lembaga. Ketika keanggotaan dibuat, aplikasi dapat menyimpan nama, nomor HP, email, alamat/domisiIi per Lembaga, kode kartu, serta token QR yang menghubungkan `tenantId`, `personId`, dan kode kartu. QR kartu bukan bukti pembayaran, namun tetap merupakan pengenal yang harus diperlakukan sebagai informasi privat; jangan mengunggah kartu atau QR demo ke ruang publik.

Pada prototype, nomor HP dan email yang diisi pada satu person harus unik di dalam Lembaga yang sama. Satu akun tetap dapat terhubung ke beberapa Lembaga dan mempunyai kartu berbeda pada tiap membership. Kebijakan ketat ini adalah keputusan implementasi untuk evaluasi pencarian, bukan penetapan akhir tentang keluarga yang berbagi kontak. Aturan wali, kontak darurat/alternatif, koreksi, retensi, dan pengecualian perlu ditetapkan stakeholder sebelum produksi.

Pembuatan kartu menampilkan simulasi pesan melalui kanal WhatsApp dan/atau email lokal. Tidak ada pengiriman ke provider, tidak ada file yang benar-benar dilampirkan atau sampai ke perangkat penerima. Data notifikasi, pratinjau kartu, dan status `simulasi-terkirim` tersimpan di database `localStorage` browser. Token QR saat ini bukan token bertanda tangan server dan tidak boleh dipakai sebagai mekanisme autentikasi produksi.


## Tanggungan keluarga pada identitas Muzakki — keputusan stakeholder 3 Desember 2026

Pada identitas person per Lembaga, prototype menyediakan input tanggungan keluarga opsional melalui dua mode. Mode **bernama** menyimpan nama lengkap dan hubungan setiap anggota; mode **jumlah saja** hanya menyimpan angka dan tidak mengumpulkan nama anggota. Informasi tersebut melekat pada identitas kepala keluarga/Muzakki bersama kontak dan alamat, dan ditampilkan sebagai ringkasan pada direktori Data Muzakki. Jumlahnya menjadi acuan total jiwa Zakat Fitrah.

Input ini tersedia pada Data Muzakki/registrasi konter, Input Transaksi Konter untuk identitas baru, dan Formulir Publik. Registrasi akun Muzakki global tetap dikecualikan. Pengguna mandiri mengelola anggota melalui Layanan Mandiri → Data keluarga tanggungan; jumlahnya dipakai pada transaksi mandiri dan dicerminkan ke person pada membership yang terhubung.

Keputusan adanya fitur dan pilihan metode telah disahkan stakeholder. Namun, mode bernama memproses nama serta hubungan anggota keluarga sebagai informasi pribadi; mode jumlah saja tetap mengungkap jumlah tanggungan pada person. Karena prototype memakai `localStorage`, data tersebut dapat dibaca/diubah melalui browser dan tidak memperoleh perlindungan backend/enkripsi produksi. Jangan masukkan data nyata. Sebelum go-live, tetapkan tujuan/dasar pemrosesan, pemberitahuan privasi, akses petugas, retensi/penghapusan, koreksi, ekspor, audit akses, enkripsi, dan hak subjek data. Kebijakan kontak bersama keluarga/wali tetap merupakan isu terpisah yang belum diputuskan.
