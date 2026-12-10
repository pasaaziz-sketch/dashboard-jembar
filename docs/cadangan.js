// Tombol cadangan data (khusus versi web mandiri)
(function () {
  const msg = (t, ok) => {
    const p = document.getElementById('cad-pesan'); if (!p) return;
    p.hidden = false; p.textContent = t; p.className = 'kas-msg ' + (ok ? 'ok' : 'bad');
  };
  const ek = document.getElementById('cad-ekspor');
  if (ek) ek.addEventListener('click', async () => { await JembarCadangan.ekspor(); msg('File cadangan diunduh.', true); });
  const f = document.getElementById('cad-file');
  if (f) f.addEventListener('change', async () => {
    const file = f.files && f.files[0]; if (!file) return;
    try { await JembarCadangan.impor(file); msg('Data dipulihkan dari ' + file.name + '.', true); }
    catch (e) { msg('File cadangan tidak bisa dibaca.', false); }
    f.value = '';
  });
  const rs = document.getElementById('cad-reset');
  if (rs) rs.addEventListener('click', () => LK.twoStep(rs, 'Hapus semua input di browser ini', () => JembarCadangan.reset()));
})();
