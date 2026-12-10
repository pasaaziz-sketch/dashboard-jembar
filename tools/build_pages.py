"""Bangun versi web mandiri (folder docs/) dari kode dashboard Claude (folder dashboard/).

Jalankan dari akar repo:  python3 tools/build_pages.py
"""
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "dashboard"
OUT = ROOT / "docs"

SCRIPTS = ["core.js", "calc.js", "laporan.js", "kas.js", "jajanan.js",
           "gaji.js", "pengaturan.js", "login.js", "export.js"]


def section(html, sec_id):
    """Cari <section ... id="sec_id"> ... </section> yang seimbang."""
    m = re.search(r'\n[ \t]*<section[^>]*id="%s"[^>]*>' % re.escape(sec_id), html)
    if not m:
        raise SystemExit("bagian tidak ditemukan: " + sec_id)
    depth, i = 0, m.start()
    for t in re.finditer(r"<section\b|</section>", html[m.start():]):
        depth += 1 if t.group(0) == "<section" else -1
        if depth == 0:
            return m.start(), m.start() + t.end()
    raise SystemExit("bagian tidak seimbang: " + sec_id)


def replace_once(html, old, new):
    if old not in html:
        raise SystemExit("teks tidak ditemukan: " + old[:60])
    return html.replace(old, new, 1)


def main():
    body = (SRC / "index.html").read_text(encoding="utf-8")
    body = re.sub(r'<meta name="dash-[^>]*>\n', "", body)
    body = body.replace('<link rel="stylesheet" href="app.css">\n', "")
    body = re.sub(r'<script src="[a-z]+\.js"></script>\n?', "", body).rstrip()

    # Bagian yang bergantung pada akun Claude diganti dengan bagian cadangan data
    a, b = section(body, "set-akun")
    cadangan = '''
    <section class="lk-sec" id="set-cadangan">
      <h2>Penyimpanan &amp; cadangan data</h2>
      <p class="lk-note">Di versi web ini, semua input (buku kas, jajanan, gaji, pengaturan, pengguna) disimpan di <b>browser perangkat ini saja</b>. Perangkat atau browser lain tidak melihatnya. Unduh cadangan secara rutin, lalu pulihkan di perangkat lain bila perlu.</p>
      <div class="lk-cadangan admin-only">
        <button type="button" class="kas-btn" id="cad-ekspor">⬇ Unduh cadangan</button>
        <label class="kas-btn sec" for="cad-file">⬆ Pulihkan dari file</label>
        <input type="file" id="cad-file" accept="application/json,.json">
        <button type="button" class="kas-del" id="cad-reset">Hapus semua input di browser ini</button>
      </div>
      <p class="kas-msg" id="cad-pesan" hidden></p>
    </section>'''
    body = body[:a] + cadangan + body[b:]
    a, b = section(body, "set-admin-sec")
    body = body[:a] + body[b:]

    body = replace_once(body,
        "Semua input disimpan di dashboard ini (terpisah dari Google Sheets). Hanya editor yang bisa menyimpan; semua yang bisa membuka dashboard bisa melihat data semua cabang.",
        "Di versi web ini, semua input disimpan di browser perangkat yang dipakai (terpisah dari Google Sheets dan dari dashboard di Claude). Gunakan cadangan di menu Pengaturan untuk memindahkan data antar perangkat.")
    body = replace_once(body,
        "Atur judul website, cabang dan admin. Perubahan berlaku untuk semua orang yang membuka dashboard ini.",
        "Atur judul website, cabang, pengguna dan cadangan data. Perubahan disimpan di browser ini.")
    body = replace_once(body,
        "Pemilik dashboard selalu bisa masuk lewat tombol “Masuk sebagai pemilik”.",
        "Lupa PIN? Hapus semua input di bagian Penyimpanan, lalu pulihkan dari file cadangan.")
    body = replace_once(body,
        "lalu Share → Export → PDF.", "lalu tekan ⬇ PDF di bawah.")

    page = f'''<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Laporan Keuangan Jembar 2026</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,500&display=swap">
<link rel="stylesheet" href="base.css">
<link rel="stylesheet" href="app.css">
<script src="d3.min.js"></script>
</head>
<body>
<div id="dash-root">
{body}
</div>
<script src="runtime.js"></script>
{chr(10).join('<script src="%s"></script>' % s for s in SCRIPTS)}
<script src="cadangan.js"></script>
</body>
</html>
'''
    (OUT / "index.html").write_text(page, encoding="utf-8")

    for f in SCRIPTS + ["app.css"]:
        shutil.copy(SRC / f, OUT / f)

    data = OUT / "data"
    (data / "seed").mkdir(parents=True, exist_ok=True)
    for f in (ROOT / "data" / "sheet").glob("*.csv"):
        shutil.copy(f, data / f.name)
    for f in (ROOT / "data" / "input").glob("*.json"):
        json.loads(f.read_text(encoding="utf-8"))
        shutil.copy(f, data / "seed" / f.name)
    (OUT / ".nojekyll").write_text("")
    print("docs/ selesai dibangun")


if __name__ == "__main__":
    main()
