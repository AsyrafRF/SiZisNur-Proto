# Kebijakan Periode Ramadhan dan Penyaluran Dana ZIS

**Status:** implementasi pada prototype SiZisNur untuk mengikuti aturan operasional yang diminta stakeholder. Dokumen ini menjelaskan perilaku sistem; bukan fatwa atau pengganti pengesahan kebijakan syariah lembaga.

## 1. Klasifikasi periode

Saat Admin Lembaga membuat draf periode, Admin wajib memilih salah satu klasifikasi berikut sebelum menyimpan:

- **Di dalam bulan Ramadhan** — periode diberi label `Ramadhan` pada daftar periode, dashboard utama, riwayat transaksi, tampilan layanan publik, pilihan periode laporan, dan identitas arsip.
- **Di luar bulan Ramadhan** — periode tidak mendapatkan label Ramadhan.

Pilihan disimpan sebagai atribut boolean `periods[].isRamadan` dan tidak disimpulkan dari nama periode yang baru dibuat. Ketika draf diaktifkan, aturan transaksi dan distribusi membaca atribut tersebut. Periode aktif tetap mengikuti batas satu periode aktif per lembaga yang sudah ada.

### Kompatibilitas data lama

Pada saat database prototype lama dibuka, periode yang belum memiliki `isRamadan` dimigrasikan satu kali. Nama periode yang mengandung kata `ramadan` atau `ramadhan` (tanpa membedakan huruf besar/kecil) diklasifikasikan sebagai Ramadhan; nama lainnya diklasifikasikan sebagai di luar Ramadhan. Karena migrasi historis ini hanya heuristik berbasis nama, Admin perlu meninjau periode lama yang namanya tidak secara jelas menunjukkan konteks Ramadhan. Periode baru tidak memakai heuristik dan selalu meminta pilihan eksplisit.

## 2. Ketersediaan jenis dana pada penerimaan

| Jenis dana | Periode Ramadhan | Periode di luar Ramadhan | Tindakan setelah tercatat |
|---|---|---|---|
| Zakat Fitrah (uang/beras) | Tersedia | Tidak ditampilkan dan ditolak saat validasi | Dapat dialokasikan dan disalurkan internal kepada seluruh asnaf yang memenuhi status verifikasi |
| Fidyah | Tersedia | Tersedia | Dapat dialokasikan dan disalurkan internal hanya kepada Fakir dan Miskin |
| Kafarat | Tersedia | Tersedia | Dapat dialokasikan dan disalurkan internal hanya kepada Fakir dan Miskin |
| Zakat Maal | Tersedia | Tersedia | Dicatat dan diarsipkan pada periode; penyaluran di luar sistem |
| Zakat Profesi | Tersedia | Tersedia | Dicatat dan diarsipkan pada periode; penyaluran di luar sistem |
| Infak/Sedekah | Tersedia | Tersedia | Dicatat dan diarsipkan pada periode; penyaluran di luar sistem |

Ketentuan Zakat Fitrah diterapkan pada formulir Operator/Amil, Layanan Mandiri Muzakki, dan Formulir Publik melalui pembangun formulir serta validasi transaksi bersama. Karena itu, menyisipkan payload Fitrah secara manual pada periode di luar Ramadhan juga ditolak. Di luar Ramadhan, lima kategori selain dua kombinasi Fitrah tetap tersedia.

## 3. Kelayakan penerima distribusi internal

Hanya Mustahik berstatus `terverifikasi` yang dapat dipilih. Selain pemeriksaan status tersebut, kelayakan didasarkan pada kategori sumber dana:

| Sumber dana | Asnaf yang diperbolehkan |
|---|---|
| Zakat Fitrah | Seluruh delapan asnaf: Fakir, Miskin, Amil, Mualaf, Riqab, Gharimin, Fisabilillah, dan Ibnu Sabil |
| Fidyah | Fakir dan Miskin saja |
| Kafarat | Fakir dan Miskin saja |
| Zakat Maal, Zakat Profesi, Infak/Sedekah | Tidak ada distribusi internal; hanya arsip periode |

Pemeriksaan kategori dan asnaf dilakukan pada saat menyusun alokasi, mengirim alokasi untuk persetujuan, keputusan persetujuan, pembentukan batch, serta konfirmasi penyaluran oleh Relawan. Kelayakan tidak cukup hanya diperiksa pada antarmuka pemilihan penerima.

## 4. Saldo sumber dana dan pencegahan pencampuran

Saldo siap alokasi dihitung **terpisah per jenis sumber dana** dari rincian transaksi yang telah masuk berita acara Bendahara berstatus terverifikasi. Nilai yang sudah dikomitmenkan dalam alokasi aktif dikurangkan dari saldo kategori yang sama. Dana dari satu kategori tidak dapat menutup kebutuhan kategori lain.

- Zakat Fitrah hanya masuk saldo internal bila periode bertanda Ramadhan. Media beras hanya didukung untuk Fitrah.
- Fidyah dan Kafarat mempunyai saldo masing-masing dan hanya mendukung distribusi uang.
- Zakat Maal, Zakat Profesi, dan Infak/Sedekah tidak masuk ke saldo siap alokasi internal.
- Alokasi historis yang telah disetujui tetapi belum memiliki sumber dana/kategori yang dapat dipetakan tidak ditebak sebagai salah satu kategori. Sistem menandainya untuk pemeriksaan dan menahan pembentukan batch baru sampai riwayat tersebut ditinjau.
- Referensi alokasi workbook lama tetap dibedakan dari alokasi internal berkategori sumber dana dan tidak dapat diproses menjadi batch distribusi baru tanpa pemetaan yang sah.

## 5. Data arsip periode

Penerimaan Maal, Profesi, dan Infak/Sedekah tetap menjadi rincian transaksi periode dan ikut dalam ekspor arsip periode. Sistem tidak membuat rencana distribusi atau batch internal untuk ketiga kategori tersebut. Penyaluran yang dilakukan lembaga secara terpisah di luar sistem tidak boleh dianggap sebagai realisasi batch Relawan di prototype.

Ekspor arsip memuat klasifikasi periode di metadata workbook. Label periode juga digunakan pada tampilan terkait sehingga konteks Ramadhan tetap terlihat saat pengguna berpindah dari dashboard ke riwayat atau arsip.

## 6. Validasi dan pengujian

Pengujian otomatis yang relevan:

- `tests/period-draft-delete.test.cjs` — pilihan klasifikasi wajib, penyimpanan atribut, label periode dan dashboard.
- `tests/ramadan-fund-policy.test.cjs` — ketersediaan kategori, delapan asnaf Fitrah, pembatasan Fidyah/Kafarat, penolakan Fitrah di luar Ramadhan, dan pemisahan saldo kategori.
- `tests/transaction-calculator.test.cjs`, `tests/transaction-line-adaptivity.test.cjs`, dan `tests/public-intake.test.cjs` — form serta validasi pada kanal transaksi.
- `tests/mustahik-registration-card.test.cjs` — keterkaitan penerima Mustahik dengan alur penyaluran.

Jalankan seluruh suite dengan:

```bash
node --test tests/*.test.cjs
```

## 7. Batas penggunaan

Project ini masih prototype berbasis penyimpanan browser lokal (`localStorage`). Kebijakan di atas mengendalikan business logic prototype, bukan pembukuan server terpusat atau bukti penyaluran di lapangan. Sebelum dipakai untuk dana riil, lembaga harus mengesahkan ketentuan asnaf, tarif, tata kelola dana terikat, metode serah-terima eksternal, audit, dan otorisasi bersama pihak berwenang. Backend produksi juga harus menerapkan ulang semua validasi ini secara server-side; validasi browser saja tidak cukup.
