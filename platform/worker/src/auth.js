// Бүртгэл, нэвтрэлт, сесс, төхөөрөмж, хүүхдийн профайл, идэвхжүүлэх код, эрх.
import { json, err, normPhone, hashPassword, verifyPassword, randHex, getCookie, clientIp, logAccess, recentCount, normCode } from './util.js';

export const COOKIE = 'ug_sess';
const SESSION_DAYS = 60;
const MAX_LEARNERS = 3;

const okDevice = (d) => typeof d === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(d);

function sessionCookie(id, maxAge) {
  return `${COOKIE}=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

// Хүсэлтийн сессийг шалгаж хэрэглэгчийг буцаана (эсвэл null)
export async function currentUser(request, env) {
  const sid = getCookie(request, COOKIE);
  if (!sid || !/^[0-9a-f]{64}$/.test(sid)) return null;
  const r = await env.DB.prepare(
    `SELECT u.id, u.phone, u.name, u.role, u.device_limit, u.disabled_at, s.device_id
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ?1 AND s.expires_at > datetime('now')`
  ).bind(sid).first();
  if (!r || r.disabled_at) return null;
  return { ...r, session_id: sid };
}

// Хэрэглэгчийн хүчинтэй эрх, апп нээгдсэн эсэх, цахим номын бүтээгдэхүүнүүд
export async function accessOf(env, userId) {
  const r = await env.DB.prepare(
    `SELECT e.id, e.product_id, e.source, e.ref, e.starts_at, e.expires_at, p.title, p.unlocks_app
       FROM user_entitlements e JOIN products p ON p.id = e.product_id
      WHERE e.user_id = ?1 AND e.revoked_at IS NULL
        AND e.starts_at <= datetime('now') AND (e.expires_at IS NULL OR e.expires_at > datetime('now'))
      ORDER BY e.id`
  ).bind(userId).all();
  const ents = r.results;
  return { app: ents.some((e) => e.unlocks_app === 1), books: [...new Set(ents.map((e) => e.product_id))], entitlements: ents };
}

async function createSession(env, user, deviceId, label) {
  // Төхөөрөмжийн хязгаар: шинэ төхөөрөмж ирэхэд хамгийн удаан ашиглаагүйг гаргана
  const known = await env.DB.prepare('SELECT 1 FROM devices WHERE user_id = ?1 AND device_id = ?2').bind(user.id, deviceId).first();
  const kicked = [];
  if (!known) {
    const devs = await env.DB.prepare('SELECT device_id FROM devices WHERE user_id = ?1 ORDER BY last_seen ASC').bind(user.id).all();
    const over = devs.results.length - (user.device_limit - 1);
    for (const d of devs.results.slice(0, Math.max(0, over))) kicked.push(d.device_id);
  }
  const sid = randHex(32);
  const stmts = [];
  for (const d of kicked) {
    stmts.push(env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1 AND device_id = ?2').bind(user.id, d));
    stmts.push(env.DB.prepare('DELETE FROM devices WHERE user_id = ?1 AND device_id = ?2').bind(user.id, d));
  }
  stmts.push(env.DB.prepare(
    `INSERT INTO devices(user_id, device_id, label) VALUES(?1,?2,?3)
     ON CONFLICT(user_id, device_id) DO UPDATE SET last_seen = datetime('now'), label = COALESCE(?3, label)`
  ).bind(user.id, deviceId, label || null));
  stmts.push(env.DB.prepare(`INSERT INTO sessions(id, user_id, device_id, expires_at) VALUES(?1,?2,?3, datetime('now', '+${SESSION_DAYS} days'))`).bind(sid, user.id, deviceId));
  stmts.push(env.DB.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')"));
  await env.DB.batch(stmts);
  return { sid, kicked: kicked.length };
}

const label = (request) => (request.headers.get('user-agent') || '').slice(0, 120);

export async function register(request, env, body) {
  const phone = normPhone(body.phone);
  const name = String(body.name || '').trim().slice(0, 40);
  const pw = String(body.password || '');
  if (!phone) return err('phone');
  if (!name) return err('name');
  if (pw.length < 8 || pw.length > 128) return err('password');
  if (!okDevice(body.device_id)) return err('device');
  const ip = clientIp(request);
  if ((await recentCount(env, 'register', 'ip', ip, 60)) >= 10) return err('rate_limited', 429);
  if (await env.DB.prepare('SELECT 1 FROM users WHERE phone = ?1').bind(phone).first()) return err('phone_taken', 409);
  const hash = await hashPassword(pw);
  const u = await env.DB.prepare('INSERT INTO users(phone, name, password_hash) VALUES(?1,?2,?3) RETURNING id, role, device_limit').bind(phone, name, hash).first();
  await env.DB.prepare('INSERT INTO learners(user_id, nickname) VALUES(?1,?2)').bind(u.id, name).run();
  const { sid } = await createSession(env, { ...u, id: u.id }, body.device_id, label(request));
  await logAccess(env, { user_id: u.id, device_id: body.device_id, action: 'register', ip });
  return json({ ok: true, user: { id: u.id, phone, name, role: u.role } }, 201, { 'set-cookie': sessionCookie(sid, SESSION_DAYS * 86400) });
}

export async function login(request, env, body) {
  const phone = normPhone(body.phone);
  const pw = String(body.password || '');
  if (!phone || !pw) return err('credentials', 401);
  if (!okDevice(body.device_id)) return err('device');
  const ip = clientIp(request);
  if ((await recentCount(env, 'login_fail', 'detail', phone, 15)) >= 8 || (await recentCount(env, 'login_fail', 'ip', ip, 15)) >= 30)
    return err('rate_limited', 429);
  const u = await env.DB.prepare('SELECT id, name, role, password_hash, device_limit, disabled_at FROM users WHERE phone = ?1').bind(phone).first();
  if (!u || u.disabled_at || !(await verifyPassword(pw, u.password_hash))) {
    await logAccess(env, { user_id: u ? u.id : null, device_id: body.device_id, action: 'login_fail', detail: phone, ip });
    return err('credentials', 401);
  }
  const { sid, kicked } = await createSession(env, u, body.device_id, label(request));
  await logAccess(env, { user_id: u.id, device_id: body.device_id, action: 'login', ip });
  return json({ ok: true, user: { id: u.id, phone, name: u.name, role: u.role }, devices_signed_out: kicked }, 200, { 'set-cookie': sessionCookie(sid, SESSION_DAYS * 86400) });
}

export async function logout(request, env, user) {
  if (user) await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(user.session_id).run();
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
}

export async function me(env, user) {
  const learners = await env.DB.prepare('SELECT id, nickname, avatar, daily_goal FROM learners WHERE user_id = ?1 ORDER BY id').bind(user.id).all();
  const devices = await env.DB.prepare('SELECT device_id, label, last_seen FROM devices WHERE user_id = ?1 ORDER BY last_seen DESC').bind(user.id).all();
  const a = await accessOf(env, user.id);
  return json({
    user: { id: user.id, phone: user.phone, name: user.name, role: user.role, device_limit: user.device_limit },
    learners: learners.results,
    devices: devices.results.map((d) => ({ ...d, current: d.device_id === user.device_id })),
    access: a,
  });
}

export async function addLearner(env, user, body) {
  const nick = String(body.nickname || '').trim().slice(0, 30);
  if (!nick) return err('nickname');
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM learners WHERE user_id = ?1').bind(user.id).first();
  if (n.n >= MAX_LEARNERS) return err('learner_limit', 409);
  const r = await env.DB.prepare('INSERT INTO learners(user_id, nickname) VALUES(?1,?2) RETURNING id, nickname, daily_goal').bind(user.id, nick).first();
  return json({ ok: true, learner: r }, 201);
}

// Идэвхжүүлэх код оруулах
export async function activate(request, env, user, body) {
  const code = normCode(body.code);
  const ip = clientIp(request);
  if ((await recentCount(env, 'activate_fail', 'user', user.id, 60)) >= 10) return err('rate_limited', 429);
  const row = code && (await env.DB.prepare('SELECT code, product_ids, order_id, used_by FROM activation_codes WHERE code = ?1').bind(code).first());
  if (!row) {
    await logAccess(env, { user_id: user.id, action: 'activate_fail', detail: String(body.code || '').slice(0, 20), ip });
    return err('code_invalid', 404);
  }
  if (row.used_by) return err(row.used_by === user.id ? 'code_already_yours' : 'code_used', 409);
  const products = row.product_ids.split(',').filter(Boolean);
  // Зөвхөн ашиглагдаагүй үед л тэмдэглэнэ (зэрэг оруулахаас сэргийлнэ)
  const upd = await env.DB.prepare("UPDATE activation_codes SET used_by = ?1, used_at = datetime('now') WHERE code = ?2 AND used_by IS NULL").bind(user.id, code).run();
  if (!upd.meta.changes) return err('code_used', 409);
  await env.DB.batch(products.map((p) =>
    env.DB.prepare("INSERT INTO user_entitlements(user_id, product_id, source, ref) VALUES(?1,?2,'code',?3)").bind(user.id, p, code)));
  await logAccess(env, { user_id: user.id, device_id: user.device_id, action: 'activate', detail: code, ip });
  return json({ ok: true, products, access: await accessOf(env, user.id) });
}
