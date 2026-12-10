(function(){
  const LK = window.LK;
  const JG = 'jajanan_gabungan';
  LK.jjBulan = null; LK.jjMsg = null; LK.jjEdit = null; LK.jjDraft = null;
  const Wc = (c, p) => LK.w('cabang', c) + '&' + LK.w('periode', p);

  const jjTot = (name, field, fmt) => dash.draw(name, el => {
    const s = dash.data('jajanan_bulanan'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), r = s.data.find(x => x.cabang === c && x.periode === 'Setahun'); if (!r) { el.textContent = '—'; return; }
    el.replaceChildren(LK.span('jajanan_bulanan', field, Wc(c, 'Setahun'), fmt(r[field])));
  });
  jjTot('jj-pend', 'pendapatan', LK.rpS); jjTot('jj-hpp', 'hpp', LK.rpS); jjTot('jj-laba', 'laba', LK.rpS); jjTot('jj-mar', 'margin', LK.pct); jjTot('jj-bayar', 'bayar_jajanan', LK.rp);
  const jjSaldo = (name, field, fmt) => dash.draw(name, el => {
    const s = dash.data('jajanan_saldo'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), r = s.data.find(x => x.cabang === c); if (!r) { el.textContent = '—'; return; }
    el.replaceChildren(LK.span('jajanan_saldo', field, LK.w('cabang', c), r[field] === null ? 'belum ada data' : fmt(r[field])));
  });
  jjSaldo('jj-s-pend', 'saldo_pendapatan', LK.rp); jjSaldo('jj-s-laba', 'saldo_laba', LK.rp); jjSaldo('jj-s-hpp', 'saldo_hpp', LK.rp); jjSaldo('jj-sd', 'tanggal_akhir', LK.tgl);

  dash.draw('jj-ch', el => {
    const s = dash.data('jajanan_bulanan'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), rows = s.data.filter(r => r.cabang === c && r.periode !== 'Setahun');
    el.replaceChildren();
    if (!rows.length) { const p = document.createElement('p'); p.className = 'kas-empty'; p.textContent = 'Belum ada catatan jajanan untuk cabang ini.'; el.append(p); return; }
    const W = Math.max(280, el.clientWidth), H = 260, m = {t: 12, r: 8, b: 26, l: 44};
    const x = d3.scaleBand().domain(rows.map(r => r.periode)).range([m.l, W - m.r]).padding(0.2);
    const xi = d3.scaleBand().domain([0, 1, 2]).range([0, x.bandwidth()]).padding(0.08);
    const y = d3.scaleLinear().domain([0, d3.max(rows, r => r.pendapatan) || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Grafik batang pendapatan, HPP dan laba jajanan per bulan, ' + LK.cabLabel(c));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(LK.axS)).call(g => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickPadding(8));
    rows.forEach(r => [['pendapatan', 0], ['hpp', 1], ['laba', 2]].forEach(([f, i]) => {
      svg.append('rect').attr('x', x(r.periode) + xi(i)).attr('width', xi.bandwidth()).attr('y', y(Math.max(0, r[f]))).attr('height', y(0) - y(Math.max(0, r[f]))).attr('rx', 2).style('fill', LK.col[i]);
    }));
    const tip = document.createElement('div'); tip.className = 'lk-tip'; tip.hidden = true; el.append(tip);
    svg.selectAll('rect.hit').data(rows).join('rect').attr('class', 'hit').attr('x', r => x(r.periode) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.t - m.b)
      .style('fill', 'transparent').style('cursor', 'pointer')
      .on('pointerenter pointermove', (ev, r) => { const [px, py] = d3.pointer(ev, el); LK.tipShow(tip, el, px, py, LK.tipRows(LK.NAMA[r.periode] + ' 2026', [['Pendapatan', LK.rp(r.pendapatan)], ['HPP', LK.rp(r.hpp)], ['Laba', LK.rp(r.laba)], ['Margin', LK.pct(r.margin)], ['Bayar jajanan', LK.rp(r.bayar_jajanan)]])); })
      .on('pointerleave', () => { tip.hidden = true; })
      .on('click', (ev, r) => { LK.jjBulan = r.periode; document.querySelectorAll('#jj-bulan').forEach(sel => { sel.value = r.periode; }); dash.draw('jj-tbl'); });
  });

  document.querySelectorAll('#jj-bulan').forEach(sel => sel.addEventListener('change', () => { LK.jjBulan = sel.value; dash.draw('jj-tbl'); }));
  dash.draw('jj-tbl', el => {
    const s = dash.data(JG), COLS = 12;
    if (s.status === 'loading') { LK.msgRow(el, COLS, 'Memuat…'); return; }
    if (s.status !== 'ok') { LK.msgRow(el, COLS, s.status === 'error' ? 'Gagal memuat data jajanan.' : '—', 'lk-err'); return; }
    const c = LK.cab(), mine = s.data.filter(r => c === 'Semua' || r.cabang === c);
    if (!LK.jjBulan) { const r = mine[mine.length - 1]; LK.jjBulan = r ? LK.BULAN[LK.mon(r.tanggal) - 1] : LK.BULAN[LK.mon(LK.today()) - 1]; document.querySelectorAll('#jj-bulan').forEach(sel => { sel.value = LK.jjBulan; }); }
    const rows = mine.filter(r => LK.BULAN[LK.mon(r.tanggal) - 1] === LK.jjBulan);
    if (!rows.length) { LK.msgRow(el, COLS, 'Belum ada catatan untuk bulan ini.'); return; }
    const startEdit = r => { LK.jjEdit = r.id; LK.jjDraft = { tanggal: r.tanggal, pendapatan: r.pendapatan, hpp: r.hpp, bayar_jajanan: r.bayar_jajanan, keterangan: r.keterangan || '' }; dash.draw('jj-tbl'); };
    el.replaceChildren(...rows.map(r => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
      const act = document.createElement('td'); act.style.whiteSpace = 'nowrap';
      if (LK.jjEdit === r.id && LK.jjDraft) {
        const d = LK.jjDraft; tr.className = 'sel';
        const labaTd = document.createElement('td');
        const showLaba = () => { const l = LK.num(d.pendapatan) - LK.num(d.hpp); labaTd.textContent = LK.rp(l); labaTd.className = l < 0 ? 'out' : ''; };
        const save = async () => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(d.tanggal)) { LK.jjMsg = ['Tanggal tidak valid.', false]; dash.draw('jj-pesan'); return; }
          const data = { tanggal: d.tanggal, pendapatan: LK.num(d.pendapatan), hpp: LK.num(d.hpp), bayar_jajanan: LK.num(d.bayar_jajanan), keterangan: String(d.keterangan || '').trim() };
          try {
            const db = await claude.use('db');
            if (r.sumber === 'Input') await db.doc('data/jajanan/input/' + r.id).set(Object.assign(data, { cabang: r.cabang, dibuat: r.dibuat || new Date().toISOString() }));
            else await db.doc('data/jajanan/koreksi/' + r.id).set(Object.assign(data, { diubah: new Date().toISOString() }));
            LK.jjEdit = null; LK.jjDraft = null; LK.jjMsg = ['Perubahan ' + LK.tgl(data.tanggal) + ' disimpan. Saldo dihitung ulang.', true];
          } catch (e) { LK.jjMsg = ['Tidak tersimpan. Hanya editor dashboard ini yang bisa mengubah data.', false]; }
          dash.draw('jj-pesan'); dash.draw('jj-tbl');
        };
        const inp = (key, type, num) => {
          const td = document.createElement('td'); const i = document.createElement('input'); i.className = 'kas-in jj-cell'; i.type = type;
          if (num) { i.inputMode = 'numeric'; i.value = LK.fmtN(d[key]); } else i.value = d[key] || '';
          if (key === 'keterangan') { i.maxLength = 200; td.className = 'ket'; }
          i.setAttribute('aria-label', key);
          i.addEventListener('input', () => { d[key] = num ? LK.num(i.value) : i.value; if (key === 'pendapatan' || key === 'hpp') showLaba(); });
          if (num) i.addEventListener('blur', () => { i.value = LK.fmtN(d[key]); });
          i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); save(); } if (ev.key === 'Escape') { LK.jjEdit = null; dash.draw('jj-tbl'); } });
          td.append(i); return td;
        };
        tr.append(inp('tanggal', 'date', false));
        if (c === 'Semua') LK.td(tr, r.cabang, 'ket');
        tr.append(inp('pendapatan', 'text', true), inp('hpp', 'text', true), labaTd, inp('bayar_jajanan', 'text', true), inp('keterangan', 'text', false));
        showLaba();
        for (let k = 0; k < 3; k++) LK.td(tr, 'dihitung ulang', 'kas-empty');
        LK.td(tr, r.sumber);
        act.append(LK.btn('Simpan', save), ' ', LK.btn('Batal', () => { LK.jjEdit = null; LK.jjDraft = null; dash.draw('jj-tbl'); }));
      } else {
        LK.td(tr, LK.tgl(r.tanggal)); if (c === 'Semua') LK.td(tr, r.cabang, 'ket');
        LK.td(tr, LK.rp(r.pendapatan)); LK.td(tr, LK.rp(r.hpp)); LK.td(tr, LK.rp(r.laba), r.laba < 0 ? 'out' : ''); LK.td(tr, r.bayar_jajanan ? LK.rp(r.bayar_jajanan) : '', 'out');
        LK.td(tr, r.keterangan || '', 'ket'); LK.td(tr, LK.rp(r.saldo_pendapatan)); LK.td(tr, LK.rp(r.saldo_laba)); LK.td(tr, LK.rp(r.saldo_hpp)); LK.td(tr, r.sumber);
        tr.title = 'Klik dua kali untuk mengedit';
        if (LK.admin) { tr.addEventListener('dblclick', () => startEdit(r)); act.append(LK.btn('Edit', () => startEdit(r))); }
        if (LK.admin && r.sumber === 'Input') act.append(' ', LK.btn('Hapus', b => LK.twoStep(b, 'Hapus', async () => {
          b.disabled = true;
          try { const db = await claude.use('db'); await db.doc('data/jajanan/input/' + r.id).delete(); LK.jjMsg = ['Catatan ' + LK.tgl(r.tanggal) + ' dihapus.', true]; }
          catch (e) { b.disabled = false; LK.jjMsg = ['Tidak bisa menghapus. Hanya editor yang bisa menghapus.', false]; }
          dash.draw('jj-pesan');
        })));
        if (LK.admin && r.sumber === 'Sheet (dikoreksi)') act.append(' ', LK.btn('Kembalikan', b => LK.twoStep(b, 'Kembalikan', async () => {
          b.disabled = true;
          try { const db = await claude.use('db'); await db.doc('data/jajanan/koreksi/' + r.id).delete(); LK.jjMsg = ['Baris ' + LK.tgl(r.tanggal) + ' dikembalikan ke angka sheet.', true]; }
          catch (e) { b.disabled = false; LK.jjMsg = ['Tidak bisa mengembalikan. Hanya editor yang bisa mengubah data.', false]; }
          dash.draw('jj-pesan');
        })));
      }
      tr.append(act);
      return tr;
    }));
  });

  // Input jajanan
  document.querySelectorAll('#jj-in-tanggal').forEach(i => { i.value = LK.today(); });
  dash.draw('jj-preview', el => {
    const f = document.querySelector('#jj-form'); if (!f) { el.textContent = '—'; return; }
    const p = LK.num(f.elements.pendapatan.value), h = LK.num(f.elements.hpp.value);
    el.textContent = LK.rp(p - h) + (p ? ' (margin ' + LK.pct((p - h) / p * 100) + ')' : '');
    el.className = p - h < 0 ? 'lk-down' : '';
  });
  dash.draw('jj-pesan', el => { const m = LK.jjMsg; el.hidden = !m; el.textContent = m ? m[0] : ''; el.className = 'kas-msg ' + (m && m[1] ? 'ok' : 'bad'); });
  document.querySelectorAll('#jj-form').forEach(form => {
    const f = form.elements;
    form.addEventListener('input', () => dash.draw('jj-preview'));
    ['pendapatan', 'hpp', 'bayar_jajanan'].forEach(k => f[k].addEventListener('blur', () => { f[k].value = LK.fmtN(LK.num(f[k].value)); }));
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const row = { cabang: f.cabang.value, tanggal: f.tanggal.value, pendapatan: LK.num(f.pendapatan.value), hpp: LK.num(f.hpp.value), bayar_jajanan: LK.num(f.bayar_jajanan.value), keterangan: f.keterangan.value.trim(), dibuat: new Date().toISOString() };
      if (!row.cabang) LK.jjMsg = ['Pilih cabang dulu.', false];
      else if (!/^\d{4}-\d{2}-\d{2}$/.test(row.tanggal)) LK.jjMsg = ['Isi tanggal dengan benar.', false];
      else if (!row.pendapatan && !row.hpp && !row.bayar_jajanan) LK.jjMsg = ['Isi minimal salah satu: pendapatan, HPP atau bayar jajanan.', false];
      else {
        const btn = form.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
        try {
          const db = await claude.use('db'); await db.collection('data/jajanan/input').add(row);
          LK.jjMsg = ['Tersimpan (' + row.cabang + '): ' + LK.tgl(row.tanggal) + ' — pendapatan ' + LK.rp(row.pendapatan) + ', HPP ' + LK.rp(row.hpp) + ', laba ' + LK.rp(row.pendapatan - row.hpp) + (row.bayar_jajanan ? ', bayar ' + LK.rp(row.bayar_jajanan) : ''), true];
          ['pendapatan', 'hpp', 'bayar_jajanan', 'keterangan'].forEach(k => { f[k].value = ''; });
          LK.jjBulan = LK.BULAN[LK.mon(row.tanggal) - 1]; document.querySelectorAll('#jj-bulan').forEach(sel => { sel.value = LK.jjBulan; });
        } catch (e) { LK.jjMsg = ['Tidak tersimpan. Hanya editor dashboard ini yang bisa menyimpan.', false]; }
        if (btn) btn.disabled = false;
      }
      dash.draw('jj-pesan'); dash.draw('jj-preview');
    });
  });
})();
