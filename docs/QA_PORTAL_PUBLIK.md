# QA Portal Publik

- [x] Portal bisa dibuka tanpa login lembaga.
- [x] Daftar lembaga mencakup seluruh lembaga aktif yang dipublikasikan.
- [x] Lembaga ditangguhkan dan lembaga yang disembunyikan tidak tampil.
- [x] Agregat publik hanya menghitung transaksi yang sudah disahkan Amil (`paid`, `disetor`, `terverifikasi`).
- [x] Agregat penyaluran hanya menghitung catatan `tersalurkan`.
- [x] Nama Muzakki, Mustahik, petugas, kontak, alamat rumah, dan nilai transaksi individual tidak ditampilkan.
- [x] Token QR dicocokkan berdasarkan lembaga, ID transaksi, dan nomor seri.
- [x] QR/token yang salah dan serial ambigu ditolak.
- [x] Pending ditandai belum tervalidasi; batal/kedaluwarsa ditandai tidak valid.
- [x] Scan kamera menggunakan `getUserMedia` + `BarcodeDetector`, disertai input manual sebagai fallback.
- [x] Unggah gambar QR PNG/JPG/WebP/AVIF diproses lokal dan hasilnya melewati validasi token/status yang sama; ukuran, dimensi, jumlah QR, dan panjang payload dibatasi di frontend.
- [x] Stream kamera dihentikan saat scan selesai, tombol stop, atau pagehide.

Catatan: test simulasi tidak menggantikan UAT kamera serta unggah gambar langsung pada Android/iOS dan browser target. Pembacaan kamera/gambar bergantung pada dukungan BarcodeDetector; kamera juga memerlukan izin dan secure context. Input manual tetap menjadi fallback.

## Uji kartu Muzakki pada Formulir Publik — 1 Desember 2026

- [x] Form identitas publik menampilkan opsi tempel token QR kartu, pemindaian kamera, dan unggah gambar QR.
- [x] QR kartu diverifikasi pada tenant tautan; kartu tenant lain ditolak.
- [x] Scan kartu hanya mengisi awal identitas dan tidak melompati tahap OTP.
- [x] Nama dan nomor HP yang dimasukkan harus cocok dengan person pemilik kartu; email yang diisi harus konsisten dengan record kartu.
- [x] Setelah OTP kontak berhasil untuk identitas baru, person tenant-scoped dan kartu dibuat sebelum transaksi pertama.
- [x] Simulasi pesan WhatsApp/email menyimpan pratinjau kartu QR; tidak ada pengiriman provider.
- [x] Kartu PNG dan Cetak / Simpan PDF tersedia dari dialog kartu.
- [ ] UAT kamera nyata di HTTPS pada perangkat/browsers target.
- [ ] Uji cetak PNG/PDF pada perangkat mobile, desktop, dan printer.
