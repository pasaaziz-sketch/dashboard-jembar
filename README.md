# Dashboard Laporan Keuangan Jembar 2026

Kode dan data dashboard laporan keuangan restoran Jembar (5 cabang). Dashboard ini dibuat dari spreadsheet "LAPORAN KEUANGAN JEMBAR CIHAURBEUTI 2026".

Dashboard yang aktif: https://claude.ai/artifact/PySHmKUPJaFSAC8hLT6egg

Versi web (GitHub Pages): https://pasaaziz-sketch.github.io/dashboard-jembar/

> **Repo ini publik.** Semua isinya, termasuk data keuangan dan gaji karyawan di `data/` dan `docs/data/`, bisa dilihat siapa pun.

## Isi repo

| Folder | Isi |
|---|---|
| `dashboard/` | Kode tampilan: `index.html`, `app.css` dan skrip JS |
| `data/sheet/` | Data dari Google Sheet dalam format CSV: penjualan harian, kategori pengeluaran, metode bayar, jajanan dan daftar gaji |
| `docs/` | Versi web mandiri untuk GitHub Pages: kode yang sama ditambah `runtime.js` (pengganti runtime Claude) |
| `appsscript/` | Versi Google Sheets + Apps Script: data bersama di Google Sheet |
| `tools/build_pages.py` | Membangun ulang `docs/` dan `appsscript/app.html` dari `dashboard/` dan `data/` |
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

## Versi Google Sheets + Apps Script (data bersama)

- `appsscript/Code.gs`: server Apps Script yang menyimpan data di Google Sheet dan memeriksa login.
- `appsscript/app.html`: tampilan satu file yang disajikan oleh Code.gs.
- Cara pasang: [appsscript/PANDUAN.md](appsscript/PANDUAN.md).

## Versi web (GitHub Pages)

- Folder `docs/` dipublikasikan lewat GitHub Pages (branch `main`, folder `/docs`).
- `runtime.js` menggantikan runtime dashboard Claude: memuat CSV dari `docs/data/`, menjalankan perhitungan dan menggambar ulang tampilan.
- **Input disimpan di browser masing-masing (localStorage)**, bukan di server. Data yang diinput di satu perangkat tidak terlihat di perangkat lain. Pakai menu Pengaturan → Penyimpanan & cadangan untuk mengunduh dan memulihkan data.
- Login nama + PIN juga hanya berlaku di browser itu. Login ini bukan pengaman data, karena semua data sheet terbuka di repo publik.
- Setelah mengubah `dashboard/` atau `data/`, jalankan `python3 tools/build_pages.py`, lalu commit dan push.

## Catatan penting

- Folder `dashboard/` adalah versi untuk runtime dashboard Claude (`dash.calc`, `dash.draw`, penyimpanan data dan unduhan).
- Akun login (nama dan hash PIN) sengaja **tidak** disertakan.
- Nomor rekening dan email karyawan memang tidak pernah diambil dari sheet.
- Data yang diinput setelah 10 Des 2026 hanya ada di dashboard. Repo ini perlu diperbarui ulang untuk menyalinnya.
