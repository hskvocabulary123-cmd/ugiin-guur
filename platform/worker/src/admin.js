// Админы API: хэрэглэгч хайх, эрх нэмэх/хасах/сунгах, нууц үг сэргээх, стикер код үүсгэх, захиалга харах.
import { json, err, normPhone, hashPassword, newCode, logAccess } from './util.js';
import { accessOf } from './auth.js';

const PRODUCTS = ['b1', 'b2', 'b3', 'b4', 'biz', 'mine', 'build'];
const isoOrNull = (v) => (v === null || v === '' || v === undefined ? null : /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/.test(v) ? v : undefined);

export async function adminRoute(request, env, path, actor, body) {
  const m = request.method;
  const id = (re) => { const x = path.match(re); return x ? +x[1] : null; };
  const audit = (action, detail) => logAccess(env, { user_id: actor.id || null, action: 'admin:' + action, detail: JSON.stringify(detail).slice(0, 500) });

  if (m === 'GET' && path === '/api/admin/users') {
    const q = new URL(request.url).searchParams.get('q') || '';
    const p = normPhone(q);
    const r = await env.DB.prepare(
      `SELECT u.id, u.phone, u.name, u.role, u.created_at, u.disabled_at,
              (SELECT COUNT(*) FROM user_entitlements e WHERE e.user_id = u.id AND e.revoked_at IS NULL) AS ents
         FROM users u WHERE ?1 = '' OR u.phone = ?2 OR u.phone LIKE ?4 OR u.name LIKE ?3
            OR u.id IN (SELECT used_by FROM activation_codes WHERE used_by IS NOT NULL AND REPLACE(code, '-', '') LIKE ?5)
        ORDER BY u.id DESC LIMIT 200`
    ).bind(q, p || '', `%${q.slice(0, 40)}%`, /^\d{3,8}$/.test(q.trim()) ? `%${q.trim()}%` : '-', `%${q.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^UG/, '').slice(0, 8) || '-'}%`).all();
    return json({ users: r.results });
  }
  let uid = id(/^\/api\/admin\/users\/(\d+)$/);
  if (m === 'GET' && uid) {
    const u = await env.DB.prepare('SELECT id, phone, name, role, device_limit, created_at, disabled_at FROM users WHERE id = ?1').bind(uid).first();
    if (!u) return err('not_found', 404);
    const all = await env.DB.prepare('SELECT * FROM user_entitlements WHERE user_id = ?1 ORDER BY id').bind(uid).all();
    const devices = await env.DB.prepare('SELECT device_id, label, first_seen, last_seen FROM devices WHERE user_id = ?1').bind(uid).all();
    const learners = await env.DB.prepare('SELECT id, nickname FROM learners WHERE user_id = ?1').bind(uid).all();
    return json({ user: u, entitlements: all.results, access: await accessOf(env, uid), devices: devices.results, learners: learners.results });
  }
  // Хэрэглэгчийг бүр мөсөн устгах (туршилтын/шаардлагагүй бүртгэл). Түүний ашигласан кодууд ч устгагдана.
  uid = id(/^\/api\/admin\/users\/(\d+)\/delete$/);
  if (m === 'POST' && uid) {
    const u = await env.DB.prepare('SELECT id, phone, name, role FROM users WHERE id = ?1').bind(uid).first();
    if (!u) return err('not_found', 404);
    if (u.role === 'admin' || uid === actor.id) return err('cannot_delete_admin', 409);
    const L = 'SELECT id FROM learners WHERE user_id = ?1';
    await env.DB.batch([
      env.DB.prepare("DELETE FROM meta WHERE k IN (SELECT 'plan:' || id FROM learners WHERE user_id = ?1)").bind(uid),
      env.DB.prepare(`DELETE FROM favorites WHERE learner_id IN (${L})`).bind(uid),
      env.DB.prepare(`DELETE FROM flashcard_progress WHERE learner_id IN (${L})`).bind(uid),
      env.DB.prepare(`DELETE FROM quiz_results WHERE learner_id IN (${L})`).bind(uid),
      env.DB.prepare(`DELETE FROM learning_progress WHERE learner_id IN (${L})`).bind(uid),
      env.DB.prepare('DELETE FROM learners WHERE user_id = ?1').bind(uid),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(uid),
      env.DB.prepare('DELETE FROM devices WHERE user_id = ?1').bind(uid),
      env.DB.prepare('DELETE FROM user_entitlements WHERE user_id = ?1').bind(uid),
      env.DB.prepare('DELETE FROM activation_codes WHERE used_by = ?1').bind(uid),
      env.DB.prepare('UPDATE quiz_questions SET created_by = NULL WHERE created_by = ?1').bind(uid),
      env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(uid),
    ]);
    await audit('user_delete', { uid, phone: u.phone, name: u.name });
    return json({ ok: true });
  }
  uid = id(/^\/api\/admin\/users\/(\d+)\/password$/);
  if (m === 'POST' && uid) {
    const pw = String(body.password || '');
    if (pw.length < 8) return err('password');
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash = ?1 WHERE id = ?2').bind(await hashPassword(pw), uid),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(uid),
    ]);
    await audit('password_reset', { uid });
    return json({ ok: true });
  }
  uid = id(/^\/api\/admin\/users\/(\d+)\/update$/);
  if (m === 'POST' && uid) {
    const role = body.role === undefined ? null : ['student', 'admin'].includes(body.role) ? body.role : 'x';
    if (role === 'x') return err('role');
    const lim = body.device_limit === undefined ? null : Math.max(1, Math.min(10, +body.device_limit || 0));
    const dis = body.disabled === undefined ? undefined : !!body.disabled;
    await env.DB.prepare(
      `UPDATE users SET role = COALESCE(?1, role), device_limit = COALESCE(?2, device_limit),
         disabled_at = CASE WHEN ?3 = 1 THEN datetime('now') WHEN ?3 = 0 THEN NULL ELSE disabled_at END WHERE id = ?4`
    ).bind(role, lim, dis === undefined ? -1 : dis ? 1 : 0, uid).run();
    if (dis) await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(uid).run();
    await audit('user_update', { uid, role, lim, dis });
    return json({ ok: true });
  }
  uid = id(/^\/api\/admin\/users\/(\d+)\/devices\/clear$/);
  if (m === 'POST' && uid) {
    await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1').bind(uid), env.DB.prepare('DELETE FROM devices WHERE user_id = ?1').bind(uid)]);
    await audit('devices_clear', { uid });
    return json({ ok: true });
  }
  if (m === 'POST' && path === '/api/admin/entitlements') {
    const u = await env.DB.prepare('SELECT id FROM users WHERE id = ?1').bind(+body.user_id || 0).first();
    if (!u) return err('user', 404);
    if (!PRODUCTS.includes(body.product_id)) return err('product');
    const exp = isoOrNull(body.expires_at);
    if (exp === undefined) return err('expires_at');
    const r = await env.DB.prepare("INSERT INTO user_entitlements(user_id, product_id, source, expires_at, note) VALUES(?1,?2,'admin',?3,?4) RETURNING id")
      .bind(u.id, body.product_id, exp, String(body.note || '').slice(0, 200) || null).first();
    await audit('grant', { uid: u.id, product: body.product_id, exp });
    return json({ ok: true, id: r.id }, 201);
  }
  const eid = id(/^\/api\/admin\/entitlements\/(\d+)\/(revoke|restore|extend)$/);
  if (m === 'POST' && eid) {
    const act = path.split('/').pop();
    let r;
    if (act === 'revoke') r = await env.DB.prepare("UPDATE user_entitlements SET revoked_at = datetime('now') WHERE id = ?1").bind(eid).run();
    else if (act === 'restore') r = await env.DB.prepare('UPDATE user_entitlements SET revoked_at = NULL WHERE id = ?1').bind(eid).run();
    else {
      const exp = isoOrNull(body.expires_at);
      if (exp === undefined) return err('expires_at');
      r = await env.DB.prepare('UPDATE user_entitlements SET expires_at = ?1 WHERE id = ?2').bind(exp, eid).run();
    }
    if (!r.meta.changes) return err('not_found', 404);
    await audit(act, { eid, exp: body.expires_at });
    return json({ ok: true });
  }
  // Стикер / гараар код үүсгэх: {product_ids:["b1"], count:10}
  if (m === 'POST' && path === '/api/admin/codes') {
    const prods = (Array.isArray(body.product_ids) ? body.product_ids : []).filter((p) => PRODUCTS.includes(p));
    const n = Math.max(1, Math.min(500, +body.count || 1));
    const source = body.source === 'admin' ? 'admin' : 'sticker';
    if (!prods.length) return err('product_ids');
    const codes = Array.from({ length: n }, newCode);
    await env.DB.batch(codes.map((c) => env.DB.prepare('INSERT OR IGNORE INTO activation_codes(code, product_ids, source) VALUES(?1,?2,?3)').bind(c, prods.join(','), source)));
    await audit('codes', { prods, n, source });
    return json({ ok: true, codes }, 201);
  }
  // Ашиглаагүй кодыг устгах
  const dc = path.match(/^\/api\/admin\/codes\/(UG-[0-9A-Z]{4}-[0-9A-Z]{4})\/delete$/);
  if (m === 'POST' && dc) {
    const r = await env.DB.prepare('DELETE FROM activation_codes WHERE code = ?1 AND used_by IS NULL').bind(dc[1]).run();
    if (!r.meta.changes) return err('code_used_or_missing', 409);
    await audit('code_delete', { code: dc[1] });
    return json({ ok: true });
  }
  if (m === 'GET' && path === '/api/admin/codes') {
    const r = await env.DB.prepare(
      `SELECT c.code, c.order_id, c.product_ids, c.source, c.created_at, c.used_by, c.used_at, u.phone used_phone, u.name used_name,
              o.phone order_phone, o.name order_name
         FROM activation_codes c LEFT JOIN users u ON u.id = c.used_by LEFT JOIN orders o ON o.id = c.order_id
        ORDER BY c.created_at DESC LIMIT 1000`).all();
    return json({ codes: r.results });
  }
  if (m === 'GET' && path === '/api/admin/orders') {
    const r = await env.DB.prepare(
      `SELECT o.*, c.code, c.used_by, c.used_at FROM orders o LEFT JOIN activation_codes c ON c.order_id = o.id ORDER BY o.created_at DESC LIMIT 200`
    ).all();
    return json({ orders: r.results });
  }
  // ---- 7-р шат: тойм статистик ----
  if (m === 'GET' && path === '/api/admin/stats') {
    const q = (sql) => env.DB.prepare(sql);
    const ub = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    const ub7 = new Date(Date.now() + 8 * 3600e3 - 6 * 864e5).toISOString().slice(0, 10);
    const r = await env.DB.batch([
      q("SELECT COUNT(*) n, SUM(created_at >= datetime('now','-7 days')) n7, SUM(disabled_at IS NOT NULL) dis FROM users"),
      q(`SELECT COUNT(DISTINCT e.user_id) n FROM user_entitlements e JOIN products p ON p.id = e.product_id
          WHERE e.revoked_at IS NULL AND p.unlocks_app = 1 AND (e.expires_at IS NULL OR e.expires_at > datetime('now'))`),
      q(`SELECT product_id, COUNT(*) n FROM user_entitlements WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > datetime('now')) GROUP BY product_id`),
      q('SELECT COUNT(*) n, SUM(used_by IS NOT NULL) used FROM activation_codes'),
      q('SELECT COUNT(*) n, SUM(paid_at IS NOT NULL) paid, COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN total END),0) sum FROM orders'),
      q('SELECT COUNT(*) learners, COALESCE(SUM(new_words),0) nw, COALESCE(SUM(reviews),0) rv, COALESCE(SUM(points),0) pts FROM learning_progress WHERE date = ?1').bind(ub),
      q('SELECT date, COUNT(*) learners, SUM(new_words) nw, SUM(reviews) rv FROM learning_progress WHERE date >= ?1 GROUP BY date ORDER BY date').bind(ub7),
      q("SELECT COUNT(*) n FROM quiz_results WHERE at >= datetime('now','-7 days')"),
      q('SELECT COUNT(*) n FROM flashcard_progress'),
      q('SELECT u.id, u.phone, u.name, u.created_at, (SELECT COUNT(*) FROM user_entitlements e WHERE e.user_id = u.id AND e.revoked_at IS NULL) ents FROM users u ORDER BY u.id DESC LIMIT 8'),
      q('SELECT COUNT(*) n FROM vocab_edits'),
    ]);
    const f = (i) => r[i].results[0] || {};
    return json({
      today: ub, users: f(0), app_users: f(1).n, by_product: r[2].results, codes: f(3), orders: f(4),
      active_today: f(5), week: r[6].results, quizzes_7d: f(7).n, cards_total: f(8).n, recent: r[9].results, edits: f(10).n,
    });
  }
  // Зохисгүй профайл зураг устгах
  const lp = id(/^\/api\/admin\/learners\/(\d+)\/photo\/delete$/);
  if (m === 'POST' && lp) {
    await env.DB.prepare('DELETE FROM learner_photos WHERE learner_id = ?1').bind(lp).run();
    await audit('photo_delete', { learner_id: lp });
    return json({ ok: true });
  }
  // Хэрэглэгчийн хүүхдүүдийн ахиц
  uid = id(/^\/api\/admin\/users\/(\d+)\/progress$/);
  if (m === 'GET' && uid) {
    const r = await env.DB.prepare(
      `SELECT l.id, l.nickname, l.avatar, (SELECT v FROM learner_photos ph WHERE ph.learner_id = l.id) photo_v,
         (SELECT COALESCE(SUM(points),0) FROM learning_progress p WHERE p.learner_id = l.id) points,
         (SELECT MAX(date) FROM learning_progress p WHERE p.learner_id = l.id) last_day,
         (SELECT COUNT(*) FROM flashcard_progress c WHERE c.learner_id = l.id) seen,
         (SELECT COUNT(*) FROM flashcard_progress c WHERE c.learner_id = l.id AND c.interval_days >= 7) learned,
         (SELECT COUNT(*) FROM flashcard_progress c WHERE c.learner_id = l.id AND c.due_at <= datetime('now')) due,
         (SELECT COUNT(*) FROM quiz_results q WHERE q.learner_id = l.id) quizzes
       FROM learners l WHERE l.user_id = ?1 ORDER BY l.id`).bind(uid).all();
    return json({ learners: r.results });
  }
  // ---- Үгийн сан засах (утга тус бүрээр). Засвар vocab_edits-д хадгалагдаж, апп дээр давхарлан харагдана ----
  if (m === 'POST' && path === '/api/admin/vocab/edit') {
    const vid = +body.vocab_id, o = +body.o;
    if (!(vid >= 1 && vid <= 30000) || !(o >= 1 && o <= 50)) return err('target');
    const f = {};
    for (const k of ['mn', 'e', 'n', 'z', 'zp', 'zm', 'pos']) {
      if (body[k] === undefined) continue;
      const v = body[k] === null ? null : String(body[k]).trim().slice(0, 600);
      f[k] = v === '' ? null : v;
    }
    if (!Object.keys(f).length) return err('fields');
    if (f.mn === null) return err('mn');
    const prev = await env.DB.prepare('SELECT fields FROM vocab_edits WHERE vocab_id = ?1 AND sense_ord = ?2').bind(vid, o).first();
    const merged = { ...(prev ? JSON.parse(prev.fields) : {}), ...f };
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO vocab_edits(vocab_id, sense_ord, fields, updated_by) VALUES(?1,?2,?3,?4)
        ON CONFLICT(vocab_id, sense_ord) DO UPDATE SET fields = ?3, updated_by = ?4, updated_at = datetime('now')`).bind(vid, o, JSON.stringify(merged), actor.id || null),
      env.DB.prepare("INSERT OR REPLACE INTO meta(k, v) VALUES('edits_version', ?1)").bind(String(Date.now())),
    ]);
    await audit('vocab_edit', { vid, o, keys: Object.keys(f) });
    return json({ ok: true, fields: merged });
  }
  if (m === 'POST' && path === '/api/admin/vocab/revert') {
    const r = await env.DB.prepare('DELETE FROM vocab_edits WHERE vocab_id = ?1 AND sense_ord = ?2').bind(+body.vocab_id || 0, +body.o || 0).run();
    if (!r.meta.changes) return err('not_found', 404);
    await env.DB.prepare("INSERT OR REPLACE INTO meta(k, v) VALUES('edits_version', ?1)").bind(String(Date.now())).run();
    await audit('vocab_revert', { vid: +body.vocab_id, o: +body.o });
    return json({ ok: true });
  }
  if (m === 'GET' && path === '/api/admin/vocab/edits') {
    const r = await env.DB.prepare(
      `SELECT e.vocab_id, e.sense_ord o, e.fields, e.updated_at, v.hanzi h, v.pinyin p, v.level lv
         FROM vocab_edits e LEFT JOIN vocabulary v ON v.id = e.vocab_id ORDER BY e.updated_at DESC LIMIT 500`).all();
    return json({ edits: r.results.map((x) => ({ ...x, fields: JSON.parse(x.fields) })) });
  }
  return err('not_found', 404);
}

// Апп-д: засваруудыг татах (эрхгүй бол зөвхөн үзүүлэнгийн 1–50)
export async function vocabEdits(env, full) {
  const r = await env.DB.prepare(`SELECT vocab_id, sense_ord o, fields FROM vocab_edits ${full ? '' : 'WHERE vocab_id <= 50'}`).all();
  return json({ edits: r.results.map((x) => ({ id: x.vocab_id, o: x.o, f: JSON.parse(x.fields) })) }, 200, { 'cache-control': 'private, max-age=86400' });
}
