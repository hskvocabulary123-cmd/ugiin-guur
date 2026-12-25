// Өгөгдлийн багцыг (out/ugiin-guur-data.json.gz) API Worker руу оруулна.
// node tools/upload.mjs <API URL> <багц файл>    (ADMIN_KEY орчны хувьсагч)
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const [base, file] = process.argv.slice(2);
const key = process.env.ADMIN_KEY;
if (!base || !file || !key) { console.error('usage: ADMIN_KEY=... node tools/upload.mjs <url> <file>'); process.exit(2); }
const b = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'));
async function post(path, body) {
  for (let t = 0; t < 5; t++) {
    try {
      const r = await fetch(base.replace(/\/+$/, '') + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-key': key }, body: JSON.stringify(body) });
      if (r.ok) return r.json();
      if (r.status === 401) throw new Error('401 түлхүүр буруу');
      console.log('retry', r.status);
    } catch (e) { if (String(e).includes('401')) throw e; console.log('retry', e.message); }
    await new Promise((s) => setTimeout(s, 2000 * (t + 1)));
  }
  throw new Error('failed ' + path);
}
console.log('migrate', await post('/api/admin/migrate', {}));
for (const [t, rows] of Object.entries(b.tables)) {
  for (let i = 0; i < rows.length; i += 500) await post('/api/admin/import', { table: t, rows: rows.slice(i, i + 500) });
  console.log(t, rows.length);
}
for (const [lv, parts] of Object.entries(b.level_json)) {
  await post('/api/admin/import', { delete_level: lv, table: 'level_json', rows: parts.map((body, part) => ({ level: lv, part, body })) });
  console.log('level_json', lv, parts.length);
}
await post('/api/admin/import', { meta: { data_version: b.data_version } });
console.log('health', await (await fetch(base.replace(/\/+$/, '') + '/api/health')).text());
