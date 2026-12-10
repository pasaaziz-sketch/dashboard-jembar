(function(){
  const LK = window.LK;
  LK.gjPeriode = null; LK.slipId = null; LK.gjMsg = null; LK.gjEdit = null; LK.gjDraft = null;
  const Wc = (c, p) => LK.w('cabang', c) + '&' + LK.w('periode', p);
  const gjCur = () => {
    const s = dash.data('gaji_periode'); if (s.status !== 'ok') return null;
    const c = LK.cab(), rows = s.data.filter(x => x.cabang === c); if (!rows.length) return null;
    let r = rows.find(x => x.periode === LK.gjPeriode);
    if (!r) { r = rows[rows.length - 1]; LK.gjPeriode = r.periode; }
    return r;
  };
  const inCab = r => LK.cab() === 'Semua' || r.cabang === LK.cab();
  LK.gjSet = p => { LK.gjPeriode = p; LK.slipId = null; ['gj-pilih', 'gj-periode', 'gj-tgl', 'gj-total', 'gj-org', 'gj-rata', 'gj-pos', 'gj-tbl', 'slip-pilih', 'slip-isi'].forEach(n => dash.draw(n)); };

  dash.draw('gj-pilih', sel => {
    const s = dash.data('gaji_periode'), c = LK.cab();
    const rows = s.status === 'ok' ? s.data.filter(x => x.cabang === c) : [];
    const cur = gjCur();
    sel.replaceChildren(...(rows.length ? rows.map(r => new Option(r.periode, r.periode)) : [new Option('Belum ada periode', '')]));
    sel.value = cur ? cur.periode : '';
    sel.onchange = () => LK.gjSet(sel.value);
    document.querySelectorAll('#gj-in-periode').forEach(i => { if (!i.value && cur) i.value = cur.periode; });
  });

  const gj = (name, field, fmt) => dash.draw(name, el => {
    const s = dash.data('gaji_periode'); if (!LK.state(el, s.status)) return;
    const r = gjCur(); if (!r) { el.textContent = name === 'gj-periode' ? 'belum ada' : '—'; return; }
    el.replaceChildren(LK.span('gaji_periode', field, Wc(r.cabang, r.periode), fmt(r[field])));
    if (field === 'karyawan_dibayar') el.append(' dari ', LK.span('gaji_periode', 'jumlah_karyawan', Wc(r.cabang, r.periode), String(r.jumlah_karyawan)));
  });
  gj('gj-total', 'total_gaji', LK.rp); gj('gj-org', 'karyawan_dibayar', String); gj('gj-rata', 'rata_rata', LK.rp);
  gj('gj-periode', 'periode', String); gj('gj-tgl', 'tgl_bayar', LK.tgl);

  dash.draw('gj-pos', el => {
    const s = dash.data('gaji_posisi'); if (!LK.state(el, s.status)) return;
    const cur = gjCur(); const rows = cur ? s.data.filter(r => r.cabang === cur.cabang && r.periode === cur.periode).sort((a, b) => b.total - a.total) : [];
    if (!rows.length) { el.textContent = 'Belum ada data gaji untuk cabang ini.'; return; }
    const max = rows[0].total || 1;
    el.replaceChildren(...rows.map(r => {
      const w = Wc(r.cabang, r.periode) + '&' + LK.w('posisi', r.posisi);
      const row = document.createElement('div'); row.className = 'lk-row';
      const n = document.createElement('span'); n.className = 'n'; n.append(r.posisi + ' (', LK.span('gaji_posisi', 'karyawan', w, String(r.karyawan)), ' org)');
      const tr = document.createElement('div'); tr.className = 'lk-track';
      const fill = document.createElement('div'); fill.className = 'lk-fill'; fill.style.width = (r.total / max * 100) + '%'; fill.style.background = LK.col[0]; tr.append(fill);
      const v = document.createElement('span'); v.className = 'v';
      v.append(LK.span('gaji_posisi', 'persen', w, LK.pct(r.persen), 'p'), ' ', LK.span('gaji_posisi', 'total', w, LK.rp(r.total)));
      row.append(n, tr, v); return row;
    }));
  });

  dash.draw('gj-tbl', el => {
    const s = dash.data('gaji_gabungan'), COLS = 15;
    if (s.status === 'loading') { LK.msgRow(el, COLS, 'Memuat…'); return; }
    if (s.status !== 'ok') { LK.msgRow(el, COLS, s.status === 'error' ? 'Gagal memuat daftar gaji.' : '—', 'lk-err'); return; }
    const cur = gjCur(), c = LK.cab();
    const rows = cur ? s.data.filter(r => inCab(r) && r.periode === cur.periode) : [];
    if (!rows.length) { LK.msgRow(el, COLS, 'Belum ada gaji untuk cabang ini. Isi formulir “Input gaji karyawan” di atas.'); return; }
    const KEYS = ['nama', 'posisi', 'hari_kerja', 'gaji_harian', 'bonus', 'denda_telat', 'bpjs', 'kasbon', 'pinjaman'];
    const startEdit = r => { LK.gjEdit = r.id; LK.gjDraft = {}; KEYS.forEach(k => { LK.gjDraft[k] = r[k]; }); dash.draw('gj-tbl'); };
    el.replaceChildren(...rows.map(r => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
      const act = document.createElement('td'); act.style.whiteSpace = 'nowrap';
      if (LK.gjEdit === r.id && LK.gjDraft) {
        const d = LK.gjDraft; tr.className = 'sel';
        const pokokTd = document.createElement('td'), totTd = document.createElement('td'); totTd.style.fontWeight = 'var(--cds-font-weight-medium)';
        const recalc = () => { const p = LK.num(d.hari_kerja) * LK.num(d.gaji_harian); const t = p + LK.num(d.bonus) - LK.num(d.denda_telat) - LK.num(d.bpjs) - LK.num(d.kasbon) - LK.num(d.pinjaman); pokokTd.textContent = LK.rp(p); totTd.textContent = LK.rp(t); totTd.className = t < 0 ? 'out' : ''; };
        const save = async () => {
          const data = { nama: String(d.nama || '').trim().toUpperCase(), posisi: String(d.posisi || '').trim().toUpperCase(), hari_kerja: LK.num(d.hari_kerja), gaji_harian: LK.num(d.gaji_harian),
            bonus: LK.num(d.bonus), denda_telat: LK.num(d.denda_telat), bpjs: LK.num(d.bpjs), kasbon: LK.num(d.kasbon), pinjaman: LK.num(d.pinjaman) };
          if (!data.nama || !data.posisi) { LK.gjMsg = ['Nama dan posisi tidak boleh kosong.', false]; dash.draw('gj-pesan'); return; }
          try {
            const db = await claude.use('db');
            if (r.sumber === 'Input') await db.doc('data/gaji/input/' + r.id).set(Object.assign(data, { cabang: r.cabang, periode: r.periode, tgl_bayar: r.tgl_bayar, dibuat: r.dibuat || new Date().toISOString() }));
            else await db.doc('data/gaji/koreksi/' + r.id).set(Object.assign(data, { diubah: new Date().toISOString() }));
            LK.gjEdit = null; LK.gjDraft = null; LK.gjMsg = ['Perubahan gaji ' + data.nama + ' disimpan.', true];
          } catch (e) { LK.gjMsg = ['Tidak tersimpan. Hanya editor dashboard ini yang bisa mengubah gaji.', false]; }
          dash.draw('gj-pesan'); dash.draw('gj-tbl');
        };
        const inp = (key, kind) => {
          const td = document.createElement('td'); const i = document.createElement('input'); i.className = 'kas-in jj-cell';
          if (kind === 'text') { i.type = 'text'; i.value = d[key] || ''; i.maxLength = 60; td.className = 'ket'; if (key === 'posisi') i.setAttribute('list', 'gj-posisi-list'); }
          else if (kind === 'int') { i.type = 'number'; i.min = '0'; i.max = '31'; i.value = d[key] || 0; i.style.minWidth = '4rem'; }
          else { i.type = 'text'; i.inputMode = 'numeric'; i.value = LK.fmtN(d[key]); }
          i.setAttribute('aria-label', key);
          i.addEventListener('input', () => { d[key] = kind === 'text' ? i.value : LK.num(i.value); recalc(); });
          if (kind === 'rp') i.addEventListener('blur', () => { i.value = LK.fmtN(d[key]); });
          i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); save(); } if (ev.key === 'Escape') { LK.gjEdit = null; dash.draw('gj-tbl'); } });
          td.append(i); return td;
        };
        LK.td(tr, String(r.no)); if (c === 'Semua') LK.td(tr, r.cabang, 'ket');
        tr.append(inp('nama', 'text'), inp('posisi', 'text'), inp('hari_kerja', 'int'), inp('gaji_harian', 'rp'), pokokTd, inp('bonus', 'rp'), inp('denda_telat', 'rp'), inp('bpjs', 'rp'), inp('kasbon', 'rp'), inp('pinjaman', 'rp'), totTd);
        recalc(); LK.td(tr, r.sumber);
        act.append(LK.btn('Simpan', save), ' ', LK.btn('Batal', () => { LK.gjEdit = null; LK.gjDraft = null; dash.draw('gj-tbl'); }));
      } else {
        LK.td(tr, String(r.no)); if (c === 'Semua') LK.td(tr, r.cabang, 'ket');
        LK.td(tr, r.nama, 'ket'); LK.td(tr, r.posisi, 'ket'); LK.td(tr, String(r.hari_kerja)); LK.td(tr, LK.rp(r.gaji_harian)); LK.td(tr, LK.rp(r.gaji_pokok));
        LK.td(tr, r.bonus ? LK.rp(r.bonus) : '–');
        ['denda_telat', 'bpjs', 'kasbon', 'pinjaman'].forEach(k => LK.td(tr, r[k] ? LK.rp(r[k]) : '–', r[k] ? 'out' : ''));
        LK.td(tr, LK.rp(r.total_diterima)).style.fontWeight = 'var(--cds-font-weight-medium)';
        LK.td(tr, r.sumber);
        tr.title = 'Klik dua kali untuk mengedit';
        if (LK.admin) { tr.addEventListener('dblclick', () => startEdit(r)); act.append(LK.btn('Edit', () => startEdit(r)), ' '); }
        act.append(LK.btn('Slip', () => { LK.slipId = r.id; dash.draw('slip-pilih'); dash.draw('slip-isi'); LK.showTab('slip'); }));
        if (LK.admin && r.sumber === 'Input') act.append(' ', LK.btn('Hapus', b => LK.twoStep(b, 'Hapus', async () => {
          b.disabled = true;
          try { const db = await claude.use('db'); await db.doc('data/gaji/input/' + r.id).delete(); LK.gjMsg = ['Gaji ' + r.nama + ' dihapus.', true]; }
          catch (e) { b.disabled = false; LK.gjMsg = ['Tidak bisa menghapus. Hanya editor yang bisa menghapus.', false]; }
          dash.draw('gj-pesan');
        })));
        if (LK.admin && r.sumber === 'Sheet (dikoreksi)') act.append(' ', LK.btn('Kembalikan', b => LK.twoStep(b, 'Kembalikan', async () => {
          b.disabled = true;
          try { const db = await claude.use('db'); await db.doc('data/gaji/koreksi/' + r.id).delete(); LK.gjMsg = ['Gaji ' + r.nama + ' dikembalikan ke angka sheet.', true]; }
          catch (e) { b.disabled = false; LK.gjMsg = ['Tidak bisa mengembalikan. Hanya editor yang bisa mengubah gaji.', false]; }
          dash.draw('gj-pesan');
        })));
      }
      tr.append(act);
      return tr;
    }));
  });

  // Input gaji
  dash.draw('gj-nama-list', dl => {
    const s = dash.data('gaji_gabungan'); const names = s.status === 'ok' ? [...new Set(s.data.filter(inCab).map(r => r.nama))] : [];
    dl.replaceChildren(...names.map(n => { const o = document.createElement('option'); o.value = n; return o; }));
  });
  const formVals = f => { const bpjs = LK.num(f.bpjs.value), kasbon = LK.num(f.kasbon.value), pinjaman = LK.num(f.pinjaman.value);
    return { hari: LK.num(f.hari_kerja.value), rate: LK.num(f.gaji_harian.value), bonus: LK.num(f.bonus.value), denda: LK.num(f.denda_telat.value), bpjs, kasbon, pinjaman, pot: bpjs + kasbon + pinjaman }; };
  dash.draw('gj-preview', el => {
    const f = document.querySelector('#gj-form'); if (!f) { el.textContent = '—'; return; }
    const v = formVals(f.elements);
    el.textContent = LK.rp(v.hari * v.rate + v.bonus - v.denda - v.pot) + '  (' + v.hari + ' hari × ' + LK.rp(v.rate) + (v.bonus ? ' + bonus ' + LK.rp(v.bonus) : '') + (v.denda + v.pot ? ' − potongan ' + LK.rp(v.denda + v.pot) : '') + ')';
  });
  dash.draw('gj-pesan', el => { const m = LK.gjMsg; el.hidden = !m; el.textContent = m ? m[0] : ''; el.className = 'kas-msg ' + (m && m[1] ? 'ok' : 'bad'); });
  document.querySelectorAll('#gj-form').forEach(form => {
    const f = form.elements;
    form.addEventListener('input', () => dash.draw('gj-preview'));
    f.nama.addEventListener('change', () => {
      const s = dash.data('gaji_gabungan'); if (s.status !== 'ok') return;
      const hit = s.data.slice().reverse().find(r => (!f.cabang.value || r.cabang === f.cabang.value) && String(r.nama).toLowerCase() === f.nama.value.trim().toLowerCase());
      if (hit) { f.posisi.value = hit.posisi; f.gaji_harian.value = LK.fmtN(hit.gaji_harian); if (!f.cabang.value) f.cabang.value = hit.cabang; dash.draw('gj-preview'); }
    });
    ['gaji_harian', 'bonus', 'denda_telat', 'bpjs', 'kasbon', 'pinjaman'].forEach(k => f[k].addEventListener('blur', () => { f[k].value = LK.fmtN(LK.num(f[k].value)); }));
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const v = formVals(f);
      const row = { cabang: f.cabang.value, periode: f.periode.value.trim(), tgl_bayar: f.tgl_bayar.value, nama: f.nama.value.trim().toUpperCase(), posisi: f.posisi.value.trim().toUpperCase(),
        hari_kerja: v.hari, gaji_harian: v.rate, bonus: v.bonus, denda_telat: v.denda, bpjs: v.bpjs, kasbon: v.kasbon, pinjaman: v.pinjaman, dibuat: new Date().toISOString() };
      if (!row.cabang) LK.gjMsg = ['Pilih cabang dulu.', false];
      else if (!row.periode || !row.nama || !row.posisi) LK.gjMsg = ['Periode, nama dan posisi wajib diisi.', false];
      else if (!/^\d{4}-\d{2}-\d{2}$/.test(row.tgl_bayar)) LK.gjMsg = ['Isi tanggal bayar dengan benar.', false];
      else if (!row.gaji_harian) LK.gjMsg = ['Gaji per hari belum diisi.', false];
      else {
        const btn = form.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
        try {
          const db = await claude.use('db'); await db.collection('data/gaji/input').add(row);
          LK.gjMsg = ['Tersimpan (' + row.cabang + '): ' + row.nama + ' — ' + LK.rp(v.hari * v.rate + v.bonus - v.denda - v.pot) + ' (' + row.periode + ')', true];
          ['nama', 'posisi', 'hari_kerja', 'gaji_harian', 'bonus', 'denda_telat', 'bpjs', 'kasbon', 'pinjaman'].forEach(k => { f[k].value = ''; });
          LK.gjPeriode = row.periode; LK.slipId = null;
        } catch (e) { LK.gjMsg = ['Tidak tersimpan. Hanya editor dashboard ini yang bisa menyimpan gaji.', false]; }
        if (btn) btn.disabled = false;
      }
      dash.draw('gj-pesan'); dash.draw('gj-preview');
    });
  });

  // Slip gaji
  dash.draw('slip-pilih', sel => {
    const s = dash.data('gaji_gabungan'), cur = gjCur();
    const rows = s.status === 'ok' && cur ? s.data.filter(r => inCab(r) && r.periode === cur.periode) : [];
    sel.replaceChildren(new Option('Semua karyawan (untuk cetak)', 'all'), ...rows.map(r => new Option((LK.cab() === 'Semua' ? r.cabang + ' · ' : '') + r.no + '. ' + r.nama + ' — ' + r.posisi, r.id)));
    if ((!LK.slipId || (LK.slipId !== 'all' && !rows.some(r => r.id === LK.slipId))) && rows.length) LK.slipId = rows[0].id;
    sel.value = LK.slipId || 'all';
    sel.onchange = () => { LK.slipId = sel.value; dash.draw('slip-isi'); };
  });

  dash.draw('slip-isi', el => {
    const s = dash.data('gaji_gabungan'), c = dash.data('slip_gaji');
    if (!LK.state(el, s.status === 'ok' ? c.status : s.status)) return;
    const cur = gjCur();
    const inP = cur ? s.data.filter(r => inCab(r) && r.periode === cur.periode) : [];
    const pick = LK.slipId === 'all' ? inP : inP.filter(r => r.id === LK.slipId);
    if (!pick.length) { el.textContent = inP.length ? 'Pilih karyawan.' : 'Belum ada gaji untuk cabang ini.'; return; }
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
    el.replaceChildren(...pick.map(r => {
      const w = LK.w('id', r.id), calc = c.data.find(x => x.id === r.id) || {};
      const box = mk('div', 'slip');
      box.append(mk('h3', '', 'SLIP GAJI'), mk('p', 'org', r.cabang));
      const dl = mk('dl');
      const pair = (k, node) => { dl.append(mk('dt', '', k)); const dd = mk('dd'); dd.append(node); dl.append(dd); };
      pair('Nama', LK.span('gaji_gabungan', 'nama', w, r.nama));
      pair('Posisi', LK.span('gaji_gabungan', 'posisi', w, r.posisi));
      pair('Periode', LK.span('gaji_gabungan', 'periode', w, r.periode));
      pair('Tgl bayar', LK.span('gaji_gabungan', 'tgl_bayar', w, LK.tgl(r.tgl_bayar)));
      pair('Hari kerja', LK.span('gaji_gabungan', 'hari_kerja', w, String(r.hari_kerja)));
      box.append(dl);
      const cols = mk('div', 'cols');
      const line = (label, node, cls) => { const d = mk('div', 'li' + (cls ? ' ' + cls : '')); d.append(mk('span', '', label)); const v = mk('span'); v.append(node); d.append(v); return d; };
      const pend = mk('div'); pend.append(mk('div', 'ct', 'Pendapatan'));
      pend.append(line('Gaji (' + r.hari_kerja + ' × ' + LK.rp(r.gaji_harian) + ')', LK.span('gaji_gabungan', 'gaji_pokok', w, LK.rp(r.gaji_pokok))));
      pend.append(line('Bonus', LK.span('gaji_gabungan', 'bonus', w, LK.rp(r.bonus))));
      pend.append(line('Jumlah', LK.span('slip_gaji', 'jumlah_pendapatan', w, LK.rp(calc.jumlah_pendapatan || 0)), 'sum'));
      const pot = mk('div'); pot.append(mk('div', 'ct', 'Potongan'));
      pot.append(line('Denda telat', LK.span('gaji_gabungan', 'denda_telat', w, LK.rp(r.denda_telat))));
      pot.append(line('BPJS', LK.span('gaji_gabungan', 'bpjs', w, LK.rp(r.bpjs))));
      pot.append(line('Kasbon', LK.span('gaji_gabungan', 'kasbon', w, LK.rp(r.kasbon))));
      pot.append(line('Pinjaman', LK.span('gaji_gabungan', 'pinjaman', w, LK.rp(r.pinjaman))));
      pot.append(line('Jumlah', LK.span('slip_gaji', 'jumlah_potongan', w, LK.rp(calc.jumlah_potongan || 0)), 'sum'));
      cols.append(pend, pot); box.append(cols);
      const net = mk('div', 'net'); net.append(mk('span', '', 'Jumlah diterima')); const b = mk('b'); b.append(LK.span('slip_gaji', 'diterima', w, LK.rp(calc.diterima || 0))); net.append(b); box.append(net);
      const ttd = mk('div', 'ttd'); const t1 = mk('div', '', 'Penerima'); t1.append(mk('span', '', r.nama)); const t2 = mk('div', '', 'Bagian keuangan'); t2.append(mk('span', '', '(.................)')); ttd.append(t1, t2); box.append(ttd);
      return box;
    }));
  });
})();
