// /admin/setup — өгөгдлийн файлыг (ugiin-guur-data.json.gz) хөтчөөс database руу оруулах хуудас.
// Түлхүүрийг URL-ийн # хэсгээс уншина (сервер рүү явахгүй). Нууц мэдээлэл хуудсанд байхгүй.
export const SETUP_HTML = `<!doctype html><html lang="mn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Үгийн гүүр — өгөгдөл оруулах</title>
<style>body{font:16px system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px}#log{white-space:pre-wrap;background:#f4f6f5;padding:12px;border-radius:8px;min-height:120px}
label{display:block;margin:16px 0;padding:24px;border:2px dashed #5a8;border-radius:12px;text-align:center;cursor:pointer}</style></head><body>
<h1>Үгийн гүүр — өгөгдөл оруулах</h1>
<label>ugiin-guur-data.json.gz файлаа сонгоно уу<br><input type="file" id="f" accept=".gz"></label>
<div id="log">Файл хүлээж байна…</div>
<script>
const key = location.hash.slice(1); const L = document.getElementById('log');
const log = (t) => { L.textContent += '\\n' + t; };
if (!key) L.textContent = 'Түлхүүр алга. Энэ хуудсыг зөвхөн тохиргооны холбоосоор нээнэ.';
async function post(path, body) {
  for (let t = 0; t < 4; t++) {
    const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-key': key }, body: JSON.stringify(body) });
    if (r.ok) return r.json();
    if (r.status === 401) throw new Error('Түлхүүр буруу (401)');
    await new Promise((s) => setTimeout(s, 1500 * (t + 1)));
  }
  throw new Error('Илгээж чадсангүй: ' + path);
}
document.getElementById('f').onchange = async (e) => {
  const file = e.target.files[0]; if (!file) return;
  try {
    L.textContent = 'Файл уншиж байна…';
    const text = await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text();
    const b = JSON.parse(text);
    log('Database бүтэц: ' + JSON.stringify(await post('/api/admin/migrate', {})));
    for (const [t, rows] of Object.entries(b.tables)) {
      for (let i = 0; i < rows.length; i += 500) await post('/api/admin/import', { table: t, rows: rows.slice(i, i + 500) });
      log(t + ': ' + rows.length + ' мөр');
    }
    for (const [lv, parts] of Object.entries(b.level_json)) {
      await post('/api/admin/import', { delete_level: lv, table: 'level_json', rows: parts.map((body, part) => ({ level: lv, part, body })) });
      log('JSON ' + lv + ': ' + parts.length + ' хэсэг');
    }
    await post('/api/admin/import', { meta: { data_version: b.data_version } });
    const h = await (await fetch('/api/health')).json();
    log('ДУУСЛАА ✔ ' + JSON.stringify(h));
  } catch (err) { log('АЛДАА: ' + err.message); }
};
</script></body></html>`;
