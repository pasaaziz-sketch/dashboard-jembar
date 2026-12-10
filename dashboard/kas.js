(function(){
  const LK = window.LK;
  LK.kasMsg = null;
  const pesan = (teks, ok) => { LK.kasMsg = teks ? [teks, ok] : null; dash.draw('kas-pesan'); };
  dash.draw('kas-pesan', p => { const m = LK.kasMsg; p.hidden = !m; p.textContent = m ? m[0] : ''; p.className = 'kas-msg ' + (m && m[1] ? 'ok' : 'bad'); });
  document.querySelectorAll('#kas-tanggal').forEach(i => { i.value = LK.today(); });
  const db = () => claude.use('db');
  const keyOf = c => String(c).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  document.querySelectorAll('#kas-form input[name=jumlah], #kas-awal-form input[name=saldo_awal]').forEach(i => i.addEventListener('blur', () => { i.value = LK.fmtN(LK.num(i.value)); }));
  document.querySelectorAll('#kas-jenis').forEach(sel => sel.addEventListener('change', () => {
    document.querySelectorAll('#kas-kategori').forEach(k => { k.value = sel.value === 'Pemasukan' ? 'Pendapatan Tunai' : 'Pengeluaran Lain-lain'; });
  }));

  document.querySelectorAll('#kas-form').forEach(form => form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = form.elements;
    const row = { cabang: f.cabang.value, tanggal: f.tanggal.value, jenis: f.jenis.value, kategori: f.kategori.value, keterangan: f.keterangan.value.trim(), jumlah: LK.num(f.jumlah.value), dibuat: new Date().toISOString() };
    if (!row.cabang) { pesan('Pilih cabang dulu.', false); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.tanggal)) { pesan('Isi tanggal dengan benar.', false); return; }
    if (!row.keterangan) { pesan('Keterangan belum diisi.', false); return; }
    if (!row.jumlah) { pesan('Jumlah harus lebih dari nol.', false); return; }
    const btn = form.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
    try {
      const d = await db(); await d.collection('data/kas/transaksi').add(row);
      pesan('Tersimpan (' + row.cabang + '): ' + row.jenis.toLowerCase() + ' ' + LK.rp(row.jumlah) + ' — ' + row.keterangan, true);
      f.keterangan.value = ''; f.jumlah.value = '';
    } catch (e) { pesan('Tidak tersimpan. Hanya editor dashboard ini yang bisa menyimpan transaksi.', false); }
    if (btn) btn.disabled = false;
  }));

  document.querySelectorAll('#kas-awal-form').forEach(form => form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const c = form.elements.cabang.value, n = LK.num(form.elements.saldo_awal.value);
    if (!c) { pesan('Pilih cabang untuk saldo awal.', false); return; }
    try {
      const d = await db(); await d.doc('data/kas/saldo_awal/' + keyOf(c)).set({ cabang: c, saldo_awal: n });
      pesan('Saldo awal ' + c + ' disimpan: ' + LK.rp(n), true); form.elements.saldo_awal.value = '';
    } catch (e) { pesan('Saldo awal tidak tersimpan. Hanya editor yang bisa mengubahnya.', false); }
  }));

  const kartu = (name, field) => dash.draw(name, el => {
    const s = dash.data('kas_ringkas'); if (!LK.state(el, s.status)) return;
    const c = LK.cab(), r = s.data.find(x => x.cabang === c); if (!r) { el.textContent = '—'; return; }
    el.replaceChildren(LK.span('kas_ringkas', field, LK.w('cabang', c), LK.rp(r[field]), field === 'saldo_akhir' && r[field] < 0 ? 'lk-down' : ''));
  });
  kartu('kas-awal', 'saldo_awal'); kartu('kas-masuk', 'total_masuk'); kartu('kas-keluar', 'total_keluar'); kartu('kas-saldo', 'saldo_akhir');
  dash.draw('kas-jml', el => {
    const s = dash.data('kas_ringkas'); const c = LK.cab(); const r = s.status === 'ok' ? s.data.find(x => x.cabang === c) : null;
    if (!r) { el.textContent = ''; return; }
    el.replaceChildren(LK.span('kas_ringkas', 'jumlah_transaksi', LK.w('cabang', c), String(r.jumlah_transaksi)), ' transaksi tercatat');
  });

  dash.draw('kas-tbl', el => {
    const s = dash.data('buku_kas');
    if (s.status === 'loading') { LK.msgRow(el, 8, 'Memuat…'); return; }
    if (s.status !== 'ok') { LK.msgRow(el, 8, s.status === 'error' ? 'Gagal memuat buku kas.' : '—', 'lk-err'); return; }
    const c = LK.cab(), rows = s.data.filter(r => c === 'Semua' || r.cabang === c);
    if (!rows.length) { LK.msgRow(el, 8, 'Belum ada transaksi' + (c === 'Semua' ? '' : ' untuk ' + c) + '. Isi formulir di atas lalu tekan “Simpan transaksi”.'); return; }
    el.replaceChildren(...rows.slice().reverse().map(r => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
      LK.td(tr, LK.tgl(r.tanggal)); if (c === 'Semua') LK.td(tr, r.cabang, 'ket');
      LK.td(tr, r.keterangan, 'ket'); LK.td(tr, r.kategori, 'ket');
      LK.td(tr, r.masuk ? LK.rp(r.masuk) : '', 'in'); LK.td(tr, r.keluar ? LK.rp(r.keluar) : '', 'out'); LK.td(tr, LK.rp(r.saldo), r.saldo < 0 ? 'out' : '');
      const td = document.createElement('td');
      if (LK.admin) td.append(LK.btn('Hapus', b => LK.twoStep(b, 'Hapus', async () => {
        b.disabled = true;
        try { const d = await db(); await d.doc('data/kas/transaksi/' + r.id).delete(); pesan('Transaksi dihapus: ' + r.keterangan, true); }
        catch (e) { b.disabled = false; pesan('Tidak bisa menghapus. Hanya editor yang bisa menghapus transaksi.', false); }
      })));
      tr.append(td);
      return tr;
    }));
  });
})();
