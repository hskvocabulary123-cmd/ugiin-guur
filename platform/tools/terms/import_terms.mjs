// Мэргэжлийн толиудыг (vocab-mine/build/biz.json) апп-ын D1 руу оруулна.
// node import_terms.mjs <json хавтас | terms.json> <API үндсэн хаяг> <ADMIN_KEY файл>
// terms.json = [{set, ch, ch_mn, ch_zh, n, mn, zh, py, en, desc}, ...] (PC дээр Word-оос гаргасан)
import fs from 'fs';
const plain = (p) => (p || '').toLowerCase().replace(/ü/g, 'v').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
const cl = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const START = { mine: 20001, build: 21001, biz: 22001 };
let FROM_TERMS = null;
function load(dir, id) {
  if (!fs.statSync(dir).isFile()) return JSON.parse(fs.readFileSync(`${dir}/vocab-${id}.json`, 'utf8'));
  FROM_TERMS ??= JSON.parse(fs.readFileSync(dir, 'utf8'));
  const items = FROM_TERMS.filter((t) => t.set === id && cl(t.zh) && cl(t.mn)).map((t, i) => {
    const g = (id === 'biz' && !t.ch_mn) ? (t.ch ? `Бүлэг ${t.ch}` : '') : cl(`${t.ch ? t.ch + '. ' : ''}${t.ch_mn || ''} ${t.ch_zh || ''}`);
    return { id: START[id] + i, h: cl(t.zh), k: null, p: cl(t.py), q: plain(t.py), lv: id, x: 0, g,
      s: [{ o: 1, pos: '', mn: cl(t.mn), e: cl(t.desc) || null, en: cl(t.en) || null, n: null, z: null, zp: null, zm: null }] };
  });
  return { level: id, count: items.length, items };
}
const [dir, base, keyFile, only] = process.argv.slice(2); // only = mine|build|biz (заавал биш)
const K = fs.readFileSync(keyFile, 'utf8').trim();
const post = async (b) => {
  const r = await fetch(base + '/api/admin/import', { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-key': K }, body: JSON.stringify(b) });
  const t = await r.text(); if (!r.ok) throw new Error(r.status + ' ' + t); return JSON.parse(t);
};
const SETS = [['mine', 'Уул уурхай', 8], ['build', 'Барилга · Зам · Гүүр', 9], ['biz', 'Бизнес', 10]];
for (const [id, name, ord] of SETS.filter((x) => !only || x[0] === only)) {
  const d = load(dir, id);
  console.log(id, d.items.length, await post({ table: 'hsk_levels', rows: [{ id, name, ord, word_count: d.items.length }] }));
  const rows = d.items.map((w) => ({ id: w.id, level: id, level_raw: id, hanzi: w.h, homograph: null, pinyin: w.p, pinyin_plain: w.q, pos_src: '' }));
  console.log(' vocabulary', await post({ table: 'vocabulary', rows }));
  const body = JSON.stringify(d), parts = [];
  for (let i = 0; i < body.length; i += 80000) parts.push(body.slice(i, i + 80000));
  console.log(' level_json', await post({ delete_level: id, table: 'level_json', rows: parts.map((b, part) => ({ level: id, part, body: b })) }));
}
if (!only) console.log('products', await post({ table: 'products', rows: [
  { id: 'mine', title: 'Уул уурхайн мэргэжлийн толь', unlocks_app: 1, book_levels: 'mine' },
  { id: 'build', title: 'Барилга · Зам · Гүүрийн мэргэжлийн толь', unlocks_app: 1, book_levels: 'build' },
  { id: 'biz', title: 'Бизнесийн мэргэжлийн орчуулга', unlocks_app: 1, book_levels: '1,2,3,4,5,6,7-9:5401-11000,biz' },
] }));
