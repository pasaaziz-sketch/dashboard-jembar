// Pengganti runtime dashboard Claude untuk versi web mandiri (GitHub Pages).
// Data bawaan dimuat dari file CSV/JSON; input disimpan di localStorage browser ini.
(function () {
  const STORE_KEY = 'jembar-data-v1';
  const PARAM_KEY = 'jembar-params-v1';

  // Dataset dari file (data sheet)
  const FILES = {
    harian: 'data/penjualan_harian.csv',
    kategori: 'data/pengeluaran_kategori.csv',
    kanal: 'data/pendapatan_kanal.csv',
    jajanan: 'data/jajanan_harian.csv',
    daftar_gaji: 'data/daftar_gaji.csv'
  };
  // Dataset dari penyimpanan (input)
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
  const SEED = {
    'data/kas/transaksi': 'data/seed/kas_transaksi.json',
    'data/gaji/input': 'data/seed/gaji_input.json',
    'data/pengaturan/cabang': 'data/seed/cabang.json'
  };

  // ---------- Penyimpanan lokal ----------
  let docs = {};
  let memOnly = false;
  const load = () => { try { const t = localStorage.getItem(STORE_KEY); return t ? JSON.parse(t) : null; } catch (e) { memOnly = true; return null; } };
  const save = () => { if (memOnly) return; try { localStorage.setItem(STORE_KEY, JSON.stringify(docs)); } catch (e) { console.warn('Gagal menyimpan', e); } };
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

  const db = {
    doc: path => ({
      get: async () => { const d = docs[clean(path)]; return d ? Object.assign({}, d) : null; },
      set: async data => { docs[clean(path)] = JSON.parse(JSON.stringify(data)); save(); changed(); },
      update: async data => { const p = clean(path); docs[p] = Object.assign({}, docs[p] || {}, JSON.parse(JSON.stringify(data))); save(); changed(); },
      delete: async () => { delete docs[clean(path)]; save(); changed(); }
    }),
    collection: path => ({
      add: async data => { const id = newId(); docs[clean(path) + '/' + id] = JSON.parse(JSON.stringify(data)); save(); changed(); return id; },
      list: async () => rowsOf(path)
    })
  };

  // ---------- Unduhan ----------
  const downloads = {
    save: async ({ filename, data }) => {
      const blob = data instanceof Blob ? data : new Blob([data], { type: /\.pdf$/i.test(filename) ? 'application/pdf' : /\.csv$/i.test(filename) ? 'text/csv;charset=utf-8' : 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  };

  // Tanpa akun Claude: setiap pengunjung menjadi editor data di browsernya sendiri.
  const user = {
    isOwner: async () => false,
    canEdit: async () => true,
    id: async () => null,
    profiles: async () => ({})
  };

  window.claude = {
    use: async name => name === 'db' ? db : name === 'downloads' ? downloads : name === 'user' ? user : null
  };

  // ---------- dash ----------
  const raw = {};        // id -> {status, data}
  const calcs = {};      // id -> {inputs, fn}
  const calcOrder = [];
  const draws = {};      // name -> fn
  const onData = [];
  let params = { cabang: 'Semua', periode: 'Setahun', dari: '', sampai: '' };
  try { Object.assign(params, JSON.parse(localStorage.getItem(PARAM_KEY) || '{}')); } catch (e) {}
  let computed = {};

  const compute = () => {
    computed = {};
    const get = id => {
      if (computed[id]) return computed[id];
      if (raw[id]) return raw[id];
      const c = calcs[id];
      if (!c) return { status: 'error', data: null };
      computed[id] = { status: 'loading', data: null }; // pengaman siklus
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
    calcOrder.forEach(get);
    return get;
  };
  let getter = id => raw[id] || { status: 'loading', data: null };

  const runDraw = name => {
    const fn = draws[name]; if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach(el => {
      try { fn(el); } catch (e) { console.error('Gambar ' + name + ' gagal', e); }
    });
  };
  let pending = false;
  const refresh = () => {
    getter = compute();
    onData.forEach(f => { try { f(); } catch (e) { console.error(e); } });
    Object.keys(draws).forEach(runDraw);
  };
  const changed = () => {
    if (pending) return; pending = true;
    setTimeout(() => { pending = false; refresh(); }, 0);
  };

  window.dash = {
    calc: (id, def) => { calcs[id] = def; calcOrder.push(id); },
    draw: (name, fn) => { if (fn) { draws[name] = fn; if (ready) runDraw(name); } else if (ready) runDraw(name); },
    data: id => getter(id),
    params: () => Object.assign({}, params),
    setParams: p => { params = Object.assign({}, params, p); try { localStorage.setItem(PARAM_KEY, JSON.stringify(params)); } catch (e) {} changed(); },
    onData: f => { onData.push(f); },
    setLink: id => { try { history.replaceState(null, '', '#' + id); } catch (e) { location.hash = id; } }
  };
  let ready = false;

  // ---------- Muat data ----------
  const NUM = /^-?\d+(\.\d+)?$/;
  const parseCSV = text => {
    const rows = d3.csvParse(text.replace(/^﻿/, '').replace(/\r\n?/g, '\n'));
    return rows.map(r => { const o = {}; Object.keys(r).forEach(k => { const v = r[k]; o[k] = NUM.test(v) ? Number(v) : v; }); return o; });
  };
  const fetchText = async url => { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.text(); };

  const start = async () => {
    const saved = load();
    if (saved) docs = saved;
    else {
      for (const [col, url] of Object.entries(SEED)) {
        try {
          const list = JSON.parse(await fetchText(url));
          list.forEach(r => { const d = Object.assign({}, r); const id = d.id || newId(); delete d.id; docs[col + '/' + id] = d; });
        } catch (e) { console.warn('Data awal tidak dimuat', url, e); }
      }
      save();
    }
    Object.keys(STORES).forEach(id => { Object.defineProperty(raw, id, { enumerable: true, get: () => ({ status: 'ok', data: rowsOf(STORES[id]) }) }); });
    ready = true;
    refresh();
    await Promise.all(Object.entries(FILES).map(async ([id, url]) => {
      try { raw[id] = { status: 'ok', data: parseCSV(await fetchText(url)) }; }
      catch (e) { console.error(e); raw[id] = { status: 'error', data: null }; }
    }));
    refresh();
  };

  // Cadangan: ekspor dan impor semua input
  window.JembarCadangan = {
    ekspor: () => downloads.save({ filename: 'cadangan-jembar-' + new Date().toISOString().slice(0, 10) + '.json', data: JSON.stringify(docs, null, 1) }),
    impor: async file => { const d = JSON.parse(await file.text()); if (!d || typeof d !== 'object') throw new Error('File tidak valid'); docs = d; save(); changed(); },
    reset: () => { try { localStorage.removeItem(STORE_KEY); } catch (e) {} location.reload(); }
  };

  window.addEventListener('DOMContentLoaded', () => { start(); });
})();
