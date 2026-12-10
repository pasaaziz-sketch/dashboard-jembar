// Perhitungan bersama untuk semua cabang.
const CAB_DEF = ['Saung Jembar Cihaurbeuti', 'Kampung Jembar', 'Saung Jembar', 'Pepes Jembar', 'Saung Jembar Gn. Cupu'];
const CAB_SHEET = 'Saung Jembar Cihaurbeuti';
const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const rentang = () => { const p = dash.params(); return p.periode === 'Kustom' && /^\d{4}-\d{2}-\d{2}$/.test(p.dari || '') && /^\d{4}-\d{2}-\d{2}$/.test(p.sampai || '') && p.dari <= p.sampai ? [p.dari, p.sampai] : null; };
const bulanPenuh = (no, K) => { const m = String(no).padStart(2, '0'); const akhir = String(new Date(Date.UTC(2026, no, 0)).getUTCDate()).padStart(2, '0'); return ('2026-' + m + '-01') >= K[0] && ('2026-' + m + '-' + akhir) <= K[1]; };

dash.calc('daftar_cabang', {
  inputs: ['cabang_list'],
  title: 'Daftar cabang',
  description: 'Cabang yang aktif menurut menu Pengaturan, urut sesuai nomor urut. Jika belum diatur, memakai lima cabang awal.',
  fn: (cabang_list) => {
    const aktif = cabang_list.filter(c => c.nama && c.aktif !== false)
      .sort((a, b) => (Number(a.urut) || 0) - (Number(b.urut) || 0) || String(a.nama).localeCompare(String(b.nama)));
    const nama = aktif.length ? aktif.map(c => c.nama) : CAB_DEF;
    return nama.map((n, i) => ({ nama: n, urut: i + 1 }));
  }
});

dash.calc('buku_kas', {
  inputs: ['transaksi', 'kas_saldo', 'kas_setting', 'daftar_cabang'],
  title: 'Buku kas semua cabang dengan saldo berjalan',
  description: 'Transaksi kas yang diinput, per cabang, diurutkan per tanggal. Saldo = saldo awal cabang + pemasukan − pengeluaran sampai baris itu.',
  fn: (transaksi, kas_saldo, kas_setting, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const N = v => Number(v) || 0;
    const run = {}; CAB.forEach(c => { run[c] = 0; });
    if (N((kas_setting[0] || {}).saldo_awal)) run[CAB_SHEET] = N(kas_setting[0].saldo_awal);
    kas_saldo.forEach(s => { if (s.cabang) run[s.cabang] = N(s.saldo_awal); });
    return transaksi.map(r => Object.assign({}, r, { cabang: r.cabang || CAB_SHEET }))
      .sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)) || String(a.dibuat).localeCompare(String(b.dibuat)))
      .map(r => {
        const j = N(r.jumlah), masuk = r.jenis === 'Pemasukan' ? j : 0, keluar = r.jenis === 'Pengeluaran' ? j : 0;
        run[r.cabang] = (run[r.cabang] || 0) + masuk - keluar;
        return { id: r.id, cabang: r.cabang, tanggal: r.tanggal, jenis: r.jenis, kategori: r.kategori || '', keterangan: r.keterangan || '', masuk, keluar, saldo: run[r.cabang] };
      });
  }
});

dash.calc('kas_ringkas', {
  inputs: ['buku_kas', 'kas_saldo', 'kas_setting', 'daftar_cabang'],
  title: 'Ringkasan saldo kas per cabang',
  description: 'Saldo awal, total pemasukan, total pengeluaran dan saldo kas sekarang tiap cabang, dan jumlah semua cabang.',
  fn: (buku_kas, kas_saldo, kas_setting, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const N = v => Number(v) || 0;
    const awal = {}; CAB.forEach(c => { awal[c] = 0; });
    if (N((kas_setting[0] || {}).saldo_awal)) awal[CAB_SHEET] = N(kas_setting[0].saldo_awal);
    kas_saldo.forEach(s => { if (s.cabang) awal[s.cabang] = N(s.saldo_awal); });
    const one = (cabang, rows, a) => {
      const m = rows.reduce((x, r) => x + r.masuk, 0), k = rows.reduce((x, r) => x + r.keluar, 0);
      return { cabang, saldo_awal: a, total_masuk: m, total_keluar: k, saldo_akhir: a + m - k, jumlah_transaksi: rows.length };
    };
    const out = CAB.map(c => one(c, buku_kas.filter(r => r.cabang === c), awal[c] || 0));
    out.unshift(one('Semua', buku_kas, out.reduce((x, r) => x + r.saldo_awal, 0)));
    return out;
  }
});

dash.calc('harian_gabungan', {
  inputs: ['harian', 'buku_kas'],
  title: 'Penjualan harian per cabang',
  description: 'Pendapatan dan pengeluaran per hari: Saung Jembar Cihaurbeuti dari sheet, ditambah buku kas tiap cabang (pemasukan tanpa Tambahan Kas, pengeluaran tanpa Setoran Pemilik).',
  fn: (harian, buku_kas) => {
    const N = v => Number(v) || 0;
    const rows = harian.map(r => ({ cabang: CAB_SHEET, tanggal: r.tanggal, pendapatan: N(r.pendapatan), pengeluaran: N(r.pengeluaran), sumber: 'Sheet' }));
    const agg = {};
    buku_kas.forEach(r => {
      const k = r.cabang + '|' + r.tanggal;
      agg[k] = agg[k] || { cabang: r.cabang, tanggal: r.tanggal, pendapatan: 0, pengeluaran: 0, sumber: 'Buku kas' };
      if (r.kategori !== 'Tambahan Kas') agg[k].pendapatan += r.masuk;
      if (r.kategori !== 'Setoran Pemilik') agg[k].pengeluaran += r.keluar;
    });
    return rows.concat(Object.values(agg)).sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)));
  }
});

dash.calc('ringkasan', {
  inputs: ['harian_gabungan', 'daftar_cabang'],
  title: 'Ringkasan per bulan dan cabang',
  description: 'Pendapatan, pengeluaran, profit dan margin per bulan dan setahun, untuk tiap cabang dan semua cabang.',
  fn: (harian_gabungan, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const r1 = x => Math.round(x * 10) / 10;
    const out = [];
    ['Semua'].concat(CAB).forEach(cabang => {
      const rows = cabang === 'Semua' ? harian_gabungan : harian_gabungan.filter(r => r.cabang === cabang);
      const make = (periode, no, d, prev) => {
        const byDay = {};
        d.forEach(r => { byDay[r.tanggal] = byDay[r.tanggal] || [0, 0]; byDay[r.tanggal][0] += r.pendapatan; byDay[r.tanggal][1] += r.pengeluaran; });
        const days = Object.keys(byDay).sort();
        const p = d.reduce((a, r) => a + r.pendapatan, 0), o = d.reduce((a, r) => a + r.pengeluaran, 0);
        const buka = days.filter(t => byDay[t][0] > 0 || byDay[t][1] > 0).length;
        return { cabang, periode, no, pendapatan: p, pengeluaran: o, profit: p - o, margin: p ? r1((p - o) / p * 100) : 0, hari_buka: buka,
          rata_harian: buka ? Math.round(p / buka) : 0,
          pend_vs_lalu: prev && prev.pendapatan ? r1((p / prev.pendapatan - 1) * 100) : null,
          prof_vs_lalu: prev && prev.profit ? r1(((p - o) - prev.profit) / Math.abs(prev.profit) * 100) : null,
          tgl_akhir: days.length ? days[days.length - 1] : null };
      };
      let prev = null;
      for (let m = 1; m <= 12; m++) {
        const d = rows.filter(r => Number(String(r.tanggal).slice(5, 7)) === m);
        if (!d.length) continue;
        const row = make(BLN[m - 1], m, d, prev); out.push(row); prev = row;
      }
      out.push(make('Setahun', 0, rows, null));
      const K = rentang();
      if (K) out.push(make('Kustom', 13, rows.filter(r => r.tanggal >= K[0] && r.tanggal <= K[1]), null));
    });
    return out;
  }
});

dash.calc('kategori_periode', {
  inputs: ['kategori', 'buku_kas', 'daftar_cabang'],
  title: 'Pengeluaran per kategori, cabang dan periode',
  description: 'Pengeluaran per kategori: buku kas sheet Cihaurbeuti ditambah pengeluaran buku kas yang diinput tiap cabang, per bulan dan setahun, dengan porsinya.',
  fn: (kategori, buku_kas, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const items = kategori.map(r => ({ cabang: CAB_SHEET, no: Number(r.no_bulan), kategori: r.kategori, jumlah: Number(r.jumlah) || 0 }));
    buku_kas.filter(r => r.keluar > 0).forEach(r => items.push({ cabang: r.cabang, no: Number(String(r.tanggal).slice(5, 7)), kategori: r.kategori === 'Pengeluaran Lain-lain' || !r.kategori ? 'Lain-lain' : r.kategori, jumlah: r.keluar, tgl: r.tanggal }));
    const out = [];
    ['Semua'].concat(CAB).forEach(cabang => {
      const ci = cabang === 'Semua' ? items : items.filter(x => x.cabang === cabang);
      const K = rentang();
      BLN.concat(['Setahun'], K ? ['Kustom'] : []).forEach((p, i) => {
        const d = p === 'Setahun' ? ci : p === 'Kustom' ? ci.filter(x => x.tgl ? (x.tgl >= K[0] && x.tgl <= K[1]) : bulanPenuh(x.no, K)) : ci.filter(x => x.no === i + 1);
        const by = {}; d.forEach(x => { by[x.kategori] = (by[x.kategori] || 0) + x.jumlah; });
        const tot = Object.values(by).reduce((a, b) => a + b, 0);
        Object.keys(by).forEach(k => out.push({ cabang, periode: p, kategori: k, jumlah: by[k], persen: tot ? Math.round(by[k] / tot * 1000) / 10 : 0 }));
      });
    });
    return out;
  }
});

dash.calc('kanal_periode', {
  inputs: ['kanal', 'buku_kas', 'daftar_cabang'],
  title: 'Pendapatan per metode bayar, cabang dan periode',
  description: 'Setoran per metode bayar dari sheet Cihaurbeuti ditambah pemasukan buku kas tiap cabang (Tunai, Non Tunai, Wedding, Lain-lain; Tambahan Kas tidak dihitung), dengan porsinya.',
  fn: (kanal, buku_kas, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const map = { 'Pendapatan Tunai': 'Tunai', 'Pendapatan Non Tunai (QR/Debit/Transfer)': 'Non Tunai', 'Pendapatan Wedding': 'Wedding' };
    const items = kanal.map(r => ({ cabang: CAB_SHEET, no: Number(r.no_bulan), kanal: r.kanal, jumlah: Number(r.jumlah) || 0 }));
    buku_kas.filter(r => r.masuk > 0 && r.kategori !== 'Tambahan Kas').forEach(r => items.push({ cabang: r.cabang, no: Number(String(r.tanggal).slice(5, 7)), kanal: map[r.kategori] || 'Lain-lain', jumlah: r.masuk, tgl: r.tanggal }));
    const out = [];
    ['Semua'].concat(CAB).forEach(cabang => {
      const ci = cabang === 'Semua' ? items : items.filter(x => x.cabang === cabang);
      const K = rentang();
      BLN.concat(['Setahun'], K ? ['Kustom'] : []).forEach((p, i) => {
        const d = p === 'Setahun' ? ci : p === 'Kustom' ? ci.filter(x => x.tgl ? (x.tgl >= K[0] && x.tgl <= K[1]) : bulanPenuh(x.no, K)) : ci.filter(x => x.no === i + 1);
        const by = {}; d.forEach(x => { by[x.kanal] = (by[x.kanal] || 0) + x.jumlah; });
        const tot = Object.values(by).reduce((a, b) => a + b, 0);
        Object.keys(by).forEach(k => out.push({ cabang, periode: p, kanal: k, jumlah: by[k], persen: tot ? Math.round(by[k] / tot * 1000) / 10 : 0 }));
      });
    });
    return out;
  }
});

dash.calc('jajanan_gabungan', {
  inputs: ['jajanan', 'jajanan_input', 'jajanan_koreksi', 'daftar_cabang'],
  title: 'Catatan jajanan semua cabang',
  description: 'Jajanan dari sheet Cihaurbeuti (dengan koreksi di halaman ini) ditambah input tiap cabang. Laba = pendapatan − HPP. Saldo per cabang: pendapatan += pendapatan − bayar; laba += laba (+ penyesuaian); HPP += HPP − bayar (+ penyesuaian). Cihaurbeuti mulai dari saldo awal sheet, cabang lain dari nol.',
  fn: (jajanan, jajanan_input, jajanan_koreksi, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const N = v => Number(v) || 0;
    const kor = {}; jajanan_koreksi.forEach(k => { kor[k.id] = k; });
    const rows = jajanan.map(r => {
      const id = 'sheet-' + r.tanggal, k = kor[id], s = k || r;
      return { id, cabang: CAB_SHEET, tanggal: k && k.tanggal ? k.tanggal : r.tanggal, sumber: k ? 'Sheet (dikoreksi)' : 'Sheet', pendapatan: N(s.pendapatan), hpp: N(s.hpp), bayar_jajanan: N(s.bayar_jajanan),
        keterangan: (k ? k.keterangan : r.keterangan) || '', pl: N(r.penyesuaian_laba), ph: N(r.penyesuaian_hpp), dibuat: '' };
    });
    jajanan_input.forEach(r => rows.push({ id: r.id, cabang: r.cabang || CAB_SHEET, tanggal: r.tanggal, sumber: 'Input', pendapatan: N(r.pendapatan), hpp: N(r.hpp), bayar_jajanan: N(r.bayar_jajanan),
      keterangan: r.keterangan || '', pl: 0, ph: 0, dibuat: String(r.dibuat || '') }));
    const isS = r => r.sumber !== 'Input';
    rows.sort((a, b) => String(a.tanggal).localeCompare(String(b.tanggal)) || (isS(a) === isS(b) ? a.dibuat.localeCompare(b.dibuat) : (isS(a) ? -1 : 1)));
    const st = {}; CAB.forEach(c => { st[c] = [0, 0, 0]; });
    const f = jajanan[0];
    if (f) st[CAB_SHEET] = [N(f.saldo_pendapatan) - N(f.pendapatan) + N(f.bayar_jajanan), N(f.saldo_laba) - (N(f.pendapatan) - N(f.hpp)) - N(f.penyesuaian_laba), N(f.saldo_hpp) - N(f.hpp) + N(f.bayar_jajanan) - N(f.penyesuaian_hpp)];
    return rows.map(r => {
      const s = st[r.cabang] = st[r.cabang] || [0, 0, 0], laba = r.pendapatan - r.hpp;
      s[0] += r.pendapatan - r.bayar_jajanan; s[1] += laba + r.pl; s[2] += r.hpp - r.bayar_jajanan + r.ph;
      return { id: r.id, cabang: r.cabang, tanggal: r.tanggal, sumber: r.sumber, pendapatan: r.pendapatan, hpp: r.hpp, laba, bayar_jajanan: r.bayar_jajanan, keterangan: r.keterangan,
        saldo_pendapatan: s[0], saldo_laba: s[1], saldo_hpp: s[2], dibuat: r.dibuat };
    });
  }
});

dash.calc('jajanan_bulanan', {
  inputs: ['jajanan_gabungan', 'daftar_cabang'],
  title: 'Jajanan per bulan dan cabang',
  description: 'Pendapatan, HPP, laba, margin dan bayar jajanan per bulan dan setahun, untuk tiap cabang dan semua cabang.',
  fn: (jajanan_gabungan, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const out = [];
    ['Semua'].concat(CAB).forEach(cabang => {
      const rows = cabang === 'Semua' ? jajanan_gabungan : jajanan_gabungan.filter(r => r.cabang === cabang);
      const make = (periode, no, d) => {
        const s = f => d.reduce((a, r) => a + r[f], 0), p = s('pendapatan'), h = s('hpp');
        return { cabang, periode, no, pendapatan: p, hpp: h, laba: p - h, margin: p ? Math.round((p - h) / p * 1000) / 10 : 0, bayar_jajanan: s('bayar_jajanan') };
      };
      for (let m = 1; m <= 12; m++) { const d = rows.filter(r => Number(String(r.tanggal).slice(5, 7)) === m); if (d.length) out.push(make(BLN[m - 1], m, d)); }
      out.push(make('Setahun', 0, rows));
    });
    return out;
  }
});

dash.calc('jajanan_saldo', {
  inputs: ['jajanan_gabungan', 'daftar_cabang'],
  title: 'Saldo jajanan per cabang',
  description: 'Saldo pendapatan, laba dan HPP jajanan terakhir tiap cabang; untuk semua cabang dijumlahkan.',
  fn: (jajanan_gabungan, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const out = CAB.map(cabang => {
      const d = jajanan_gabungan.filter(r => r.cabang === cabang), l = d[d.length - 1];
      return { cabang, tanggal_akhir: l ? l.tanggal : null, saldo_pendapatan: l ? l.saldo_pendapatan : 0, saldo_laba: l ? l.saldo_laba : 0, saldo_hpp: l ? l.saldo_hpp : 0 };
    });
    const t = f => out.reduce((a, r) => a + r[f], 0);
    out.unshift({ cabang: 'Semua', tanggal_akhir: out.map(r => r.tanggal_akhir).filter(Boolean).sort().pop() || null, saldo_pendapatan: t('saldo_pendapatan'), saldo_laba: t('saldo_laba'), saldo_hpp: t('saldo_hpp') });
    return out;
  }
});

dash.calc('gaji_gabungan', {
  inputs: ['daftar_gaji', 'gaji_input', 'gaji_koreksi'],
  title: 'Daftar gaji semua cabang',
  description: 'Gaji dari sheet Cihaurbeuti (dengan koreksi) ditambah gaji yang diinput tiap cabang. Gaji pokok = hari × gaji/hari; potongan = BPJS + kasbon + pinjaman; diterima = gaji pokok + bonus − denda − potongan.',
  fn: (daftar_gaji, gaji_input, gaji_koreksi) => {
    const N = v => Number(v) || 0;
    const kor = {}; gaji_koreksi.forEach(k => { kor[k.id] = k; });
    const calc = (base, src) => {
      const pokok = N(src.hari_kerja) * N(src.gaji_harian), bpjs = N(src.bpjs), kasbon = N(src.kasbon), pinjaman = N(src.pinjaman) + N(src.potongan_lain);
      return Object.assign(base, { nama: src.nama, posisi: src.posisi, hari_kerja: N(src.hari_kerja), gaji_harian: N(src.gaji_harian), gaji_pokok: pokok, bonus: N(src.bonus), denda_telat: N(src.denda_telat),
        bpjs, kasbon, pinjaman, total_diterima: pokok + N(src.bonus) - N(src.denda_telat) - bpjs - kasbon - pinjaman });
    };
    const rows = daftar_gaji.map(r => {
      const id = 'sheet-' + r.no, k = kor[id];
      const base = { id, cabang: CAB_SHEET, periode: r.periode, tgl_bayar: r.tgl_bayar, sumber: k ? 'Sheet (dikoreksi)' : 'Sheet', dibuat: '' };
      if (k) return calc(base, k);
      return Object.assign(base, { nama: r.nama, posisi: r.posisi, hari_kerja: N(r.hari_kerja), gaji_harian: N(r.gaji_harian), gaji_pokok: N(r.gaji_pokok), bonus: N(r.bonus), denda_telat: N(r.denda_telat),
        bpjs: 0, kasbon: 0, pinjaman: N(r.potongan_lain), total_diterima: N(r.total_diterima) });
    });
    gaji_input.slice().sort((a, b) => String(a.dibuat).localeCompare(String(b.dibuat)))
      .forEach(r => rows.push(calc({ id: r.id, cabang: r.cabang || CAB_SHEET, periode: r.periode, tgl_bayar: r.tgl_bayar, sumber: 'Input', dibuat: String(r.dibuat || '') }, r)));
    const no = {};
    rows.forEach(r => { const k = r.cabang + '|' + r.periode; no[k] = (no[k] || 0) + 1; r.no = no[k]; });
    return rows;
  }
});

dash.calc('gaji_periode', {
  inputs: ['gaji_gabungan'],
  title: 'Ringkasan gaji per periode dan cabang',
  description: 'Total gaji, jumlah karyawan yang dibayar dan rata-rata per karyawan untuk tiap periode gaji, per cabang dan semua cabang.',
  fn: (gaji_gabungan) => {
    const by = {};
    const add = (cabang, r) => {
      const k = cabang + '|' + r.periode;
      const p = by[k] = by[k] || { cabang, periode: r.periode, tgl_bayar: r.tgl_bayar, total_gaji: 0, karyawan_dibayar: 0, jumlah_karyawan: 0 };
      p.total_gaji += r.total_diterima; p.jumlah_karyawan += 1; if (r.total_diterima > 0) p.karyawan_dibayar += 1;
      if (String(r.tgl_bayar) > String(p.tgl_bayar)) p.tgl_bayar = r.tgl_bayar;
    };
    gaji_gabungan.forEach(r => { add('Semua', r); add(r.cabang, r); });
    return Object.values(by).map(p => Object.assign(p, { rata_rata: p.karyawan_dibayar ? Math.round(p.total_gaji / p.karyawan_dibayar) : 0 }))
      .sort((a, b) => String(a.tgl_bayar).localeCompare(String(b.tgl_bayar)));
  }
});

dash.calc('gaji_posisi', {
  inputs: ['gaji_gabungan'],
  title: 'Gaji per bagian',
  description: 'Jumlah karyawan dan total gaji per posisi, tiap periode dan cabang, beserta porsinya.',
  fn: (gaji_gabungan) => {
    const by = {}, tot = {};
    const add = (cabang, r) => {
      const g = cabang + '|' + r.periode, k = g + '|' + (r.posisi || '-');
      by[k] = by[k] || { cabang, periode: r.periode, posisi: r.posisi || '-', karyawan: 0, total: 0 };
      by[k].karyawan += 1; by[k].total += r.total_diterima; tot[g] = (tot[g] || 0) + r.total_diterima;
    };
    gaji_gabungan.forEach(r => { add('Semua', r); add(r.cabang, r); });
    return Object.values(by).map(r => Object.assign(r, { persen: tot[r.cabang + '|' + r.periode] ? Math.round(r.total / tot[r.cabang + '|' + r.periode] * 1000) / 10 : 0 }));
  }
});

dash.calc('slip_gaji', {
  inputs: ['gaji_gabungan'],
  title: 'Slip gaji per karyawan',
  description: 'Jumlah pendapatan (gaji pokok + bonus), jumlah potongan (denda + BPJS + kasbon + pinjaman) dan gaji diterima tiap karyawan.',
  fn: (gaji_gabungan) => gaji_gabungan.map(r => {
    const jp = r.gaji_pokok + r.bonus, jpot = r.denda_telat + r.bpjs + r.kasbon + r.pinjaman;
    return { id: r.id, cabang: r.cabang, periode: r.periode, nama: r.nama, jumlah_pendapatan: jp, jumlah_potongan: jpot, diterima: jp - jpot };
  })
});

dash.calc('per_cabang', {
  inputs: ['harian_gabungan', 'jajanan_gabungan', 'gaji_gabungan', 'kas_ringkas', 'daftar_cabang'],
  title: 'Perbandingan cabang',
  description: 'Per cabang dan periode: pendapatan, pengeluaran, profit, margin, laba jajanan, gaji dibayar (menurut tanggal bayar) dan saldo kas sekarang; baris Semua adalah jumlahnya.',
  fn: (harian_gabungan, jajanan_gabungan, gaji_gabungan, kas_ringkas, daftar_cabang) => {
    const CAB = daftar_cabang.map(r => r.nama);
    const mon = t => Number(String(t || '').slice(5, 7));
    const out = [];
    const K = rentang();
    BLN.concat(['Setahun'], K ? ['Kustom'] : []).forEach((p, i) => {
      const inP = t => p === 'Setahun' || (p === 'Kustom' ? (String(t) >= K[0] && String(t) <= K[1]) : mon(t) === i + 1);
      const rows = CAB.map(cabang => {
        const h = harian_gabungan.filter(r => r.cabang === cabang && inP(r.tanggal));
        const pend = h.reduce((a, r) => a + r.pendapatan, 0), peng = h.reduce((a, r) => a + r.pengeluaran, 0);
        const lj = jajanan_gabungan.filter(r => r.cabang === cabang && inP(r.tanggal)).reduce((a, r) => a + r.laba, 0);
        const gj = gaji_gabungan.filter(r => r.cabang === cabang && inP(r.tgl_bayar)).reduce((a, r) => a + r.total_diterima, 0);
        const kas = kas_ringkas.find(r => r.cabang === cabang);
        return { cabang, periode: p, pendapatan: pend, pengeluaran: peng, profit: pend - peng, margin: pend ? Math.round((pend - peng) / pend * 1000) / 10 : 0, laba_jajanan: lj, gaji_dibayar: gj, saldo_kas: kas ? kas.saldo_akhir : 0 };
      });
      const t = f => rows.reduce((a, r) => a + r[f], 0), tp = t('pendapatan'), to = t('pengeluaran');
      rows.push({ cabang: 'Semua', periode: p, pendapatan: tp, pengeluaran: to, profit: tp - to, margin: tp ? Math.round((tp - to) / tp * 1000) / 10 : 0, laba_jajanan: t('laba_jajanan'), gaji_dibayar: t('gaji_dibayar'), saldo_kas: t('saldo_kas') });
      rows.forEach(r => out.push(r));
    });
    return out;
  }
});
