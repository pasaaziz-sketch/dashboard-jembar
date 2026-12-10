(function(){
  const L = d3.formatLocale({decimal: ',', thousands: '.', grouping: [3], currency: ['Rp ', '']});
  const f0 = L.format(',.0f'), f1 = L.format(',.1f'), f2 = L.format(',.2f');
  const BULAN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const NAMA = {Jan:'Januari',Feb:'Februari',Mar:'Maret',Apr:'April',Mei:'Mei',Jun:'Juni',Jul:'Juli',Agu:'Agustus',Sep:'September',Okt:'Oktober',Nov:'November',Des:'Desember',Setahun:'Setahun'};
  const LK = window.LK = {
    BULAN, NAMA,
    col: ['#1e3a8a', '#93c5fd', '#0284c7'],
    rp: v => (v < 0 ? '−' : '') + 'Rp ' + f0(Math.abs(v)),
    rpS: v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; if (a >= 1e9) return s + 'Rp ' + f2(a/1e9) + ' M'; if (a >= 1e6) return s + 'Rp ' + f1(a/1e6) + ' jt'; if (a >= 1e3) return s + 'Rp ' + f0(a/1e3) + ' rb'; return s + 'Rp ' + f0(a); },
    axS: v => { const a = Math.abs(v); if (a >= 1e9) return f1(v/1e9) + ' M'; if (a >= 1e6) return f0(v/1e6) + ' jt'; if (a >= 1e3) return f0(v/1e3) + ' rb'; return f0(v); },
    pct: v => f1(v) + '%',
    tgl: s => { if (!s) return '—'; const [y,m,d] = String(s).split('-').map(Number); return d + ' ' + BULAN[m-1] + ' ' + y; },
    w: (k,v) => encodeURIComponent(k) + '=' + encodeURIComponent(v),
    key: (...v) => v.map(x => encodeURIComponent(x)).join(','),
    num: v => Number(String(v || '').replace(/[^0-9]/g, '')) || 0,
    fmtN: n => n ? Number(n).toLocaleString('id-ID') : '',
    today: () => { try { return new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Jakarta'}); } catch (e) { return new Date().toISOString().slice(0, 10); } },
    span: (src, field, where, text, cls) => { const s = document.createElement('span'); s.dataset.source = src; s.dataset.field = field; if (where) s.dataset.where = where; s.textContent = text; if (cls) s.className = cls; return s; },
    state: (el, st) => { if (st === 'loading') { el.textContent = '—'; return false; } el.classList.remove('dash-skeleton'); if (st !== 'ok') { el.textContent = st === 'error' ? 'Gagal memuat data.' : '—'; if (st === 'error') el.classList.add('lk-err'); return false; } return true; },
    cab: () => dash.params().cabang || 'Semua',
    per: () => dash.params().periode || 'Setahun',
    cabLabel: c => c === 'Semua' ? 'Semua cabang' : c,
    mon: t => Number(String(t || '').slice(5, 7)),
    btn: (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'kas-del'; b.textContent = label; b.addEventListener('click', ev => { ev.stopPropagation(); fn(b); }); return b; },
    twoStep: (b, label, run) => { if (!b.classList.contains('yakin')) { b.classList.add('yakin'); b.textContent = 'Yakin?'; setTimeout(() => { b.classList.remove('yakin'); b.textContent = label; }, 4000); return; } run(); },
    msgRow: (el, cols, t, cls) => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols; td.className = cls || 'kas-empty'; td.textContent = t; tr.append(td); el.replaceChildren(tr); },
    td: (tr, t, c) => { const td = document.createElement('td'); td.textContent = t; if (c) td.className = c; tr.append(td); return td; },
    tipShow: (tip, box, x, y, html) => {
      tip.replaceChildren(...html); tip.hidden = false;
      const bw = box.clientWidth, tw = tip.offsetWidth;
      let left = x + 12; if (left + tw > bw) left = Math.max(0, x - tw - 12);
      tip.style.left = left + 'px'; tip.style.top = Math.max(0, y - 10) + 'px';
    },
    tipRows: (title, rows) => {
      const t = document.createElement('div'); t.className = 't'; t.textContent = title;
      return [t, ...rows.map(([k, v]) => { const r = document.createElement('div'); r.className = 'r'; const a = document.createElement('span'); a.textContent = k; const b = document.createElement('span'); b.textContent = v; r.append(a, b); return r; })];
    }
  };

  // Cabang dan periode laporan adalah filter halaman, jadi semua gambar ikut berubah.
  document.querySelectorAll('.lk-chip[data-cab]').forEach(b => b.addEventListener('click', () => dash.setParams({ cabang: b.dataset.cab })));
  document.querySelectorAll('#lk-cabang').forEach(s => s.addEventListener('change', () => dash.setParams({ cabang: s.value })));
  document.querySelectorAll('#lk-periode').forEach(s => s.addEventListener('change', () => {
    if (s.value !== 'Kustom') { dash.setParams({ periode: s.value }); return; }
    const p = dash.params(), t = LK.today(), awal = t.slice(0, 8) + '01';
    dash.setParams({ periode: 'Kustom', dari: p.dari || awal, sampai: p.sampai || t });
  }));
  const tglOk = i => i.value && i.validity.valid;
  document.querySelectorAll('#lk-dari, #lk-sampai').forEach(i => {
    i.addEventListener('change', () => {
      if (!tglOk(i)) return;
      const p = dash.params(); let dari = i.id === 'lk-dari' ? i.value : p.dari, sampai = i.id === 'lk-sampai' ? i.value : p.sampai;
      if (dari && sampai && dari > sampai) { if (i.id === 'lk-dari') sampai = dari; else dari = sampai; }
      dash.setParams({ periode: 'Kustom', dari, sampai });
    });
    i.addEventListener('blur', () => { const p = dash.params(); i.value = (i.id === 'lk-dari' ? p.dari : p.sampai) || ''; });
  });
  LK.rentangLabel = () => { const p = dash.params(); return LK.tgl(p.dari) + ' – ' + LK.tgl(p.sampai); };
  dash.onData(() => {
    const c = LK.cab();
    document.querySelectorAll('.lk-chip[data-cab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cab === c ? 'true' : 'false'));
    document.querySelectorAll('th.col-cab').forEach(th => { th.hidden = c !== 'Semua'; });
    document.querySelectorAll('#lk-periode').forEach(s => { if (document.activeElement !== s) s.value = LK.per(); });
    const kus = LK.per() === 'Kustom', pr = dash.params();
    document.querySelectorAll('#lk-rentang, #lk-hint-rentang').forEach(e => { e.hidden = !kus; });
    document.querySelectorAll('#lk-hint-bulan').forEach(e => { e.hidden = kus; });
    document.querySelectorAll('#lk-dari').forEach(i => { if (document.activeElement !== i) i.value = pr.dari || ''; });
    document.querySelectorAll('#lk-sampai').forEach(i => { if (document.activeElement !== i) i.value = pr.sampai || ''; });
    document.querySelectorAll('#lk-cabang').forEach(s => { if (document.activeElement !== s) s.value = c; });
    if (LK.applyRole) LK.applyRole();
    document.querySelectorAll('select.cab-pilih').forEach(s => { if (c !== 'Semua' && document.activeElement !== s) s.value = c; });
  });
  document.querySelectorAll('.lk-sw[data-i]').forEach(e => { e.style.background = LK.col[+e.dataset.i]; });
  document.querySelectorAll('.admin-only').forEach(e => { e.hidden = true; });
  document.querySelectorAll('.lk').forEach(e => { e.style.setProperty('--lk-a', LK.col[0]); e.style.setProperty('--lk-b', LK.col[1]); e.style.setProperty('--lk-c', LK.col[2]); });
  dash.draw('lbl', el => { const p = LK.per(); el.textContent = p === 'Setahun' ? 'setahun' : p === 'Kustom' ? LK.rentangLabel() : LK.NAMA[p]; });
  dash.draw('lbl-cab', el => { el.textContent = LK.cabLabel(LK.cab()); });
  dash.draw('t-cab', el => { el.textContent = LK.cabLabel(LK.cab()); });

  // Daftar cabang dari menu Pengaturan
  LK.cabs = () => { const s = dash.data('daftar_cabang'); return s.status === 'ok' ? s.data.map(r => r.nama) : []; };
  dash.draw('cab-top', sel => {
    const c = LK.cab(), list = LK.cabs();
    const opts = [new Option('Semua cabang', 'Semua'), ...list.map(n => new Option(n, n))];
    if (c !== 'Semua' && !list.includes(c)) opts.push(new Option(c + ' (disembunyikan)', c));
    sel.replaceChildren(...opts); sel.value = c;
  });
  dash.draw('cab-opsi', sel => {
    const keep = sel.value || (LK.cab() !== 'Semua' ? LK.cab() : '');
    sel.replaceChildren(new Option('Pilih cabang…', ''), ...LK.cabs().map(n => new Option(n, n)));
    sel.value = LK.cabs().includes(keep) ? keep : '';
  });

  // Judul website
  const umum = () => { const s = dash.data('pengaturan_umum'); return s.status === 'ok' && s.data[0] ? s.data[0] : {}; };
  dash.draw('judul-web', el => { const u = umum(); el.textContent = u.judul || 'Laporan Keuangan Jembar 2026'; });
  dash.draw('subjudul-web', el => { const u = umum(); el.textContent = u.subjudul || 'Jembar · Laporan Keuangan'; });

  // Akun & peran. Masuk dan keluar memakai akun Claude; halaman ini hanya membaca siapa yang membuka.
  LK.admin = false; LK.me = null; LK.u = null; LK.owner = false; LK.editor = false; LK.myName = '';
  LK.adminIds = () => { const s = dash.data('admin_list'); return s.status === 'ok' ? s.data.map(r => r.user_id).filter(Boolean) : []; };
  LK.applyRole = () => {
    const ids = LK.adminIds(), was = LK.admin, ak = dash.data('akun_list'), adaAkun = ak.status === 'ok' && Array.isArray(ak.data) && ak.data.length > 0;
    LK.admin = adaAkun ? !!(LK.sesi && LK.sesi.peran === 'Admin') : !!(LK.owner || (LK.me && ids.includes(LK.me)) || (!ids.length && LK.editor));
    document.querySelectorAll('.admin-only').forEach(e => { e.hidden = !LK.admin; });
    document.querySelectorAll('.viewer-only').forEach(e => { e.hidden = LK.admin; });
    if (was !== LK.admin) ['kas-tbl', 'jj-tbl', 'gj-tbl', 'akun', 'akun-detail', 'set-cabang', 'set-admin'].forEach(n => dash.draw(n));
  };
  LK.roleLabel = () => LK.sesi ? (LK.sesi.pemilik ? 'Pemilik' : LK.sesi.peran) : LK.owner ? 'Pemilik' : LK.admin ? 'Admin' : 'Pembaca';
  claude.use('user').then(async u => {
    LK.u = u;
    if (u) {
      try { LK.owner = !!(await u.isOwner()); } catch (e) {}
      try { LK.editor = !!(await u.canEdit()); } catch (e) {}
      try { LK.me = await u.id(); } catch (e) {}
      try { if (LK.me) { const ps = await u.profiles([LK.me]); LK.myName = (ps && ps[LK.me] && ps[LK.me].name) || ''; } } catch (e) {}
    }
    if (LK.applyLock) LK.applyLock(); LK.applyRole(); dash.draw('akun'); dash.draw('akun-detail');
  }).catch(() => { LK.applyRole(); });
  dash.draw('akun', el => {
    el.replaceChildren();
    const dot = document.createElement('span'); dot.className = 'lk-akun-dot' + (LK.admin ? ' on' : '');
    const t = document.createElement('span'); t.textContent = ((LK.sesi && LK.sesi.nama) || LK.myName || 'Anda') + ' · ' + LK.roleLabel();
    el.append(dot, t); el.title = 'Masuk dengan akun Claude';
  });

  // Tab
  const TABS = ['laporan', 'jajanan', 'gaji', 'slip', 'pengaturan'];
  LK.showTab = (id, link) => {
    if (!TABS.includes(id)) id = 'laporan';
    TABS.forEach(t => document.querySelectorAll('section.lk-tab#' + t).forEach(s => { s.hidden = t !== id; }));
    document.querySelectorAll('.lk-tabbtn[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === id ? 'true' : 'false'));
    if (link !== false) dash.setLink(id);
  };
  document.querySelectorAll('.lk-tabbtn[data-tab]').forEach(b => b.addEventListener('click', () => LK.showTab(b.dataset.tab)));
  const h = (location.hash || '').replace('#', '');
  if (TABS.includes(h)) LK.showTab(h, false);
  let before = null;
  window.addEventListener('beforeprint', () => { if (before) return; before = TABS.find(t => { const s = document.querySelector('section.lk-tab#' + t); return s && !s.hidden; }) || 'laporan';
    TABS.forEach(t => document.querySelectorAll('section.lk-tab#' + t).forEach(s => { s.hidden = false; })); });
  window.addEventListener('afterprint', () => { if (before) { LK.showTab(before, false); before = null; } });
})();
