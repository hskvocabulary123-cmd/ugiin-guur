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
         FROM users u WHERE ?1 = '' OR u.phone = ?2 OR u.name LIKE ?3 ORDER BY u.id DESC LIMIT 100`
    ).bind(q, p || '', `%${q.slice(0, 40)}%`).all();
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
  if (m === 'GET' && path === '/api/admin/codes') {
    const r = await env.DB.prepare('SELECT code, order_id, product_ids, source, created_at, used_by, used_at FROM activation_codes ORDER BY created_at DESC LIMIT 500').all();
    return json({ codes: r.results });
  }
  if (m === 'GET' && path === '/api/admin/orders') {
    const r = await env.DB.prepare(
      `SELECT o.*, c.code, c.used_by, c.used_at FROM orders o LEFT JOIN activation_codes c ON c.order_id = o.id ORDER BY o.created_at DESC LIMIT 200`
    ).all();
    return json({ orders: r.results });
  }
  return err('not_found', 404);
}
