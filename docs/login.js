(function(){
  const LK = window.LK;
  const KEY = 'jembar-sesi', IDLE = 30 * 60 * 1000, LAMA = 12 * 60 * 60 * 1000;
  let mem = null, last = Date.now();
  const getS = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return mem; } };
  const setS = v => { mem = v; try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) {} };
  const users = () => { const s = dash.data('akun_list'); return s.status === 'ok' ? s.data : null; };
  const db = () => claude.use('db');
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const hash = async (salt, pin) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin)));
  const salt = () => hex(crypto.getRandomValues(new Uint8Array(12)));
  const keyOf = c => String(c).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pengguna';
  LK.sesi = null; LK.loginMsg = null; LK.akunMsg = null; LK.pinEdit = null;

  // Kunci halaman bila sudah ada pengguna dan belum masuk
  LK.applyLock = () => {
    const us = users(); if (us === null) return;
    const s = getS(), now = Date.now();
    const u = s && s.exp > now && !s.pemilik ? us.find(x => x.id === s.id) : null;
    LK.sesi = u ? { id: u.id, nama: u.nama, peran: u.peran || 'Pembaca', cabang: u.cabang || '' }
      : (s && s.pemilik && s.exp > now && LK.owner ? { pemilik: true, nama: LK.myName || 'Pemilik', peran: 'Admin', cabang: '' } : null);
    const perlu = us.length > 0, locked = perlu && !LK.sesi;
    document.querySelectorAll('.lk').forEach(e => e.classList.toggle('terkunci', locked));
    document.querySelectorAll('#login-layar').forEach(e => { e.hidden = !locked; });
    document.querySelectorAll('#tombol-keluar').forEach(e => { e.hidden = !(perlu && LK.sesi); });
    document.querySelectorAll('#login-pemilik').forEach(e => { e.hidden = !LK.owner; });
    const cb = LK.sesi && LK.sesi.cabang;
    document.querySelectorAll('#lk-cabang').forEach(e => { e.disabled = !!cb; });
    if (cb && LK.cab() !== cb) dash.setParams({ cabang: cb });
    if (LK.applyRole) LK.applyRole();
  };
  dash.onData(() => LK.applyLock());
  const refresh = () => { LK.applyLock(); ['akun', 'akun-detail', 'login-pesan', 'set-akun-list'].forEach(n => dash.draw(n)); };

  // Layar masuk
  dash.draw('login-pengguna', sel => {
    const us = users() || [];
    const keep = sel.value;
    sel.replaceChildren(new Option('Pilih nama…', ''), ...us.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama))).map(u => new Option(u.nama + (u.cabang ? ' — ' + u.cabang : ''), u.id)));
    sel.value = us.some(u => u.id === keep) ? keep : '';
  });
  dash.draw('login-pesan', el => { const m = LK.loginMsg; el.hidden = !m; el.textContent = m ? m[0] : ''; el.className = 'kas-msg ' + (m && m[1] ? 'ok' : 'bad'); });
  document.querySelectorAll('#login-form').forEach(form => form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const id = form.elements.pengguna.value, pin = form.elements.pin.value;
    const u = (users() || []).find(x => x.id === id);
    if (!u) { LK.loginMsg = ['Pilih nama pengguna dulu.', false]; dash.draw('login-pesan'); return; }
    let ok = false; try { ok = (await hash(u.salt, pin)) === u.hash; } catch (e) {}
    form.elements.pin.value = '';
    if (!ok) { LK.loginMsg = ['PIN salah. Coba lagi.', false]; dash.draw('login-pesan'); return; }
    setS({ id: u.id, exp: Date.now() + LAMA }); last = Date.now(); LK.loginMsg = null; refresh();
  }));
  document.querySelectorAll('#login-pemilik').forEach(b => b.addEventListener('click', () => {
    if (!LK.owner) return;
    setS({ pemilik: true, exp: Date.now() + LAMA }); last = Date.now(); LK.loginMsg = null; refresh();
  }));
  document.querySelectorAll('#tombol-keluar').forEach(b => b.addEventListener('click', () => {
    setS(null); LK.loginMsg = ['Anda sudah keluar.', true]; refresh();
  }));
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { last = Date.now(); }, true));
  setInterval(() => {
    if (LK.sesi && (users() || []).length && Date.now() - last > IDLE) { setS(null); LK.loginMsg = ['Keluar otomatis karena tidak aktif 30 menit.', false]; refresh(); }
  }, 30000);

  // Pengaturan: kelola pengguna
  const pesan = (t, ok) => { LK.akunMsg = t ? [t, ok] : null; dash.draw('set-akun-pesan'); };
  dash.draw('set-akun-pesan', el => { const m = LK.akunMsg; el.hidden = !m; el.textContent = m ? m[0] : ''; el.className = 'kas-msg ' + (m && m[1] ? 'ok' : 'bad'); });
  dash.draw('cab-opsi-semua', sel => {
    const keep = sel.value;
    sel.replaceChildren(new Option('Semua cabang', ''), ...LK.cabs().map(n => new Option(n, n)));
    sel.value = LK.cabs().includes(keep) ? keep : '';
  });
  document.querySelectorAll('#set-akun-form').forEach(form => form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = form.elements, nama = f.nama_pengguna.value.trim(), pin = f.pin_baru.value, peran = f.peran.value, cabang = f.cabang_pengguna.value;
    const us = users() || [];
    if (!nama) { pesan('Nama pengguna belum diisi.', false); return; }
    if (pin.length < 4) { pesan('PIN minimal 4 karakter.', false); return; }
    if (us.some(u => String(u.nama).toLowerCase() === nama.toLowerCase())) { pesan('Nama "' + nama + '" sudah dipakai.', false); return; }
    if (!us.length && peran !== 'Admin') { pesan('Pengguna pertama harus Admin, supaya ada yang bisa mengatur login.', false); return; }
    try {
      const s = salt(), h = await hash(s, pin), id = keyOf(nama) + '-' + s.slice(0, 4);
      const d = await db(); await d.doc('data/pengaturan/akun/' + id).set({ nama, peran, cabang, salt: s, hash: h, dibuat: new Date().toISOString() });
      f.nama_pengguna.value = ''; f.pin_baru.value = '';
      if (!us.length) setS({ id, exp: Date.now() + LAMA });
      pesan('Pengguna "' + nama + '" ditambahkan.' + (!us.length ? ' Login sekarang aktif dan Anda masuk sebagai ' + nama + '.' : ''), true);
    } catch (e) { pesan('Tidak tersimpan. Hanya editor dashboard ini yang bisa menambah pengguna.', false); }
  }));
  dash.draw('set-akun-list', el => {
    const s = dash.data('akun_list');
    if (s.status === 'loading') { LK.msgRow(el, 4, 'Memuat…'); return; }
    if (s.status !== 'ok') { LK.msgRow(el, 4, 'Gagal memuat pengguna.', 'lk-err'); return; }
    const rows = s.data.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama)));
    if (!rows.length) { LK.msgRow(el, 4, 'Belum ada pengguna. Selama kosong, halaman tidak meminta login. Tambahkan pengguna pertama (Admin) untuk mengaktifkan login.'); return; }
    el.replaceChildren(...rows.map(u => {
      const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(u.id);
      LK.td(tr, u.nama + (LK.sesi && LK.sesi.id === u.id ? ' (Anda)' : ''), 'ket'); LK.td(tr, u.peran || 'Pembaca', 'ket'); LK.td(tr, u.cabang || 'Semua cabang', 'ket');
      const act = document.createElement('td'); act.style.whiteSpace = 'nowrap';
      if (LK.admin) {
        if (LK.pinEdit === u.id) {
          const i = document.createElement('input'); i.type = 'password'; i.className = 'kas-in jj-cell'; i.placeholder = 'PIN baru'; i.setAttribute('aria-label', 'PIN baru ' + u.nama);
          act.append(i, ' ', LK.btn('Simpan', async () => {
            if (i.value.length < 4) { pesan('PIN minimal 4 karakter.', false); return; }
            try { const sl = salt(), h = await hash(sl, i.value), d = await db(); await d.doc('data/pengaturan/akun/' + u.id).set({ nama: u.nama, peran: u.peran, cabang: u.cabang || '', salt: sl, hash: h, dibuat: u.dibuat || '' });
              LK.pinEdit = null; pesan('PIN ' + u.nama + ' diganti.', true); }
            catch (e) { pesan('Tidak tersimpan. Hanya editor yang bisa mengganti PIN.', false); }
          }), ' ', LK.btn('Batal', () => { LK.pinEdit = null; dash.draw('set-akun-list'); }));
        } else {
          act.append(LK.btn('Ganti PIN', () => { LK.pinEdit = u.id; dash.draw('set-akun-list'); }), ' ');
          act.append(LK.btn(u.peran === 'Admin' ? 'Jadikan Pembaca' : 'Jadikan Admin', async () => {
            const admins = rows.filter(x => x.peran === 'Admin');
            if (u.peran === 'Admin' && admins.length <= 1) { pesan('Harus ada minimal satu Admin.', false); return; }
            try { const d = await db(); await d.doc('data/pengaturan/akun/' + u.id).set(Object.assign({}, { nama: u.nama, cabang: u.cabang || '', salt: u.salt, hash: u.hash, dibuat: u.dibuat || '' }, { peran: u.peran === 'Admin' ? 'Pembaca' : 'Admin' })); pesan('Peran ' + u.nama + ' diubah.', true); }
            catch (e) { pesan('Tidak tersimpan. Hanya editor yang bisa mengubah peran.', false); }
          }), ' ');
          act.append(LK.btn('Hapus', b => LK.twoStep(b, 'Hapus', async () => {
            const admins = rows.filter(x => x.peran === 'Admin');
            if (u.peran === 'Admin' && admins.length <= 1 && rows.length > 1) { pesan('Jangan hapus Admin terakhir selama masih ada pengguna lain.', false); return; }
            try { const d = await db(); await d.doc('data/pengaturan/akun/' + u.id).delete(); pesan('Pengguna ' + u.nama + ' dihapus.' + (rows.length === 1 ? ' Login dimatikan karena tidak ada pengguna lagi.' : ''), true); }
            catch (e) { pesan('Tidak bisa menghapus. Hanya editor yang bisa menghapus pengguna.', false); }
          })));
        }
      }
      tr.append(act);
      return tr;
    }));
  });
})();
