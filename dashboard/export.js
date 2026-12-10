(function(){
  const LK = window.LK;
  LK.expMsg = null;
  const pesan = (t, ok) => { LK.expMsg = t ? [t, ok] : null; dash.draw('exp-pesan'); };
  dash.draw('exp-pesan', el => { const m = LK.expMsg; el.hidden = !m; el.textContent = m ? m[0] : ''; el.className = 'kas-msg ' + (m && m[1] ? 'ok' : 'bad'); });

  const D = id => { const s = dash.data(id); return { ok: s.status === 'ok', rows: s.status === 'ok' && Array.isArray(s.data) ? s.data : [] }; };
  const cab = () => LK.cab(), per = () => LK.per();
  const perLabel = () => per() === 'Setahun' ? 'Setahun 2026' : per() === 'Kustom' ? LK.rentangLabel() : LK.NAMA[per()] + ' 2026';
  const inCab = r => cab() === 'Semua' || r.cabang === cab();
  const rp = v => LK.rp(Number(v) || 0), pc = v => LK.pct(Number(v) || 0), tg = v => LK.tgl(v), tx = v => v === null || v === undefined ? '' : String(v);
  const gjPer = () => {
    const rows = D('gaji_periode').rows.filter(r => r.cabang === cab());
    const r = rows.find(x => x.periode === LK.gjPeriode) || rows[rows.length - 1];
    return r ? r.periode : null;
  };

  // Laporan yang bisa diekspor: kolom [judul, field, format, angka?]
  const R = {
    cabang: () => ({ src: ['per_cabang'], judul: 'Perbandingan cabang', sub: perLabel(),
      cols: [['Cabang', 'cabang', tx], ['Pendapatan', 'pendapatan', rp, 1], ['Pengeluaran', 'pengeluaran', rp, 1], ['Profit', 'profit', rp, 1], ['Margin (%)', 'margin', pc, 1], ['Laba jajanan', 'laba_jajanan', rp, 1], ['Gaji dibayar', 'gaji_dibayar', rp, 1], ['Saldo kas', 'saldo_kas', rp, 1]],
      rows: D('per_cabang').rows.filter(r => r.periode === per()) }),
    bulanan: () => ({ src: ['ringkasan'], judul: 'Rekap per bulan', sub: LK.cabLabel(cab()),
      cols: [['Bulan', 'periode', tx], ['Pendapatan', 'pendapatan', rp, 1], ['Pengeluaran', 'pengeluaran', rp, 1], ['Profit', 'profit', rp, 1], ['Margin (%)', 'margin', pc, 1], ['Hari buka', 'hari_buka', tx, 1]],
      rows: D('ringkasan').rows.filter(r => r.cabang === cab() && r.periode !== 'Kustom') }),
    harian: () => {
      const by = {}, p = per(), pr = dash.params();
      D('harian_gabungan').rows.filter(r => inCab(r) && (p === 'Setahun' || (p === 'Kustom' ? (r.tanggal >= pr.dari && r.tanggal <= pr.sampai) : LK.BULAN[LK.mon(r.tanggal) - 1] === p)))
        .forEach(r => { by[r.tanggal] = by[r.tanggal] || { tanggal: r.tanggal, pendapatan: 0, pengeluaran: 0 }; by[r.tanggal].pendapatan += r.pendapatan; by[r.tanggal].pengeluaran += r.pengeluaran; });
      const rows = Object.values(by).sort((a, b) => a.tanggal.localeCompare(b.tanggal)).map(r => Object.assign(r, { selisih: r.pendapatan - r.pengeluaran }));
      return { src: ['harian_gabungan'], judul: 'Arus harian', sub: LK.cabLabel(cab()) + ' · ' + perLabel(),
        cols: [['Tanggal', 'tanggal', tg], ['Pendapatan', 'pendapatan', rp, 1], ['Pengeluaran', 'pengeluaran', rp, 1], ['Selisih', 'selisih', rp, 1]], rows };
    },
    kategori: () => ({ src: ['kategori_periode'], judul: 'Rincian pengeluaran', sub: LK.cabLabel(cab()) + ' · ' + perLabel(),
      cols: [['Kategori', 'kategori', tx], ['Jumlah', 'jumlah', rp, 1], ['Porsi (%)', 'persen', pc, 1]],
      rows: D('kategori_periode').rows.filter(r => r.cabang === cab() && r.periode === per()).sort((a, b) => b.jumlah - a.jumlah) }),
    kanal: () => ({ src: ['kanal_periode'], judul: 'Pendapatan per metode bayar', sub: LK.cabLabel(cab()) + ' · ' + perLabel(),
      cols: [['Metode bayar', 'kanal', tx], ['Jumlah', 'jumlah', rp, 1], ['Porsi (%)', 'persen', pc, 1]],
      rows: D('kanal_periode').rows.filter(r => r.cabang === cab() && r.periode === per()).sort((a, b) => b.jumlah - a.jumlah) }),
    kas: () => ({ src: ['buku_kas'], judul: 'Buku kas', sub: LK.cabLabel(cab()),
      cols: [['Tanggal', 'tanggal', tg], ['Cabang', 'cabang', tx], ['Keterangan', 'keterangan', tx], ['Kategori', 'kategori', tx], ['Pemasukan', 'masuk', rp, 1], ['Pengeluaran', 'keluar', rp, 1], ['Saldo', 'saldo', rp, 1]],
      rows: D('buku_kas').rows.filter(inCab) }),
    jj_bulanan: () => ({ src: ['jajanan_bulanan'], judul: 'Jajanan per bulan', sub: LK.cabLabel(cab()),
      cols: [['Bulan', 'periode', tx], ['Pendapatan', 'pendapatan', rp, 1], ['HPP', 'hpp', rp, 1], ['Laba', 'laba', rp, 1], ['Margin (%)', 'margin', pc, 1], ['Bayar jajanan', 'bayar_jajanan', rp, 1]],
      rows: D('jajanan_bulanan').rows.filter(r => r.cabang === cab()) }),
    jj_harian: () => ({ src: ['jajanan_gabungan'], judul: 'Catatan harian jajanan', sub: LK.cabLabel(cab()),
      cols: [['Tanggal', 'tanggal', tg], ['Cabang', 'cabang', tx], ['Pendapatan', 'pendapatan', rp, 1], ['HPP', 'hpp', rp, 1], ['Laba', 'laba', rp, 1], ['Bayar', 'bayar_jajanan', rp, 1], ['Keterangan', 'keterangan', tx], ['Saldo pend.', 'saldo_pendapatan', rp, 1], ['Saldo laba', 'saldo_laba', rp, 1], ['Saldo HPP', 'saldo_hpp', rp, 1]],
      rows: D('jajanan_gabungan').rows.filter(inCab) }),
    gaji: () => { const p = gjPer(); return { src: ['gaji_gabungan', 'gaji_periode'], judul: 'Daftar gaji', sub: LK.cabLabel(cab()) + ' · ' + (p || '-'),
      cols: [['No', 'no', tx, 1], ['Cabang', 'cabang', tx], ['Nama', 'nama', tx], ['Posisi', 'posisi', tx], ['Hari', 'hari_kerja', tx, 1], ['Gaji/hari', 'gaji_harian', rp, 1], ['Gaji pokok', 'gaji_pokok', rp, 1], ['Bonus', 'bonus', rp, 1], ['Denda', 'denda_telat', rp, 1], ['BPJS', 'bpjs', rp, 1], ['Kasbon', 'kasbon', rp, 1], ['Pinjaman', 'pinjaman', rp, 1], ['Diterima', 'total_diterima', rp, 1]],
      rows: D('gaji_gabungan').rows.filter(r => inCab(r) && r.periode === p) }; },
    gaji_posisi: () => { const p = gjPer(); return { src: ['gaji_posisi', 'gaji_periode'], judul: 'Gaji per bagian', sub: LK.cabLabel(cab()) + ' · ' + (p || '-'),
      cols: [['Posisi', 'posisi', tx], ['Karyawan', 'karyawan', tx, 1], ['Total gaji', 'total', rp, 1], ['Porsi (%)', 'persen', pc, 1]],
      rows: D('gaji_posisi').rows.filter(r => r.cabang === cab() && r.periode === p).sort((a, b) => b.total - a.total) }; }
  };
  const TAB = { laporan: ['cabang', 'bulanan', 'harian', 'kategori', 'kanal', 'kas'], jajanan: ['jj_bulanan', 'jj_harian'], gaji: ['gaji', 'gaji_posisi'] };
  const pick = (tab, v) => (v === 'semua' ? TAB[tab] : [v]).map(k => R[k]());
  const ready = specs => specs.every(s => s.src.every(id => D(id).ok));

  // CSV (titik koma, cocok untuk Excel berbahasa Indonesia)
  const csvCell = v => { const s = String(v === null || v === undefined ? '' : v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csvNum = (v, f) => f === pc ? String(Number(v) || 0).replace('.', ',') : String(Number(v) || 0);
  const toCSV = specs => '﻿' + specs.map(s => {
    const head = specs.length > 1 ? [csvCell(s.judul + ' — ' + s.sub)] : [];
    return head.concat([s.cols.map(c => csvCell(c[0])).join(';')], s.rows.map(r => s.cols.map(c => c[3] ? csvNum(r[c[1]], c[2]) : csvCell(c[2] === tg ? r[c[1]] : tx(r[c[1]]))).join(';'))).join('\r\n');
  }).join('\r\n\r\n');

  // PDF sederhana (Helvetica), tanpa pustaka luar
  const enc = s => String(s).replace(/[–—−]/g, '-').replace(/…/g, '...').replace(/÷/g, '/').replace(/·/g, '-').replace(/×/g, 'x').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/↑/g, '^')
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const wOf = (s, sz) => String(s).length * sz * 0.53;
  const NAVY = '0.043 0.165 0.357', MUTED = '0.36 0.42 0.55', LINE = '0.85 0.88 0.94', ZEBRA = '0.96 0.97 0.995', BLACK = '0.05 0.12 0.30';
  function PDF(landscape) {
    const W = landscape ? 842 : 595, H = landscape ? 595 : 842, pages = [];
    let cur = null;
    const api = {
      W, H, M: 36,
      page() { cur = []; pages.push(cur); return api; },
      text(x, y, s, sz, bold, col) { cur.push('BT ' + (col || BLACK) + ' rg /' + (bold ? 'F2' : 'F1') + ' ' + sz + ' Tf ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Td (' + enc(s) + ') Tj ET'); },
      rect(x, y, w, h, col) { cur.push(col + ' rg ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + w.toFixed(1) + ' ' + h.toFixed(1) + ' re f'); },
      line(x1, y1, x2, y2, col, lw) { cur.push((col || LINE) + ' RG ' + (lw || 0.6) + ' w ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' m ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + ' l S'); },
      bytes() {
        const objs = ['', '<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
        const kids = [];
        pages.forEach(p => {
          const content = p.join('\n'), cn = objs.length; objs.push('<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
          const pn = objs.length; objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + cn + ' 0 R >>'); kids.push(pn + ' 0 R');
        });
        objs[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
        let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const off = [0];
        for (let i = 1; i < objs.length; i++) { off[i] = out.length; out += i + ' 0 obj\n' + objs[i] + '\nendobj\n'; }
        const x = out.length;
        out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n' + off.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
        out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF';
        const b = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 0xff; return b;
      }
    };
    return api;
  }
  const judulWeb = () => { const s = dash.data('pengaturan_umum'); return (s.status === 'ok' && s.data[0] && s.data[0].judul) || 'Laporan Keuangan Jembar 2026'; };
  const dicetak = () => 'Dibuat ' + LK.tgl(LK.today());

  function tablesPDF(specs, judulDok) {
    const P = PDF(true), M = P.M, FW = P.W - 2 * M;
    let y = 0, pno = 0;
    const header = () => {
      P.page(); pno++;
      P.rect(0, P.H - 54, P.W, 54, NAVY);
      P.text(M, P.H - 33, judulWeb(), 15, true, '1 1 1');
      P.text(M, P.H - 47, judulDok, 9, false, '0.80 0.86 0.96');
      const r = dicetak() + '  ·  hal. ' + pno; P.text(P.W - M - wOf(r, 8), P.H - 47, r, 8, false, '0.80 0.86 0.96');
      y = P.H - 78;
    };
    header();
    specs.forEach(s => {
      const cols = s.cols, sz = 8, rh = 15;
      const need = cols.map(c => Math.max(wOf(c[0], sz) + 10, ...s.rows.slice(0, 400).map(r => wOf(c[2](r[c[1]]), sz) + 10)));
      const minW = cols.map(c => c[3] ? 0 : 50);
      let tot = need.reduce((a, b) => a + b, 0);
      let ws = need.map(w => w);
      if (tot > FW) { const flex = ws.map((w, i) => cols[i][3] ? 0 : w), fsum = flex.reduce((a, b) => a + b, 0), over = tot - FW; ws = ws.map((w, i) => flex[i] ? Math.max(minW[i], w - over * flex[i] / fsum) : w); tot = ws.reduce((a, b) => a + b, 0); if (tot > FW) ws = ws.map(w => w * FW / tot); }
      else ws = ws.map(w => w * FW / tot);
      const fit = (t, w) => { t = String(t); if (wOf(t, sz) <= w - 8) return t; const n = Math.max(1, Math.floor((w - 8) / (sz * 0.53)) - 1); return t.slice(0, n) + '…'; };
      const thead = () => {
        P.rect(M, y - 4, FW, rh, '0.93 0.95 0.99');
        let x = M; cols.forEach((c, i) => { const t = fit(c[0], ws[i]); P.text(c[3] ? x + ws[i] - 4 - wOf(t, sz) : x + 4, y, t, sz, true, '0.18 0.31 0.66'); x += ws[i]; });
        y -= rh;
      };
      if (y < M + 80) header();
      P.text(M, y, s.judul, 13, true, NAVY); y -= 14;
      P.text(M, y, s.sub + '  ·  ' + s.rows.length + ' baris', 8.5, false, MUTED); y -= 16;
      thead();
      if (!s.rows.length) { P.text(M + 4, y, 'Tidak ada data.', sz, false, MUTED); y -= rh; }
      s.rows.forEach((r, ri) => {
        if (y < M + 10) { header(); P.text(M, y, s.judul + ' (lanjutan)', 10, true, NAVY); y -= 16; thead(); }
        if (ri % 2) P.rect(M, y - 4, FW, rh, ZEBRA);
        const bold = (s.judul === 'Rekap per bulan' && r.periode === 'Setahun') || (s.judul === 'Perbandingan cabang' && r.cabang === 'Semua');
        let x = M; cols.forEach((c, i) => { const t = fit(c[2](r[c[1]]), ws[i]); P.text(c[3] ? x + ws[i] - 4 - wOf(t, sz) : x + 4, y, t, sz, bold, BLACK); x += ws[i]; });
        y -= rh;
      });
      P.line(M, y + rh - 4, M + FW, y + rh - 4);
      y -= 18;
    });
    return P.bytes();
  }

  function slipPDF(rows, calc) {
    const P = PDF(false), M = P.M, FW = P.W - 2 * M, BH = (P.H - 3 * M) / 2;
    rows.forEach((r, i) => {
      if (i % 2 === 0) P.page();
      const top = P.H - M - (i % 2) * (BH + M), c = calc.find(x => x.id === r.id) || {};
      P.rect(M, top - 6, FW, 6, NAVY);
      P.line(M, top - BH, M + FW, top - BH); P.line(M, top - 6, M, top - BH); P.line(M + FW, top - 6, M + FW, top - BH);
      let y = top - 30;
      P.text(M + 16, y, 'SLIP GAJI', 14, true, NAVY); const cb = r.cabang || ''; P.text(M + FW - 16 - wOf(cb, 10), y, cb, 10, true, NAVY); y -= 22;
      [['Nama', r.nama], ['Posisi', r.posisi], ['Periode', r.periode], ['Tgl bayar', LK.tgl(r.tgl_bayar)], ['Hari kerja', String(r.hari_kerja)]].forEach(([k, v]) => { P.text(M + 16, y, k, 9, false, MUTED); P.text(M + 90, y, ': ' + v, 9, true); y -= 13; });
      y -= 6; P.line(M + 16, y + 8, M + FW - 16, y + 8);
      const colL = M + 16, colR = M + FW / 2 + 8, half = FW / 2 - 24;
      const line2 = (x, yy, k, v, b) => { P.text(x, yy, k, 9, b, b ? NAVY : BLACK); P.text(x + half - wOf(v, 9), yy, v, 9, b, b ? NAVY : BLACK); };
      let yl = y - 6, yr = y - 6;
      P.text(colL, yl, 'PENDAPATAN', 9, true, NAVY); P.text(colR, yr, 'POTONGAN', 9, true, NAVY); yl -= 15; yr -= 15;
      line2(colL, yl, 'Gaji (' + r.hari_kerja + ' x ' + LK.rp(r.gaji_harian) + ')', LK.rp(r.gaji_pokok)); yl -= 13;
      line2(colL, yl, 'Bonus', LK.rp(r.bonus)); yl -= 13;
      [['Denda telat', r.denda_telat], ['BPJS', r.bpjs], ['Kasbon', r.kasbon], ['Pinjaman', r.pinjaman]].forEach(([k, v]) => { line2(colR, yr, k, LK.rp(v)); yr -= 13; });
      const yb = Math.min(yl, yr) - 4;
      P.line(colL, yb + 9, colL + half, yb + 9); P.line(colR, yb + 9, colR + half, yb + 9);
      line2(colL, yb - 2, 'Jumlah', LK.rp(c.jumlah_pendapatan || 0), true); line2(colR, yb - 2, 'Jumlah', LK.rp(c.jumlah_potongan || 0), true);
      const yn = yb - 30;
      P.rect(M + 16, yn - 8, FW - 32, 26, '0.86 0.91 0.98');
      P.text(M + 26, yn, 'JUMLAH DITERIMA', 10, true, NAVY); const t = LK.rp(c.diterima || 0); P.text(M + FW - 26 - wOf(t, 13), yn - 1, t, 13, true, NAVY);
      const ys = top - BH + 22;
      P.text(M + 60, ys + 40, 'Penerima', 9, false, MUTED); P.text(M + FW - 160, ys + 40, 'Bagian keuangan', 9, false, MUTED);
      P.line(M + 40, ys, M + 180, ys); P.line(M + FW - 180, ys, M + FW - 40, ys);
      P.text(M + 40, ys - 12, r.nama, 8.5, false, BLACK);
    });
    return P.bytes();
  }

  const nama = s => (s + '').replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  const simpan = async (filename, data) => {
    const dl = await claude.use('downloads');
    if (!dl) { pesan('Unduhan tidak tersedia di tampilan ini. Gunakan Share → Export untuk PDF halaman.', false); return; }
    try { await dl.save({ filename, data }); pesan('File ' + filename + ' siap diunduh.', true); }
    catch (e) { const c = e && e.code; pesan(c === 'declined' ? 'Unduhan dibatalkan.' : c === 'rate_limited' ? 'Masih ada unduhan yang menunggu konfirmasi. Coba lagi sebentar.' : 'File tidak bisa diunduh di sini (' + (c || 'error') + ').', false); }
  };

  document.querySelectorAll('.lk-export').forEach(bar => {
    const tab = bar.dataset.tab, sel = bar.querySelector('select');
    bar.querySelectorAll('button[data-fmt]').forEach(b => b.addEventListener('click', async () => {
      const fmt = b.dataset.fmt, stamp = LK.today();
      if (tab === 'slip') {
        const s = D('gaji_gabungan'), c = D('slip_gaji'), p = gjPer();
        if (!s.ok || !c.ok) { pesan('Data gaji masih dimuat. Coba lagi sebentar.', false); return; }
        const rows = s.rows.filter(r => inCab(r) && r.periode === p && (LK.slipId === 'all' || !LK.slipId || r.id === LK.slipId));
        if (!rows.length) { pesan('Belum ada slip untuk diekspor.', false); return; }
        if (fmt === 'csv') { const spec = Object.assign(R.gaji(), { rows }); await simpan(nama('Slip gaji ' + cab() + ' ' + p) + '.csv', toCSV([spec])); }
        else await simpan(nama('Slip gaji ' + cab() + ' ' + p) + '.pdf', slipPDF(rows, c.rows));
        return;
      }
      const specs = pick(tab, sel ? sel.value : 'semua');
      if (!ready(specs)) { pesan('Data masih dimuat. Coba lagi sebentar.', false); return; }
      const label = sel && sel.value !== 'semua' ? specs[0].judul : ({ laporan: 'Laporan keuangan', jajanan: 'Laporan jajanan', gaji: 'Laporan gaji' })[tab];
      const fn = nama(label + ' ' + LK.cabLabel(cab()) + ' ' + stamp);
      if (fmt === 'csv') await simpan(fn + '.csv', toCSV(specs));
      else await simpan(fn + '.pdf', tablesPDF(specs, label + ' · ' + LK.cabLabel(cab()) + (tab === 'laporan' ? ' · ' + perLabel() : '')));
    }));
  });

  LK._exp = { toCSV, tablesPDF, slipPDF, R };
})();
