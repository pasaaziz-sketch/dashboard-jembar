# Memasang website di Google Sheets + Apps Script

Hasilnya: satu link `script.google.com/macros/s/…/exec` yang bisa dibuka dari HP atau laptop mana pun. Semua input tersimpan di satu Google Sheet, jadi datanya sama di semua perangkat.

## Langkah

1. Buat Google Sheet baru, misalnya **Database Jembar 2026**.
2. Buka menu **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs`, lalu tempel seluruh isi file [`Code.gs`](Code.gs). Tekan **Simpan**.
4. Pilih fungsi **`pasang`** di atas editor, lalu tekan **Jalankan**.
   - Google akan meminta izin. Pilih akun Anda, lalu **Advanced → Go to … (unsafe) → Allow**.
   - Fungsi ini membuat tab `DB` dan tab `sheet_…` yang berisi data laporan.
5. Pilih **Terapkan (Deploy) → Deployment baru**.
   - Jenis: **Aplikasi web**
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
   - Tekan **Terapkan**, lalu salin **URL aplikasi web**. Itulah alamat website Anda.
6. Buka link itu, masuk ke **⚙ Pengaturan → Pengguna & login**, lalu langsung buat pengguna **Admin** pertama. Sebelum ada pengguna, siapa pun yang punya link bisa melihat dan mengubah data.

## Cara kerja

| Bagian | Tempat |
|---|---|
| Tampilan website | `appsscript/app.html` di GitHub, diambil oleh skrip dan disimpan di cache selama 6 jam |
| Input (buku kas, jajanan, gaji, pengaturan, pengguna) | Tab `DB` di Google Sheet |
| Data laporan sheet | Tab `sheet_harian`, `sheet_kategori`, `sheet_kanal`, `sheet_jajanan`, `sheet_gaji` |
| Login | Nama + PIN, diperiksa di server. Data tidak dikirim ke browser sebelum login berhasil. |

- Data dari perangkat lain muncul otomatis paling lambat 1 menit, atau tekan **↻ Muat ulang** di Pengaturan.
- Setelah tampilan di GitHub diperbarui, jalankan fungsi **`perbaruiTampilan`** di editor Apps Script agar langsung dipakai. Tanpa itu, tampilan baru muncul paling lambat 6 jam kemudian.
- Jika mengubah `Code.gs`, buat versi baru: **Terapkan → Kelola deployment → Edit → Versi baru**. Link tetap sama.
- Lupa PIN admin: hapus baris `data/pengaturan/akun/…` di tab `DB`. Jika tidak ada pengguna tersisa, login otomatis mati dan Anda bisa membuat admin baru.
