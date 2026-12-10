# Dashboard Laporan Keuangan Jembar 2026

Kode dan data dashboard laporan keuangan restoran Jembar (5 cabang). Dashboard ini dibuat dari spreadsheet "LAPORAN KEUANGAN JEMBAR CIHAURBEUTI 2026".

Dashboard yang aktif: https://claude.ai/artifact/PySHmKUPJaFSAC8hLT6egg

> **Repo ini privat.** Isinya data keuangan dan gaji karyawan. Jangan ubah menjadi publik.

## Isi repo

| Folder | Isi |
|---|---|
| `dashboard/` | Kode tampilan: `index.html`, `app.css` dan skrip JS |
| `data/sheet/` | Data dari Google Sheet dalam format CSV: penjualan harian, kategori pengeluaran, metode bayar, jajanan dan daftar gaji |
| `data/input/` | Salinan data yang sudah diinput lewat dashboard per 10 Des 2026: transaksi buku kas, input gaji dan daftar cabang |

### Skrip di `dashboard/`

Skrip dimuat dengan urutan seperti di bawah.

| File | Fungsi |
|---|---|
| `core.js` | Format angka, cabang, tab dan hak akses admin |
| `calc.js` | Perhitungan laporan: ringkasan, per cabang, jajanan, gaji, buku kas |
| `laporan.js` | KPI, grafik bulanan dan harian, perbandingan cabang |
| `kas.js` | Input dan tabel buku kas, saldo kas |
| `jajanan.js` | Input dan edit jajanan: pendapatan, HPP, laba, saldo |
| `gaji.js` | Daftar gaji (BPJS, kasbon, pinjaman) dan slip gaji |
| `pengaturan.js` | Judul website, cabang, admin dan pengguna |
| `login.js` | Login dengan nama dan PIN, logout, batas waktu sesi |
| `export.js` | Ekspor semua laporan ke PDF dan CSV |

## Catatan penting

- Kode ini berjalan di dalam runtime dashboard Claude. Runtime itu menyediakan `dash.calc`, `dash.draw`, penyimpanan data dan unduhan. Membuka `index.html` langsung di browser atau memasangnya di hosting biasa tidak akan berfungsi tanpa menulis ulang bagian data.
- Akun login (nama dan hash PIN) sengaja **tidak** disertakan.
- Nomor rekening dan email karyawan memang tidak pernah diambil dari sheet.
- Data yang diinput setelah 10 Des 2026 hanya ada di dashboard. Repo ini perlu diperbarui ulang untuk menyalinnya.
