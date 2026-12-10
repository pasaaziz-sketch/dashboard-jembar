// Pengganti runtime dashboard Claude untuk versi Google Apps Script.
// Semua data dibaca dan ditulis ke Google Sheet lewat google.script.run.
(function () {
  const TOKEN_KEY = 'jembar-token';
  const SESI_KEY = 'jembar-sesi';
  const PARAM_KEY = 'jembar-params-v1';
  const FILE_IDS = ['harian', 'kategori', 'kanal', 'jajanan', 'daftar_gaji'];
  const STORES = {
    transaksi: 'data/kas/transaksi',
    kas_setting: 'data/kas/pengaturan',
    kas_saldo: 'data/kas/saldo_awal',
    gaji_input: 'data/gaji/input',
    gaji_koreksi: 'data/gaji/koreksi',
    jajanan_input: 'data/jajanan/input',
    jajanan_koreksi: 'data/jajanan/koreksi',
    cabang_list: 'data/pengaturan/cabang',
    pengaturan_umum: 'data/pengaturan/umum',
    admin_list: 'data/pengaturan/admin',
    akun_list: 'data/pengaturan/akun'
  };

  const ls = {
    get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  };

  const call = (fn, ...args) => new Promise((ok, fail) => {
    if (!window.google || !google.script || !google.script.run) { fail(new Error('Server tidak tersedia')); return; }
    google.script.run.withSuccessHandler(ok).withFailureHandler(fail)[fn](...args);
  });

  // ---------- Data ----------
  let docs = {};
  let gagalMuat = false;
  let loaded = false;
  let files = {};
  let busy = 0;
  const clean = p => String(p).replace(/^\/+|\/+$/g, '');
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const rowsOf = path => {
    path = clean(path);
    const out = [];
    if (docs[path]) out.push(Object.assign({ id: path.split('/').pop() }, docs[path]));
    const pre = path + '/';
    Object.keys(docs).forEach(k => {
      if (k.startsWith(pre) && !k.slice(pre.length).includes('/')) out.push(Object.assign({ id: k.slice(pre.length) }, docs[k]));
    });
    return out;
  };

  const NUM = /^-?\d+(\.\d+)?$/;
  const tabel = grid => {
    if (!grid || !grid.length) return [];
    const head = grid[0].map(h => String(h).trim());
    return grid.slice(1).filter(r => r.some(v => v !== '' && v != null)).map(r => {
      const o = {}; head.forEach((h, i) => { if (!h) return; const v = r[i] == null ? '' : String(r[i]); o[h] = NUM.test(v) ? Number(v) : v; }); return o;
    });
  };

  let lastSig = '';
  const terima = res => {
    const sig = JSON.stringify([res.locked, res.docs || res.akun, res.files || null]);
    if (loaded && sig === lastSig) return;
    lastSig = sig;
    if (res.locked) {
      ls.set(SESI_KEY, null); ls.set(TOKEN_KEY, null);
      docs = {};
      (res.akun || []).forEach(a => { docs['data/pengaturan/akun/' + a.id] = { nama: a.nama, peran: a.peran, cabang: a.cabang }; });
      files = {};
      FILE_IDS.forEach(id => { files[id] = { status: 'ok', data: [] }; });
    } else {
      docs = res.docs || {};
      files = {};
      FILE_IDS.forEach(id => {
        const g = res.files && res.files[id];
        files[id] = g ? { status: 'ok', data: tabel(g) } : { status: 'error', data: null };
      });
      if (res.sesi) {
        let s = null; try { s = JSON.parse(ls.get(SESI_KEY) || 'null'); } catch (e) {}
        if (!s || s.id !== res.sesi.id || !(s.exp > Date.now())) ls.set(SESI_KEY, JSON.stringify({ id: res.sesi.id, exp: Date.now() + 12 * 3600 * 1000 }));
      }
    }
    loaded = true;
    changed();
  };

  const muat = async () => {
    try { terima(await call('muat', ls.get(TOKEN_KEY) || '')); }
    catch (e) {
      console.error(e);
      if (!loaded) { gagalMuat = true; changed(); }
    }
  };

  const kirim = async ops => {
    busy++;
    try {
      const res = await call('tulis', ls.get(TOKEN_KEY) || '', ops);
      if (res && typeof res.token === 'string') ls.set(TOKEN_KEY, res.token || null);
      ops.forEach(o => { if (o.op === 'del') delete docs[o.path]; else docs[o.path] = JSON.parse(JSON.stringify(o.data)); });
      changed();
    } catch (e) {
      console.error(e);
      if (/Sesi berakhir/.test(String(e && e.message))) { setTimeout(muat, 0); }
      throw e;
    } finally { busy--; }
  };

  const db = {
    doc: path => ({
      get: async () => { const d = docs[clean(path)]; return d ? Object.assign({}, d) : null; },
      set: data => kirim([{ op: 'set', path: clean(path), data: JSON.parse(JSON.stringify(data)) }]),
      update: data => kirim([{ op: 'set', path: clean(path), data: Object.assign({}, docs[clean(path)] || {}, JSON.parse(JSON.stringify(data))) }]),
      delete: () => kirim([{ op: 'del', path: clean(path) }])
    }),
    collection: path => ({
      add: async data => { const id = newId(); await kirim([{ op: 'set', path: clean(path) + '/' + id, data: JSON.parse(JSON.stringify(data)) }]); return id; },
      list: async () => rowsOf(path)
    })
  };

  const downloads = {
    save: async ({ filename, data }) => {
      const blob = data instanceof Blob ? data : new Blob([data], { type: /\.pdf$/i.test(filename) ? 'application/pdf' : /\.csv$/i.test(filename) ? 'text/csv;charset=utf-8' : 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename; a.target = '_blank'; a.rel = 'noopener';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
  };

  const user = { isOwner: async () => false, canEdit: async () => true, id: async () => null, profiles: async () => ({}) };
  window.claude = { use: async name => name === 'db' ? db : name === 'downloads' ? downloads : name === 'user' ? user : null };

  // Dipakai login.js versi Apps Script
  window.JembarServer = {
    masuk: async (id, pin) => {
      const r = await call('masuk', id, pin);
      if (!r || !r.ok) return false;
      ls.set(TOKEN_KEY, r.token);
      ls.set(SESI_KEY, JSON.stringify({ id, exp: Date.now() + 12 * 3600 * 1000 }));
      await muat();
      return true;
    },
    keluar: () => { const t = ls.get(TOKEN_KEY); ls.set(TOKEN_KEY, null); if (t) call('keluar', t).catch(() => {}).then(muat); },
    muatUlang: () => muat()
  };

  // ---------- dash ----------
  const calcs = {}, calcOrder = [], draws = {}, onData = [];
  let params = { cabang: 'Semua', periode: 'Setahun', dari: '', sampai: '' };
  try { Object.assign(params, JSON.parse(ls.get(PARAM_KEY) || '{}')); } catch (e) {}

  const raw = id => {
    if (STORES[id]) return loaded ? { status: 'ok', data: rowsOf(STORES[id]) } : { status: gagalMuat ? 'error' : 'loading', data: null };
    if (files[id]) return files[id];
    return { status: gagalMuat ? 'error' : 'loading', data: null };
  };
  let computed = {};
  const get = id => {
    if (computed[id]) return computed[id];
    const c = calcs[id];
    if (!c) return raw(id);
    computed[id] = { status: 'loading', data: null };
    const ins = c.inputs.map(get);
    let res;
    if (ins.some(x => x.status === 'error')) res = { status: 'error', data: null };
    else if (ins.some(x => x.status !== 'ok')) res = { status: 'loading', data: null };
    else {
      try { res = { status: 'ok', data: c.fn(...ins.map(x => x.data)) }; }
      catch (e) { console.error('Perhitungan ' + id + ' gagal', e); res = { status: 'error', data: null }; }
    }
    computed[id] = res;
    return res;
  };

  let ready = false;
  const runDraw = name => {
    const fn = draws[name]; if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach(el => { try { fn(el); } catch (e) { console.error('Gambar ' + name + ' gagal', e); } });
  };
  const refresh = () => {
    computed = {};
    calcOrder.forEach(get);
    onData.forEach(f => { try { f(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(runDraw);
  };
  let pending = false;
  const changed = () => {
    if (!ready || pending) return; pending = true;
    setTimeout(() => { pending = false; refresh(); }, 0);
  };

  window.dash = {
    calc: (id, def) => { calcs[id] = def; calcOrder.push(id); },
    draw: (name, fn) => { if (fn) draws[name] = fn; if (ready) runDraw(name); },
    data: id => get(id),
    params: () => Object.assign({}, params),
    setParams: p => { params = Object.assign({}, params, p); ls.set(PARAM_KEY, JSON.stringify(params)); changed(); },
    onData: f => { onData.push(f); },
    setLink: () => {}
  };

  const start = () => {
    ready = true;
    refresh();
    muat();
    // Ambil data terbaru dari perangkat lain setiap menit
    setInterval(() => { if (!document.hidden && !busy) muat(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy && loaded) muat(); });
  };
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
