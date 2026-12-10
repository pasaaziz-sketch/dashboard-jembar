(function(){
  const LK = window.LK;
  const rk = (c, p) => { const s = dash.data('ringkasan'); return s.status === 'ok' ? s.data.find(r => r.cabang === c && r.periode === p) : null; };
  const W2 = (c, p) => LK.w('cabang', c) + '&' + LK.w('periode', p);

  // Kalimat utama
  const one = (name, field, fmt) => dash.draw(name, el => {
    const s = dash.data('ringkasan'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), t = rk(c, 'Setahun'); if (!t) { el.textContent = '—'; return; }
    el.replaceChildren(LK.span('ringkasan', field, W2(c, 'Setahun'), fmt(t[field])));
  });
  one('t-pend', 'pendapatan', LK.rpS); one('t-peng', 'pengeluaran', LK.rpS); one('t-prof', 'profit', LK.rpS); one('t-mar', 'margin', LK.pct);
  one('t-sd', 'tgl_akhir', LK.tgl);
  dash.draw('t-best', el => {
    const s = dash.data('ringkasan'); if (!LK.state(el, s.status)) return;
    const c = LK.cab();
    const full = r => { const [y, mo, d] = String(r.tgl_akhir).split('-').map(Number); return d >= new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
    let m = s.data.filter(r => r.cabang === c && (r.no >= 1 && r.no <= 12) && full(r));
    if (!m.length) m = s.data.filter(r => r.cabang === c && (r.no >= 1 && r.no <= 12));
    if (!m.length) { el.textContent = 'belum ada'; return; }
    const b = m.reduce((a, r) => r.profit > a.profit ? r : a);
    el.replaceChildren(LK.span('ringkasan', 'periode', W2(c, b.periode), LK.NAMA[b.periode]), ' (', LK.span('ringkasan', 'profit', W2(c, b.periode), LK.rpS(b.profit)), ')');
  });

  // Kartu angka
  const isPartial = r => { if (!r.no || !r.tgl_akhir) return false; const [y, m, d] = r.tgl_akhir.split('-').map(Number); return d < new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  const change = (sub, r, field) => {
    if (r.periode === 'Kustom') { sub.textContent = LK.rentangLabel(); return; }
    if (r.periode === 'Setahun') { if (r.tgl_akhir) sub.append('s.d. ', LK.tgl(r.tgl_akhir)); else sub.textContent = 'Belum ada transaksi'; return; }
    if (isPartial(r)) { sub.append('Data s.d. ', LK.tgl(r.tgl_akhir)); return; }
    const v = r[field]; if (v === null || v === undefined) { sub.textContent = 'Bulan pertama'; return; }
    const i = LK.BULAN.indexOf(r.periode);
    sub.append(LK.span('ringkasan', field, W2(r.cabang, r.periode), (v >= 0 ? '▲ ' : '▼ ') + LK.pct(Math.abs(v)), v >= 0 ? 'lk-up' : 'lk-down'), ' vs ' + (i > 0 ? LK.BULAN[i - 1] : 'bulan lalu'));
  };
  const kpi = (name, field, fmt, subFn) => dash.draw(name, el => {
    const s = dash.data('ringkasan'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), p = LK.per(), r = rk(c, p);
    if (!r) { el.className = 'lk-sub'; el.textContent = 'Belum ada data untuk periode ini.'; return; }
    el.className = '';
    const big = document.createElement('div'); big.className = 'lk-big';
    big.append(LK.span('ringkasan', field, W2(c, p), fmt(r[field])));
    const sub = document.createElement('div'); sub.className = 'lk-sub'; subFn(sub, r);
    el.replaceChildren(big, sub);
  });
  kpi('kpi-pend', 'pendapatan', LK.rpS, (sub, r) => change(sub, r, 'pend_vs_lalu'));
  kpi('kpi-peng', 'pengeluaran', LK.rpS, (sub, r) => sub.append(LK.span('ringkasan', 'pengeluaran', W2(r.cabang, r.periode), LK.rp(r.pengeluaran))));
  kpi('kpi-prof', 'profit', LK.rpS, (sub, r) => change(sub, r, 'prof_vs_lalu'));
  kpi('kpi-mar', 'margin', LK.pct, sub => { sub.textContent = 'Profit ÷ pendapatan'; });
  kpi('kpi-rata', 'rata_harian', LK.rpS, (sub, r) => sub.append(LK.span('ringkasan', 'hari_buka', W2(r.cabang, r.periode), String(r.hari_buka)), ' hari buka'));

  // Perbandingan cabang
  dash.draw('tb-cabang', el => {
    const s = dash.data('per_cabang');
    if (s.status === 'loading') { LK.msgRow(el, 8, 'Memuat…'); return; }
    if (s.status !== 'ok') { LK.msgRow(el, 8, s.status === 'error' ? 'Gagal memuat perbandingan.' : '—', 'lk-err'); return; }
    const p = LK.per(), c = LK.cab();
    el.replaceChildren(...s.data.filter(r => r.periode === p).map(r => {
      const tr = document.createElement('tr'); tr.dataset.key = LK.key(r.cabang, r.periode);
      if (r.cabang === 'Semua') tr.className = 'tot'; else { tr.className = 'click' + (r.cabang === c ? ' sel' : ''); tr.title = 'Lihat ' + r.cabang; tr.addEventListener('click', () => dash.setParams({ cabang: c === r.cabang ? 'Semua' : r.cabang })); }
      LK.td(tr, r.cabang === 'Semua' ? 'Semua' : r.cabang);
      LK.td(tr, LK.rp(r.pendapatan)); LK.td(tr, LK.rp(r.pengeluaran)); LK.td(tr, LK.rp(r.profit), r.profit < 0 ? 'out' : '');
      LK.td(tr, LK.pct(r.margin)); LK.td(tr, LK.rp(r.laba_jajanan)); LK.td(tr, LK.rp(r.gaji_dibayar)); LK.td(tr, LK.rp(r.saldo_kas), r.saldo_kas < 0 ? 'out' : '');
      return tr;
    }));
  });

  // Grafik bulanan
  dash.draw('ch-bulan', el => {
    const s = dash.data('ringkasan'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), rows = s.data.filter(r => r.cabang === c && (r.no >= 1 && r.no <= 12));
    el.replaceChildren();
    if (!rows.length) { const p = document.createElement('p'); p.className = 'kas-empty'; p.textContent = 'Belum ada transaksi untuk cabang ini. Isi lewat Buku kas di bawah.'; el.append(p); return; }
    const W = Math.max(280, el.clientWidth), H = 280, m = {t: 12, r: 8, b: 26, l: 48};
    const x = d3.scaleBand().domain(rows.map(r => r.periode)).range([m.l, W - m.r]).padding(0.22);
    const xi = d3.scaleBand().domain([0, 1]).range([0, x.bandwidth()]).padding(0.08);
    const y = d3.scaleLinear().domain([0, d3.max(rows, r => Math.max(r.pendapatan, r.pengeluaran)) || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Grafik batang pendapatan dan pengeluaran per bulan 2026, dengan garis profit, ' + LK.cabLabel(c));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(LK.axS)).call(g => g.select('.domain').remove());
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickPadding(8));
    const sel = LK.per(), op = r => sel === 'Setahun' || sel === 'Kustom' || sel === r.periode ? 1 : 0.35;
    rows.forEach(r => [['pendapatan', 0], ['pengeluaran', 1]].forEach(([f, i]) => {
      svg.append('rect').attr('x', x(r.periode) + xi(i)).attr('width', xi.bandwidth()).attr('y', y(r[f])).attr('height', y(0) - y(r[f])).attr('rx', 2).style('fill', LK.col[i]).style('opacity', op(r));
    }));
    const cx = r => x(r.periode) + x.bandwidth() / 2, cy = r => y(Math.max(0, r.profit));
    svg.append('path').datum(rows).attr('d', d3.line().x(cx).y(cy)).style('fill', 'none').style('stroke', LK.col[2]).style('stroke-width', 2);
    svg.selectAll('circle.p').data(rows).join('circle').attr('cx', cx).attr('cy', cy).attr('r', 3.5).style('fill', LK.col[2]);
    const tip = document.createElement('div'); tip.className = 'lk-tip'; tip.hidden = true; el.append(tip);
    svg.selectAll('rect.hit').data(rows).join('rect').attr('class', 'hit').attr('x', r => x(r.periode) - x.step() * x.paddingInner() / 2).attr('width', x.step()).attr('y', m.t).attr('height', H - m.t - m.b)
      .style('fill', 'transparent').style('cursor', 'pointer')
      .on('pointerenter pointermove', (ev, r) => { const [px, py] = d3.pointer(ev, el); LK.tipShow(tip, el, px, py, LK.tipRows(LK.NAMA[r.periode] + ' 2026', [['Pendapatan', LK.rp(r.pendapatan)], ['Pengeluaran', LK.rp(r.pengeluaran)], ['Profit', LK.rp(r.profit)], ['Margin', LK.pct(r.margin)]])); })
      .on('pointerleave', () => { tip.hidden = true; })
      .on('click', (ev, r) => dash.setParams({ periode: LK.per() === r.periode ? 'Setahun' : r.periode }));
  });

  // Grafik harian
  dash.draw('ch-harian', el => {
    const s = dash.data('harian_gabungan'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), p = LK.per();
    const by = {};
    s.data.filter(r => (c === 'Semua' || r.cabang === c) && (p === 'Setahun' || (p === 'Kustom' ? (r.tanggal >= dash.params().dari && r.tanggal <= dash.params().sampai) : LK.BULAN[LK.mon(r.tanggal) - 1] === p)))
      .forEach(r => { by[r.tanggal] = by[r.tanggal] || { tanggal: r.tanggal, pend: 0, peng: 0 }; by[r.tanggal].pend += r.pendapatan; by[r.tanggal].peng += r.pengeluaran; });
    const rows = Object.values(by).sort((a, b) => a.tanggal.localeCompare(b.tanggal)).map(r => Object.assign(r, { d: new Date(r.tanggal + 'T00:00:00Z'), buka: r.pend > 0 || r.peng > 0 }));
    el.replaceChildren();
    if (!rows.length) { const q = document.createElement('p'); q.className = 'kas-empty'; q.textContent = 'Belum ada data untuk periode ini.'; el.append(q); return; }
    const W = Math.max(280, el.clientWidth), H = 280, m = {t: 12, r: 12, b: 26, l: 48};
    const ext = d3.extent(rows, r => r.d); if (+ext[0] === +ext[1]) ext[1] = new Date(+ext[1] + 864e5);
    const x = d3.scaleUtc().domain(ext).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, r => Math.max(r.pend, r.peng)) || 1]).nice().range([H - m.b, m.t]);
    const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Grafik garis pendapatan dan pengeluaran harian, ' + LK.cabLabel(c));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(LK.axS)).call(g => g.select('.domain').remove());
    const fmt = p === 'Setahun' ? (d => LK.BULAN[d.getUTCMonth()]) : p === 'Kustom' ? (d => d.getUTCDate() + ' ' + LK.BULAN[d.getUTCMonth()]) : (d => String(d.getUTCDate()));
    const ticks = p === 'Setahun' ? d3.utcMonth.every(W < 520 ? 2 : 1) : Math.max(3, Math.floor(W / (p === 'Kustom' ? 90 : 70)));
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(ticks).tickFormat(fmt).tickSizeOuter(0));
    [['pend', 0], ['peng', 1]].forEach(([f, i]) => {
      svg.append('path').datum(rows).attr('d', d3.line().defined(r => r.buka).x(r => x(r.d)).y(r => y(r[f]))).style('fill', 'none').style('stroke', LK.col[i]).style('stroke-width', p === 'Setahun' ? 1.2 : 2);
      svg.selectAll('circle.d' + i).data(rows.length < 3 ? rows : []).join('circle').attr('cx', r => x(r.d)).attr('cy', r => y(r[f])).attr('r', 3.5).style('fill', LK.col[i]);
    });
    const tip = document.createElement('div'); tip.className = 'lk-tip'; tip.hidden = true; el.append(tip);
    const guide = svg.append('line').attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--cds-chart-reference)').style('opacity', 0);
    const bis = d3.bisector(r => r.d).center;
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('pointerenter pointermove', ev => {
        const [px, py] = d3.pointer(ev, el); const r = rows[bis(rows, x.invert(px))]; if (!r) return;
        guide.attr('x1', x(r.d)).attr('x2', x(r.d)).style('opacity', 1);
        LK.tipShow(tip, el, x(r.d), py, LK.tipRows(LK.tgl(r.tanggal), [['Pendapatan', LK.rp(r.pend)], ['Pengeluaran', LK.rp(r.peng)], ['Selisih', LK.rp(r.pend - r.peng)]]));
      })
      .on('pointerleave', () => { tip.hidden = true; guide.style('opacity', 0); });
  });

  // Daftar kategori & metode bayar
  const list = (name, src, key, colorIdx) => dash.draw(name, el => {
    const s = dash.data(src); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), p = LK.per();
    const rows = s.data.filter(r => r.cabang === c && r.periode === p && r.jumlah > 0).sort((a, b) => b.jumlah - a.jumlah);
    if (!rows.length) { el.textContent = 'Belum ada data untuk periode ini.'; return; }
    const max = rows[0].jumlah;
    el.replaceChildren(...rows.map(r => {
      const w = W2(c, p) + '&' + LK.w(key, r[key]);
      const row = document.createElement('div'); row.className = 'lk-row';
      const n = document.createElement('span'); n.className = 'n'; n.textContent = r[key]; n.title = r[key];
      const tr = document.createElement('div'); tr.className = 'lk-track';
      const fill = document.createElement('div'); fill.className = 'lk-fill'; fill.style.width = (r.jumlah / max * 100) + '%'; fill.style.background = LK.col[colorIdx]; tr.append(fill);
      const v = document.createElement('span'); v.className = 'v';
      const jm = LK.span(src, 'jumlah', w, LK.rpS(r.jumlah)); jm.title = LK.rp(r.jumlah);
      v.append(LK.span(src, 'persen', w, LK.pct(r.persen), 'p'), ' ', jm);
      row.append(n, tr, v); return row;
    }));
  });
  list('ls-kat', 'kategori_periode', 'kategori', 1);
  list('ls-kanal', 'kanal_periode', 'kanal', 0);

  // Rekap per bulan
  dash.draw('tb-bulan', el => {
    const s = dash.data('ringkasan');
    if (s.status === 'loading') { LK.msgRow(el, 6, 'Memuat…'); return; }
    if (s.status !== 'ok') { LK.msgRow(el, 6, s.status === 'error' ? 'Gagal memuat data.' : '—', 'lk-err'); return; }
    const c = LK.cab(), p = LK.per(), rows = s.data.filter(r => r.cabang === c && r.periode !== 'Kustom');
    el.replaceChildren(...rows.map(r => {
      const tr = document.createElement('tr'); tr.dataset.key = LK.key(r.cabang, r.periode);
      tr.className = r.periode === 'Setahun' ? 'tot' : 'click' + (r.periode === p ? ' sel' : '');
      LK.td(tr, r.periode); LK.td(tr, LK.rp(r.pendapatan)); LK.td(tr, LK.rp(r.pengeluaran)); LK.td(tr, LK.rp(r.profit), r.profit < 0 ? 'out' : ''); LK.td(tr, LK.pct(r.margin)); LK.td(tr, String(r.hari_buka));
      tr.addEventListener('click', () => dash.setParams({ periode: r.periode === 'Setahun' || r.periode === p ? 'Setahun' : r.periode }));
      return tr;
    }));
  });
})();
