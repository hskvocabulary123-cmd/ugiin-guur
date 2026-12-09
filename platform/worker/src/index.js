// Үгийн гүүр сурах апп — API Worker (0-р үе шат: суурь).
// Нээлттэй: /api/health, /api/levels, /api/demo (HSK 1-ийн эхний 50 үг).
// Бусад үгийн сан нэвтрэлт + эрх шаардана (1-р үе шатанд нэмэгдэнэ). Одоогоор зөвхөн
// ADMIN_KEY нууц түлхүүртэй админ шалгалтын хүсэлт үгийн санг бүтнээр нь авч чадна.

import { SCHEMA } from './schema.js';
import { SETUP_HTML } from './setup.js';
import { json, err, timingSafeEqual, readJson } from './util.js';
import { currentUser, accessOf, register, login, logout, me, addLearner, activate, favoritesGet, favoritesSet, updateLearner, changePassword } from './auth.js';
import { adminRoute, vocabEdits } from './admin.js';
import { orderPaid } from './hooks.js';
import { cardsState, cardsReview } from './cards.js';
import { quizResult, quizSummary, leaderboard } from './games.js';

const LEVELS = ['1', '2', '3', '4', '5', '6', '7-9'];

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
    const m = request.method;
    try {
      // Сайтын бус газраас cookie-тэй POST хийхийг хаана (CSRF)
      if (m === 'POST') {
        const origin = request.headers.get('origin');
        if (origin && origin !== url.origin && path !== '/api/hooks/order-paid') return err('origin', 403);
      }
      if (m === 'POST' && path === '/api/hooks/order-paid') return orderPaid(request, env);

      // Админ түлхүүрээр (тохиргоо, скрипт) — өгөгдөл оруулах
      if (m === 'POST' && path === '/api/admin/migrate') {
        if (!isAdmin(request, env)) return err('unauthorized', 401);
        await env.DB.batch(SCHEMA.map((q) => env.DB.prepare(q)));
        return json({ ok: true, statements: SCHEMA.length });
      }
      if (m === 'POST' && path === '/api/admin/import') {
        if (!isAdmin(request, env)) return err('unauthorized', 401);
        return adminImport(request, env);
      }

      if (path === '/admin/setup' && m === 'GET')
        return new Response(SETUP_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' } });

      if (m === 'GET' && path === '/api/health') {
        const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM vocabulary').first();
        return json({ ok: true, words: n.n, data_version: await dataVersion(env) });
      }
      if (m === 'GET' && path === '/api/levels') {
        const r = await env.DB.prepare('SELECT id, name, word_count FROM hsk_levels ORDER BY ord').all();
        return json({ levels: r.results });
      }
      if (m === 'GET' && path === '/api/demo') {
        const b = await levelBody(env, ctx, request, 'demo');
        return b ? raw(b) : err('no_data', 503);
      }

      let body = {};
      if (m === 'POST') {
        if (!(request.headers.get('content-type') || '').includes('application/json')) return err('content_type', 415);
        try { body = await readJson(request); } catch (e) { return err(e.message); }
      }
      if (m === 'POST' && path === '/api/auth/register') return register(request, env, body);
      if (m === 'POST' && path === '/api/auth/login') return login(request, env, body);

      const user = await currentUser(request, env);
      if (m === 'POST' && path === '/api/auth/logout') return logout(request, env, user);

      // Админ: нэвтэрсэн admin эрхтэй хэрэглэгч, эсвэл ADMIN_KEY
      if (path.startsWith('/api/admin/')) {
        const keyAdmin = isAdmin(request, env);
        if (!keyAdmin && !(user && user.role === 'admin')) return err('unauthorized', 401);
        return adminRoute(request, env, path, user || { id: null }, body);
      }

      const vm = path.match(/^\/api\/vocab\/([0-9-]+)$/);
      if (m === 'GET' && vm) {
        const lv = vm[1];
        if (!LEVELS.includes(lv)) return err('level', 404);
        if (!isAdmin(request, env)) {
          if (!user) return err('unauthorized', 401);
          if (user.role !== 'admin' && !(await accessOf(env, user.id)).app) return err('no_access', 403);
        }
        const b = await levelBody(env, ctx, request, lv);
        return b ? new Response(b, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, max-age=86400', vary: 'cookie' } }) : err('no_data', 503);
      }

      // Дуудлагын аудио: /audio/<id>.bin (public/audio-д байршина). Үзүүлэн (1–50) нээлттэй, бусад нь эрх шаардана.
      const am = path.match(/^\/audio\/(\d+)\.bin$/);
      if (am && m === 'GET') {
        const id = +am[1];
        if (id < 1 || id > 11000) return err('not_found', 404);
        if (id > 50 && !isAdmin(request, env)) {
          if (!user) return err('unauthorized', 401);
          if (user.role !== 'admin' && !(await accessOf(env, user.id)).app) return err('no_access', 403);
        }
        const r = await env.ASSETS.fetch(new Request(new URL(`/audio/${id}.bin`, url).toString()));
        if (r.status !== 200) return err('no_audio', 404);
        return new Response(r.body, { headers: { 'content-type': 'application/octet-stream', 'cache-control': id > 50 ? 'private, max-age=2592000' : 'public, max-age=2592000' } });
      }
      if (m === 'GET' && path === '/api/vocab-edits') {
        const full = isAdmin(request, env) || (user && (user.role === 'admin' || (await accessOf(env, user.id)).app));
        return vocabEdits(env, !!full);
      }
      if (!user) return path.startsWith('/api/') ? err('unauthorized', 401) : (env.ASSETS ? env.ASSETS.fetch(request) : err('not_found', 404));
      if (m === 'GET' && path === '/api/me') return me(env, user);
      if (m === 'POST' && path === '/api/learners') return addLearner(env, user, body);
      if (m === 'POST' && path === '/api/activate') return activate(request, env, user, body);
      if (m === 'GET' && path === '/api/favorites') return favoritesGet(request, env, user);
      if (m === 'POST' && path === '/api/favorites') return favoritesSet(env, user, body);
      if (m === 'POST' && path === '/api/auth/password') return changePassword(request, env, user, body);
      if (path.startsWith('/api/quiz/') || path === '/api/leaderboard') {
        if (user.role !== 'admin' && !(await accessOf(env, user.id)).app) return err('no_access', 403);
        if (m === 'POST' && path === '/api/quiz/result') return quizResult(env, user, body);
        if (m === 'GET' && path === '/api/quiz/summary') return quizSummary(request, env, user);
        if (m === 'GET' && path === '/api/leaderboard') return leaderboard(request, env, user);
      }
      if (m === 'GET' || m === 'POST') {
        if (path === '/api/cards/state' || path === '/api/cards/review') {
          // Флэш карт зөвхөн апп нээгдсэн (эсвэл админ) хэрэглэгчид
          if (user.role !== 'admin' && !(await accessOf(env, user.id)).app) return err('no_access', 403);
          if (m === 'GET' && path === '/api/cards/state') return cardsState(request, env, user);
          if (m === 'POST' && path === '/api/cards/review') return cardsReview(env, user, body);
        }
      }
      const lm = path.match(/^\/api\/learners\/(\d+)$/);
      if (m === 'POST' && lm) return updateLearner(env, user, lm[1], body);
      if (path.startsWith('/api/')) return err('not_found', 404);
      return env.ASSETS ? env.ASSETS.fetch(request) : err('not_found', 404);
    } catch (e) {
      console.error(e);
      return err('server', 500);
    }
  },
};
