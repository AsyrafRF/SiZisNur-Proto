# Koreksi Terkendali dan Rekonsiliasi Bendahara

## Tujuan dan prinsip data

Koreksi adalah penyesuaian terkendali terhadap nominal efektif transaksi yang sudah disahkan Amil. Koreksi **tidak mengubah baris `transactions.lines` atau nilai transaksi sumber**. Nilai efektif dihitung dari nilai dasar transaksi ditambah seluruh delta koreksi berstatus `disetujui`. Nominal uang tetap memakai IDR dan nominal beras tetap memakai kilogram. Karena form koreksi saat ini hanya menerima total uang dan total beras, delta ditampilkan pada struk sebagai **penyesuaian total yang tidak dialokasikan ke kategori**. Rincian kategori pada transaksi/struk tetap menampilkan data sumber asli; sistem tidak menebak kategori mana yang harus diubah.

Perubahan ini menyelaraskan tiga catatan yang sebelumnya dapat berbeda: nilai efektif transaksi, nominal harapan pada berita acara setoran, serta jurnal dasar dan jurnal penyesuaian. Nilai aktual kas/beras dan mutasi rekening yang telah dimasukkan Bendahara tidak otomatis ditimpa ketika koreksi disetujui; keduanya dipertahankan sebagai bukti pemeriksaan sebelumnya.

## Alur dan kewenangan

1. **Amil atau Operator mengajukan.** Transaksi harus berada pada status yang dapat dikoreksi (`paid`, `disetor`, `kas_diterima`, atau `terverifikasi`). Pemohon mengisi nominal tujuan uang/beras dan alasan. Nominal negatif, usulan yang sama dengan nilai efektif saat ini, dan pengajuan kedua yang masih aktif untuk transaksi yang sama ditolak.
2. **Bendahara memutuskan.** Bendahara dapat menyetujui atau menolak permintaan berstatus `menunggu`. Pada saat keputusan disetujui, sistem menghitung delta dari nilai efektif terkini—bukan hanya snapshot saat permintaan dibuat—kemudian menyimpan aktor/waktu keputusan dan catatan audit.
3. **Pembatalan oleh pemohon.** Amil/Operator hanya dapat menarik permintaan miliknya sendiri selama status masih `menunggu`. Alasan pembatalan wajib diisi. Pembatalan tidak mengubah nominal, berita acara, maupun jurnal. Permintaan yang sudah diputuskan tidak dapat dibatalkan atau dihapus; koreksi balik harus diajukan sebagai permintaan baru.
4. **Penolakan Bendahara.** Status menjadi `ditolak`, dengan catatan keputusan. Nilai efektif dan jurnal tidak berubah.

Status koreksi: `menunggu` → `disetujui`, `ditolak`, atau `dibatalkan`. Pengajuan yang sudah selesai tidak dapat diputuskan ulang.

## Dampak pada berita acara setoran

Ketika koreksi disetujui, seluruh berita acara tenant yang terkait transaksi dihitung ulang dari nilai efektif terbaru. `declaredMoney` dan `declaredRice` diperbarui, sedangkan nilai aktual fisik, nilai rekening/logistik, referensi bank, dan catatan pemeriksaan sebelumnya tetap disimpan. Sistem juga menyimpan `correctionHistory`, `lastCorrectionId`, dan metadata waktu/aktor pembaruan nominal harapan.

| Kondisi setelah nilai harapan dihitung ulang | Status setoran | Tahap berikutnya |
|---|---|---|
| Nilai fisik belum pernah dicatat | `menunggu` | Tahap 1 — kas fisik |
| Nilai fisik berbeda dari nilai harapan terbaru | `selisih` | Ulangi Tahap 1 dan catat alasan selisih |
| Fisik cocok, rekening belum dicatat | `kas_diterima` | Tahap 2 — rekening/logistik |
| Fisik cocok, tetapi rekening lama berbeda | `selisih_bank` | Ulangi Tahap 2 |
| Fisik dan rekening cocok | `terverifikasi` | Selesai; jurnal dasar dipastikan tercatat satu kali |

Tahap 1 selalu membandingkan input fisik terhadap nilai efektif terkini, bukan snapshot awal berita acara. Tahap 2 juga menolak penyelesaian apabila nilai fisik belum cocok dengan nilai efektif terbaru. Ini mencegah setoran dinyatakan terverifikasi hanya karena bank cocok dengan kas lama tetapi keduanya tidak cocok dengan transaksi yang sudah dikoreksi.

## Aturan jurnal dan idempotensi

- Jurnal dasar setoran (`ZIS-IN` dan `ZIS-RICE-IN`) mencatat nilai transaksi sumber yang tidak diubah.
- Jurnal koreksi (`ADJ+`/`ADJ-` dan `ADJ-RICE+`/`ADJ-RICE-`) mencatat delta persetujuan secara terpisah. Dengan demikian total dasar + penyesuaian sama dengan nilai efektif, tanpa menghitung delta dua kali.
- Pencatatan jurnal dasar diperiksa berdasarkan `tenantId`, ID setoran, kode akun, dan satuan sebelum dibuat. Pembukaan ulang dan verifikasi ulang setoran tidak membuat jurnal dasar duplikat.
- Untuk data lama yang terbukti menyimpan nominal efektif pada jurnal dasar sekaligus jurnal delta koreksi yang cocok secara matematis, proses verifikasi berikutnya menormalkan jurnal dasar ke nilai transaksi sumber dan mempertahankan seluruh jurnal koreksi. Normalisasi hanya dilakukan bila nilai lama, nilai efektif, dan total delta jurnal dapat dibuktikan cocok; entri yang tidak dapat dibuktikan tidak diubah otomatis.

## Pengujian regresi

`tests/correction-reconciliation.test.cjs` menguji persetujuan sebelum Tahap 1, koreksi setelah setoran terverifikasi, pembukaan ulang tahap yang terdampak, pelestarian bukti fisik/rekening, pemisahan jurnal dasar/delta, idempotensi verifikasi ulang, normalisasi kasus jurnal lama yang dapat dibuktikan, larangan dua permintaan aktif, pembatalan oleh pemohon, penolakan tanpa dampak nominal, dan larangan pembatalan oleh Amil lain.

## Batas prototype

Database masih disimpan pada `localStorage` browser. Audit, peran, dan isolasi tenant adalah simulasi sisi klien, bukan batas keamanan server. Antrean sinkronisasi hanya menyiapkan payload; transaksi koreksi belum merupakan pencatatan keuangan produksi atau integrasi bank. Sebelum digunakan untuk dana/data nyata, validasi status dan nominal, otorisasi Bendahara, idempotency key, audit append-only, persetujuan ganda, dan pembukuan harus ditegakkan kembali di backend serta diselaraskan dengan kebijakan akuntansi lembaga.
