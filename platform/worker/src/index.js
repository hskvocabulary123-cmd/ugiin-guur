// Үгийн гүүр сурах апп — API Worker (0-р үе шат: суурь).
// Нээлттэй: /api/health, /api/levels, /api/demo (HSK 1-ийн эхний 50 үг).
// Бусад үгийн сан нэвтрэлт + эрх шаардана (1-р үе шатанд нэмэгдэнэ). Одоогоор зөвхөн
// ADMIN_KEY нууц түлхүүртэй админ шалгалтын хүсэлт үгийн санг бүтнээр нь авч чадна.

import { SCHEMA } from './schema.js';
import { SETUP_HTML } from './setup.js';

const LEVELS = ['1', '2', '3', '4', '5', '6', '7-9'];

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });

async function dataVersion(env) {
  const r = await env.DB.prepare("SELECT v FROM meta WHERE k='data_version'").first();
  return r ? r.v : '0';
}

// Түвшин бүрийн бэлэн JSON-г (импортын үед үүсгэсэн) D1-ийн level_json-оос уншина.
// JSON-г задлахгүй шууд дамжуулдаг тул Worker-ийн CPU (үнэгүй 10 мс) хүрэлцэнэ.
async function levelBody(env, ctx, request, lv) {
  const ver = await dataVersion(env);
  const key = new Request(new URL(`/__cache/vocab/${lv}/${ver}`, request.url).toString());
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit.text();
  const r = await env.DB.prepare('SELECT body FROM level_json WHERE level = ?1 ORDER BY part').bind(lv).all();
  if (!r.results.length) return null;
  const body = r.results.map((x) => x.body).join('');
  ctx.waitUntil(cache.put(key, new Response(body, { headers: { 'cache-control': 'public, max-age=86400' } })));
  return body;
}

const raw = (body) => new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function isAdmin(request, env) {
  const k = request.headers.get('x-admin-key') || '';
  return !!env.ADMIN_KEY && env.ADMIN_KEY.length >= 24 && timingSafeEqual(k, env.ADMIN_KEY);
}

// Админ бөөнөөр оруулах: {table, rows:[{...}], replace?:bool, meta?:{k:v}}. Зөвхөн зөвшөөрсөн хүснэгт, багана.
const IMPORT = {
  hsk_levels: ['id', 'name', 'ord', 'word_count'],
  products: ['id', 'title', 'unlocks_app', 'book_levels'],
  vocabulary: ['id', 'level', 'level_raw', 'hanzi', 'homograph', 'pinyin', 'pinyin_plain', 'pos_src'],
  vocab_senses: ['id', 'vocab_id', 'ord', 'pos', 'level', 'is_extra', 'mn_meaning', 'explanation', 'later_note'],
  example_sentences: ['id', 'sense_id', 'zh', 'pinyin', 'mn'],
  level_json: ['level', 'part', 'body'],
};

async function adminImport(request, env) {
  let body;
  try { body = await request.json(); } catch { return json({ error: 'bad_json' }, 400); }
  const stmts = [];
  if (typeof body.delete_level === 'string') stmts.push(env.DB.prepare('DELETE FROM level_json WHERE level = ?1').bind(body.delete_level));
  if (body.meta) for (const [k, v] of Object.entries(body.meta)) stmts.push(env.DB.prepare('INSERT OR REPLACE INTO meta(k,v) VALUES(?1,?2)').bind(k, String(v)));
  const cols = IMPORT[body.table];
  if (body.table && !cols) return json({ error: 'table' }, 400);
  const rows = Array.isArray(body.rows) ? body.rows : [];
  if (rows.length > 2000) return json({ error: 'too_many_rows' }, 400);
  if (cols) {
    const sql = `INSERT OR REPLACE INTO ${body.table}(${cols.join(',')}) VALUES(${cols.map((_, i) => '?' + (i + 1)).join(',')})`;
    for (const r of rows) stmts.push(env.DB.prepare(sql).bind(...cols.map((c) => (r[c] === undefined ? null : r[c]))));
  }
  if (!stmts.length) return json({ ok: true, written: 0 });
  // delete_level-ийг INSERT-ээс өмнө ажиллуулна (stmts-ийн эхэнд байгаа)
  await env.DB.batch(stmts);
  return json({ ok: true, written: rows.length });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'POST' && path === '/api/admin/migrate') {
      if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);
      await env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q)));
      return json({ ok: true, statements: SCHEMA.length });
    }
    if (request.method === 'POST' && path === '/api/admin/import') {
      if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);
      return adminImport(request, env);
    }
    if (request.method !== 'GET') return json({ error: 'method' }, 405);
    if (path === '/admin/setup')
      return new Response(SETUP_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' } });

    try {
      if (path === '/api/health') {
        const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM vocabulary').first();
        return json({ ok: true, words: n.n, data_version: await dataVersion(env) });
      }
      if (path === '/api/levels') {
        const r = await env.DB.prepare('SELECT id, name, word_count FROM hsk_levels ORDER BY ord').all();
        return json({ levels: r.results });
      }
      if (path === '/api/demo') {
        const b = await levelBody(env, ctx, request, 'demo');
        return b ? raw(b) : json({ error: 'no_data' }, 503);
      }
      const m = path.match(/^\/api\/vocab\/([0-9-]+)$/);
      if (m) {
        const lv = m[1];
        if (!LEVELS.includes(lv)) return json({ error: 'level' }, 404);
        // 1-р үе шатанд: нэвтэрсэн, эрхтэй хэрэглэгч. Одоогоор зөвхөн админ түлхүүр.
        if (!isAdmin(request, env)) return json({ error: 'unauthorized' }, 401);
        const b = await levelBody(env, ctx, request, lv);
        return b ? raw(b) : json({ error: 'no_data' }, 503);
      }
      return json({ error: 'not_found' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'server' }, 500);
    }
  },
};
