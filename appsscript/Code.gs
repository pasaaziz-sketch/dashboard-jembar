/**
 * Laporan Keuangan Jembar — server Google Apps Script.
 *
 * Data disimpan di spreadsheet tempat skrip ini dipasang:
 *  - tab "DB"          : semua input (buku kas, gaji, jajanan, pengaturan, pengguna)
 *  - tab "sheet_..."   : data dari laporan Google Sheet (penjualan harian, gaji, dll.)
 * Tampilan website diambil dari GitHub (appsscript/app.html) dan disimpan di cache.
 *
 * Cara pasang: lihat appsscript/PANDUAN.md
 */

var REPO_RAW = 'https://raw.githubusercontent.com/pasaaziz-sketch/dashboard-jembar/main/';
var APP_URL = REPO_RAW + 'appsscript/app.html';
var DB_TAB = 'DB';
var SESI_JAM = 12;
var FILES = {
  harian: 'sheet_harian',
  kategori: 'sheet_kategori',
  kanal: 'sheet_kanal',
  jajanan: 'sheet_jajanan',
  daftar_gaji: 'sheet_gaji'
};
var CSV_ASAL = {
  harian: 'data/sheet/penjualan_harian.csv',
  kategori: 'data/sheet/pengeluaran_kategori.csv',
  kanal: 'data/sheet/pendapatan_kanal.csv',
  jajanan: 'data/sheet/jajanan_harian.csv',
  daftar_gaji: 'data/sheet/daftar_gaji.csv'
};
var SEED = {
  'data/kas/transaksi': 'data/input/kas_transaksi.json',
  'data/gaji/input': 'data/input/gaji_input.json',
  'data/pengaturan/cabang': 'data/input/cabang.json'
};
var AKUN = 'data/pengaturan/akun/';

// ---------------------------------------------------------------- Website

function doGet() {
  var html = ambilTampilan_();
  return HtmlService.createHtmlOutput(html)
    .setTitle(judulWeb_())
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

function ambilTampilan_() {
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get('app_n') || 0);
  if (n) {
    var parts = cache.getAll(Array.apply(null, Array(n)).map(function (_, i) { return 'app_' + i; }));
    var out = [];
    for (var i = 0; i < n; i++) { if (parts['app_' + i] == null) { out = null; break; } out.push(parts['app_' + i]); }
    if (out) return out.join('');
  }
  var html = UrlFetchApp.fetch(APP_URL + '?t=' + Date.now()).getContentText('UTF-8');
  var size = 90000, map = {}, k = 0;
  for (var p = 0; p < html.length; p += size) map['app_' + (k++)] = html.slice(p, p + size);
  map.app_n = String(k);
  try { cache.putAll(map, 6 * 3600); } catch (e) {}
  return html;
}

/** Jalankan dari editor bila tampilan di GitHub sudah diperbarui dan ingin langsung dipakai. */
function perbaruiTampilan() {
  CacheService.getScriptCache().remove('app_n');
  ambilTampilan_();
}

function judulWeb_() {
  try {
    var d = bacaDb_().docs['data/pengaturan/umum'];
    if (d && d.judul) return d.judul;
  } catch (e) {}
  return 'Laporan Keuangan Jembar 2026';
}

// ---------------------------------------------------------------- Pemasangan

/** Jalankan SEKALI dari editor: membuat tab DB dan tab data sheet. */
function pasang() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var db = ss.getSheetByName(DB_TAB);
  if (!db) {
    db = ss.insertSheet(DB_TAB);
    db.getRange(1, 1, 1, 3).setValues([['path', 'data', 'diubah']]).setFontWeight('bold');
    db.setFrozenRows(1);
    db.getRange('A:C').setNumberFormat('@');
    var rows = [];
    Object.keys(SEED).forEach(function (col) {
      var list = JSON.parse(UrlFetchApp.fetch(REPO_RAW + SEED[col]).getContentText('UTF-8'));
      list.forEach(function (r) {
        var d = JSON.parse(JSON.stringify(r)); var id = d.id; delete d.id;
        rows.push([col + '/' + id, JSON.stringify(d), new Date().toISOString()]);
      });
    });
    if (rows.length) db.getRange(2, 1, rows.length, 3).setValues(rows);
  }
  Object.keys(FILES).forEach(function (id) {
    if (ss.getSheetByName(FILES[id])) return;
    var text = UrlFetchApp.fetch(REPO_RAW + CSV_ASAL[id]).getContentText('UTF-8').replace(/^﻿/, '');
    var data = Utilities.parseCsv(text.replace(/\r\n?/g, '\n').trim());
    var sh = ss.insertSheet(FILES[id]);
    var w = data[0].length;
    data = data.map(function (r) { while (r.length < w) r.push(''); return r.slice(0, w); });
    var rng = sh.getRange(1, 1, data.length, w);
    rng.setNumberFormat('@');
    rng.setValues(data);
    sh.getRange(1, 1, 1, w).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  var awal = ss.getSheetByName('Sheet1') || ss.getSheetByName('Lembar1');
  if (awal && ss.getSheets().length > 1 && awal.getLastRow() === 0) ss.deleteSheet(awal);
  perbaruiTampilan();
  return 'Selesai. Sekarang Deploy → New deployment → Web app.';
}

// ---------------------------------------------------------------- Penyimpanan

function bacaDb_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DB_TAB);
  if (!sh) throw new Error('Tab DB belum ada. Jalankan fungsi pasang() dulu.');
  var n = sh.getLastRow() - 1, docs = {}, baris = {};
  if (n > 0) {
    sh.getRange(2, 1, n, 2).getValues().forEach(function (r, i) {
      if (!r[0]) return;
      try { docs[r[0]] = JSON.parse(r[1]); baris[r[0]] = i + 2; } catch (e) {}
    });
  }
  return { sh: sh, docs: docs, baris: baris };
}

function bacaFile_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), out = {};
  Object.keys(FILES).forEach(function (id) {
    var sh = ss.getSheetByName(FILES[id]);
    out[id] = sh && sh.getLastRow() > 0 ? sh.getDataRange().getDisplayValues() : null;
  });
  return out;
}

function adaAkun_(docs) {
  return Object.keys(docs).some(function (k) { return k.indexOf(AKUN) === 0; });
}

function akunPublik_(docs) {
  return Object.keys(docs).filter(function (k) { return k.indexOf(AKUN) === 0; }).map(function (k) {
    var d = docs[k];
    return { id: k.slice(AKUN.length), nama: d.nama, peran: d.peran, cabang: d.cabang || '' };
  });
}

function tanpaRahasia_(docs) {
  var out = {};
  Object.keys(docs).forEach(function (k) {
    if (k.indexOf(AKUN) === 0) {
      var d = JSON.parse(JSON.stringify(docs[k])); delete d.salt; delete d.hash; out[k] = d;
    } else out[k] = docs[k];
  });
  return out;
}

// ---------------------------------------------------------------- Sesi

function hex_(bytes) {
  return bytes.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function cekToken_(token, docs) {
  if (!token) return null;
  var p = PropertiesService.getScriptProperties(), raw = p.getProperty('tok_' + token);
  if (!raw) return null;
  var s = JSON.parse(raw);
  if (s.exp < Date.now() || !docs[AKUN + s.id]) { p.deleteProperty('tok_' + token); return null; }
  var d = docs[AKUN + s.id];
  return { id: s.id, nama: d.nama, peran: d.peran || 'Pembaca', cabang: d.cabang || '' };
}

function buatToken_(id) {
  var p = PropertiesService.getScriptProperties(), now = Date.now();
  var all = p.getProperties();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('tok_') === 0) { try { if (JSON.parse(all[k]).exp < now) p.deleteProperty(k); } catch (e) { p.deleteProperty(k); } }
  });
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  p.setProperty('tok_' + token, JSON.stringify({ id: id, exp: now + SESI_JAM * 3600 * 1000 }));
  return token;
}

// ---------------------------------------------------------------- API untuk halaman

/** Memuat semua data. Bila login aktif dan token tidak sah, hanya daftar nama pengguna yang dikirim. */
function muat(token) {
  var db = bacaDb_(), docs = db.docs;
  if (adaAkun_(docs)) {
    var sesi = cekToken_(token, docs);
    if (!sesi) return { locked: true, akun: akunPublik_(docs) };
    return { locked: false, sesi: sesi, docs: tanpaRahasia_(docs), files: bacaFile_() };
  }
  return { locked: false, sesi: null, docs: docs, files: bacaFile_() };
}

function masuk(id, pin) {
  Utilities.sleep(400);
  var docs = bacaDb_().docs, u = docs[AKUN + id];
  if (!u || !u.salt) return { ok: false };
  var h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, u.salt + ':' + pin, Utilities.Charset.UTF_8));
  if (h !== u.hash) return { ok: false };
  return { ok: true, token: buatToken_(id) };
}

function keluar(token) {
  if (token) PropertiesService.getScriptProperties().deleteProperty('tok_' + token);
  return true;
}

/** ops: [{op:'set'|'del', path, data}] */
function tulis(token, ops) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var db = bacaDb_(), docs = db.docs, sh = db.sh;
    var login = adaAkun_(docs), tokenBaru = null;
    if (login) {
      var sesi = cekToken_(token, docs);
      if (!sesi) throw new Error('Sesi berakhir. Silakan masuk lagi.');
      if (sesi.peran !== 'Admin') throw new Error('Hanya admin yang bisa menyimpan.');
    }
    var now = new Date().toISOString();
    ops.forEach(function (o) {
      var path = String(o.path || '').replace(/^\/+|\/+$/g, '');
      if (!/^data\/[A-Za-z0-9_.~:@+\-\/]+$/.test(path)) throw new Error('Path tidak sah: ' + path);
      if (o.op === 'del') {
        var r = db.baris[path];
        if (r) { sh.getRange(r, 1, 1, 3).clearContent(); delete db.baris[path]; }
        delete docs[path];
        return;
      }
      var data = o.data || {};
      if (path.indexOf(AKUN) === 0 && docs[path] && !data.hash) { data.salt = docs[path].salt; data.hash = docs[path].hash; }
      var json = JSON.stringify(data);
      if (json.length > 45000) throw new Error('Data terlalu besar.');
      if (db.baris[path]) sh.getRange(db.baris[path], 1, 1, 3).setValues([[path, json, now]]);
      else { sh.appendRow([path, json, now]); db.baris[path] = sh.getLastRow(); }
      docs[path] = data;
      if (!login && path.indexOf(AKUN) === 0 && data.peran === 'Admin') tokenBaru = buatToken_(path.slice(AKUN.length));
    });
    if (!adaAkun_(docs)) tokenBaru = '';
    return { ok: true, token: tokenBaru };
  } finally {
    lock.releaseLock();
  }
}
