(function(){
  const LK = window.LK;
  LK.setMsg = null;
  const pesan = (t, ok) => { LK.setMsg = t ? [t, ok] : null; dash.draw('set-pesan'); };
  dash.draw('set-pesan', el => { const m = LK.setMsg; el.hidden = !m; el.textContent = m ? m[0] : ''; el.className = 'kas-msg ' + (m && m[1] ? 'ok' : 'bad'); });
  const db = () => claude.use('db');
  const keyOf = c => String(c).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cabang';

  document.querySelectorAll('#akun-chip').forEach(b => b.addEventListener('click', () => LK.showTab('pengaturan')));
  // Akun
  dash.draw('akun-detail', el => {
    const b = document.createElement('b'); b.textContent = (LK.sesi && LK.sesi.nama) || LK.myName || 'akun Claude Anda';
    const r = document.createElement('b'); r.textContent = LK.roleLabel();
    el.replaceChildren('Anda masuk sebagai ', b, ' dengan peran ', r, '.');
  });

  // Judul
  document.querySelectorAll('#set-judul-form').forEach(form => {
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const judul = form.elements.judul.value.trim(), subjudul = form.elements.subjudul.value.trim();
      if (!judul && !subjudul) { pesan('Isi judul atau subjudul dulu.', false); return; }
      const s = dash.data('pengaturan_umum'), u = s.status === 'ok' && s.data[0] ? s.data[0] : {};
      try { const d = await db(); await d.doc('data/pengaturan/umum').set({ judul: judul || u.judul || '', subjudul: subjudul || u.subjudul || '' });
        pesan('Judul website disimpan.', true); form.elements.judul.value = ''; form.elements.subjudul.value = ''; }
      catch (e) { pesan('Tidak tersimpan. Hanya editor dashboard ini yang bisa mengubah pengaturan.', false); }
    });
  });
  dash.draw('set-judul-now', el => {
    const s = dash.data('pengaturan_umum'); const u = s.status === 'ok' && s.data[0] ? s.data[0] : {};
    const b = document.createElement('b'); b.textContent = u.judul || 'Laporan Keuangan Jembar 2026';
    const i = document.createElement('b'); i.textContent = u.subjudul || 'Jembar · Laporan Keuangan';
    el.replaceChildren('Sekarang: ', b, ' — ', i);
  });

  // Cabang
  document.querySelectorAll('#set-cabang-form').forEach(form => {
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const nama = form.elements.nama_cabang.value.trim().replace(/\s+/g, ' ');
      if (!nama) { pesan('Nama cabang belum diisi.', false); return; }
      const s = dash.data('cabang_list'), rows = s.status === 'ok' ? s.data : [];
      if (rows.some(r => String(r.nama).toLowerCase() === nama.toLowerCase())) { pesan('Cabang "' + nama + '" sudah ada.', false); return; }
      const urut = rows.reduce((m, r) => Math.max(m, Number(r.urut) || 0), 0) + 1;
      try { const d = await db(); await d.doc('data/pengaturan/cabang/' + keyOf(nama)).set({ nama, urut, aktif: true });
        pesan('Cabang "' + nama + '" ditambahkan.', true); form.elements.nama_cabang.value = ''; }
      catch (e) { pesan('Tidak tersimpan. Hanya editor dashboard ini yang bisa menambah cabang.', false); }
    });
  });
  dash.draw('set-cabang', el => {
    const s = dash.data('cabang_list');
    if (s.status === 'loading') { LK.msgRow(el, 4, 'Memuat…'); return; }
    if (s.status !== 'ok') { LK.msgRow(el, 4, 'Gagal memuat daftar cabang.', 'lk-err'); return; }
    const rows = s.data.slice().sort((a, b) => (Number(a.urut) || 0) - (Number(b.urut) || 0));
    if (!rows.length) { LK.msgRow(el, 4, 'Belum ada cabang. Tambahkan lewat formulir di atas.'); return; }
    el.replaceChildren(...rows.map((r, i) => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
      LK.td(tr, String(i + 1)); LK.td(tr, r.nama, 'ket'); LK.td(tr, r.aktif === false ? 'Disembunyikan' : 'Aktif', r.aktif === false ? 'kas-empty' : 'in');
      const act = document.createElement('td'); act.style.whiteSpace = 'nowrap';
      if (LK.admin) {
        const save = async (data, msg) => { try { const d = await db(); await d.doc('data/pengaturan/cabang/' + r.id).set(Object.assign({ nama: r.nama, urut: r.urut, aktif: r.aktif !== false }, data)); pesan(msg, true); } catch (e) { pesan('Tidak tersimpan. Hanya editor yang bisa mengubah cabang.', false); } };
        if (i > 0) act.append(LK.btn('↑', async () => { const p = rows[i - 1]; await save({ urut: Number(p.urut) || i }, 'Urutan diubah.'); try { const d = await db(); await d.doc('data/pengaturan/cabang/' + p.id).set({ nama: p.nama, urut: Number(r.urut) || i + 1, aktif: p.aktif !== false }); } catch (e) {} }), ' ');
        act.append(LK.btn(r.aktif === false ? 'Tampilkan' : 'Sembunyikan', () => save({ aktif: r.aktif === false }, r.aktif === false ? 'Cabang ditampilkan lagi.' : 'Cabang disembunyikan. Datanya tetap tersimpan.')));
        act.append(' ', LK.btn('Hapus', b => LK.twoStep(b, 'Hapus', async () => {
          try { const d = await db(); await d.doc('data/pengaturan/cabang/' + r.id).delete(); pesan('Cabang "' + r.nama + '" dihapus dari daftar. Transaksinya tetap tersimpan.', true); }
          catch (e) { pesan('Tidak bisa menghapus. Hanya editor yang bisa menghapus cabang.', false); }
        })));
      }
      tr.append(act);
      return tr;
    }));
  });

  // Admin
  dash.draw('set-admin', el => {
    const s = dash.data('admin_list');
    if (s.status === 'loading') { el.textContent = 'Memuat…'; return; }
    const rows = s.status === 'ok' ? s.data : [];
    el.replaceChildren();
    const head = document.createElement('div'); head.className = 'adm-row';
    const n0 = document.createElement('span'); n0.className = 'adm-name'; n0.textContent = 'Pemilik dashboard';
    const r0 = document.createElement('span'); r0.className = 'adm-tag'; r0.textContent = 'Pemilik';
    head.append(n0, r0); el.append(head);
    if (!rows.length) { const p = document.createElement('p'); p.className = 'kas-empty'; p.textContent = 'Belum ada admin tambahan. Selama daftar ini kosong, semua editor dashboard dianggap admin.'; el.append(p); return; }
    const box = document.createElement('div'); el.append(box);
    const draw = names => box.replaceChildren(...rows.map(r => {
      const row = document.createElement('div'); row.className = 'adm-row';
      const n = document.createElement('span'); n.className = 'adm-name'; n.textContent = names[r.user_id] || r.label || 'Admin';
      const t = document.createElement('span'); t.className = 'adm-tag'; t.textContent = 'Admin';
      row.append(n, t);
      if (LK.admin) row.append(LK.btn('Cabut', b => LK.twoStep(b, 'Cabut', async () => {
        try { const d = await db(); await d.doc('data/pengaturan/admin/' + r.id).delete(); pesan('Admin dicabut.', true); }
        catch (e) { pesan('Tidak bisa mencabut. Hanya editor yang bisa mengubah admin.', false); }
      })));
      return row;
    }));
    draw({});
    if (LK.u && LK.u.profiles) LK.u.profiles(rows.map(r => r.user_id)).then(ps => { const m = {}; rows.forEach(r => { m[r.user_id] = ps && ps[r.user_id] && ps[r.user_id].name; }); draw(m); }).catch(() => {});
  });

  LK.adminHasil = []; LK.adminCari = '';
  dash.draw('set-admin-hasil', el => {
    if (!LK.u || !LK.u.search) { el.textContent = 'Pencarian orang tidak tersedia di sini. Tambahkan orangnya sebagai editor lewat tombol Share, lalu minta ia membuka dashboard ini.'; return; }
    if (!LK.adminCari) { el.textContent = ''; return; }
    if (!LK.adminHasil.length) { el.textContent = 'Tidak ada yang cocok dengan "' + LK.adminCari + '".'; return; }
    const ids = LK.adminIds();
    el.replaceChildren(...LK.adminHasil.slice(0, 8).map(h => {
      const row = document.createElement('div'); row.className = 'adm-row';
      const n = document.createElement('span'); n.className = 'adm-name'; n.textContent = h.name || 'Tanpa nama';
      row.append(n);
      if (ids.includes(h.id)) { const t = document.createElement('span'); t.className = 'adm-tag'; t.textContent = 'Sudah admin'; row.append(t); }
      else row.append(LK.btn('Jadikan admin', async () => {
        try { const d = await db(); await d.doc('data/pengaturan/admin/' + String(h.id).replace(/[^A-Za-z0-9_.~:@+-]/g, '_')).set({ user_id: h.id, label: h.name || '', ditambah: new Date().toISOString() });
          pesan((h.name || 'Orang ini') + ' sekarang admin. Pastikan ia juga punya akses Edit lewat tombol Share.', true); }
        catch (e) { pesan('Tidak tersimpan. Hanya editor yang bisa menambah admin.', false); }
      }));
      return row;
    }));
  });
  document.querySelectorAll('#set-admin-cari').forEach(i => {
    let tm = null;
    const run = async () => {
      LK.adminCari = i.value.trim();
      if (LK.u && LK.u.search) { try { LK.adminHasil = (await LK.u.search(LK.adminCari)) || []; } catch (e) { LK.adminHasil = []; } }
      dash.draw('set-admin-hasil');
    };
    i.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 250); });
    i.addEventListener('focus', run);
  });
})();
