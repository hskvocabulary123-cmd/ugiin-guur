// Бүртгэл, нэвтрэлт, сесс, төхөөрөмж, хүүхдийн профайл, идэвхжүүлэх код, эрх.
import { json, err, normPhone, hashPassword, verifyPassword, randHex, getCookie, clientIp, logAccess, recentCount, normCode } from './util.js';

export const COOKIE = 'ug_sess';
const SESSION_DAYS = 60;
const MAX_LEARNERS = 1; // нэг код = нэг хүн (хэрэглэгчийн шийдвэр 2026-12-09)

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
    `SELECT e.id, e.product_id, e.source, e.ref, e.starts_at, e.expires_at, p.title, p.unlocks_app, p.book_levels
       FROM user_entitlements e JOIN products p ON p.id = e.product_id
      WHERE e.user_id = ?1 AND e.revoked_at IS NULL
        AND e.starts_at <= datetime('now') AND (e.expires_at IS NULL OR e.expires_at > datetime('now'))
      ORDER BY e.id`
  ).bind(userId).all();
  const ents = r.results;
  // Ном бүр зөвхөн өөрийн түвшнийг нээнэ: products.book_levels = "1,2,3,4" | "5,6" | "7-9:5401-8200" ...
  const levels = new Set(), r79 = [];
  for (const e of ents) for (const part of String(e.book_levels || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    const [lv, rng] = part.split(':');
    levels.add(lv);
    if (lv === '7-9') { const [f, t] = (rng || '5401-11000').split('-').map(Number); r79.push([f, t]); }
  }
  return { app: levels.size > 0, levels: [...levels], r79, books: [...new Set(ents.map((e) => e.product_id))], entitlements: ents };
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

// Утас + номын кодоор нэвтрэх (нууц үггүй). Код анх оруулсан дугаарт түгжигдэнэ.
// - Код ашиглагдсан: зөвхөн түүнийг ашигласан хэрэглэгчийн дугаараар нэвтэрнэ.
// - Шинэ код + шинэ дугаар: бүртгэл үүсгэж, эрх өгөөд нэвтрүүлнэ.
// - Шинэ код + бүртгэлтэй дугаар: кодын захиалгын утас тэр дугаар бол нэмнэ, үгүй бол татгалзана
//   (өөр хүний аккаунтыг шинэ кодоор эзэмшихээс сэргийлнэ).
export async function codeLogin(request, env, body) {
  const phone = normPhone(body.phone);
  const code = normCode(body.code);
  if (!phone) return err('phone');
  if (!okDevice(body.device_id)) return err('device');
  const ip = clientIp(request);
  if ((await recentCount(env, 'code_fail', 'detail', phone, 15)) >= 8 || (await recentCount(env, 'code_fail', 'ip', ip, 15)) >= 20)
    return err('rate_limited', 429);
  const fail = async (e, st, uid) => {
    await logAccess(env, { user_id: uid || null, device_id: body.device_id, action: 'code_fail', detail: phone, ip });
    return err(e, st);
  };
  const row = code && (await env.DB.prepare(
    'SELECT c.code, c.product_ids, c.used_by, o.phone AS order_phone FROM activation_codes c LEFT JOIN orders o ON o.id = c.order_id WHERE c.code = ?1'
  ).bind(code).first());
  if (!row) return fail('code_invalid', 401);
  let u = await env.DB.prepare('SELECT id, name, role, device_limit, disabled_at FROM users WHERE phone = ?1').bind(phone).first();
  if (row.used_by) {
    if (!u || u.id !== row.used_by) return fail('code_other_phone', 409, u && u.id);
  } else {
    if (u && row.order_phone !== phone) return fail('phone_exists', 409, u.id);
    if (!u) {
      const name = String(body.name || '').trim().slice(0, 40) || 'Сурагч ' + phone.slice(-4);
      u = await env.DB.prepare("INSERT INTO users(phone, name, password_hash) VALUES(?1,?2,'-') RETURNING id, name, role, device_limit, disabled_at").bind(phone, name).first();
      await env.DB.prepare('INSERT INTO learners(user_id, nickname) VALUES(?1,?2)').bind(u.id, name).run();
    }
    const upd = await env.DB.prepare("UPDATE activation_codes SET used_by = ?1, used_at = datetime('now') WHERE code = ?2 AND used_by IS NULL").bind(u.id, code).run();
    if (!upd.meta.changes) return fail('code_other_phone', 409, u.id);
    await env.DB.batch(row.product_ids.split(',').filter(Boolean).map((p) =>
      env.DB.prepare("INSERT INTO user_entitlements(user_id, product_id, source, ref) VALUES(?1,?2,'code',?3)").bind(u.id, p, code)));
    await logAccess(env, { user_id: u.id, device_id: body.device_id, action: 'activate', detail: code, ip });
  }
  if (u.disabled_at) return fail('credentials', 401, u.id);
  const { sid, kicked } = await createSession(env, u, body.device_id, label(request));
  await logAccess(env, { user_id: u.id, device_id: body.device_id, action: 'login_code', ip });
  return json({ ok: true, user: { id: u.id, phone, name: u.name, role: u.role }, devices_signed_out: kicked }, 200, { 'set-cookie': sessionCookie(sid, SESSION_DAYS * 86400) });
}

export async function logout(request, env, user) {
  if (user) await env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(user.session_id).run();
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0) });
}

export async function me(env, user) {
  const learners = await env.DB.prepare('SELECT l.id, l.nickname, l.avatar, l.daily_goal, p.v AS photo_v FROM learners l LEFT JOIN learner_photos p ON p.learner_id = l.id WHERE l.user_id = ?1 ORDER BY l.id').bind(user.id).all();
  const devices = await env.DB.prepare('SELECT device_id, label, last_seen FROM devices WHERE user_id = ?1 ORDER BY last_seen DESC').bind(user.id).all();
  const a = await accessOf(env, user.id);
  const dv = await env.DB.prepare("SELECT v FROM meta WHERE k='data_version'").first();
  const ev = await env.DB.prepare("SELECT v FROM meta WHERE k='edits_version'").first();
  return json({
    data_version: dv ? dv.v : '0',
    edits_version: ev ? ev.v : '0',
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

// Хүүхэд энэ хэрэглэгчийнх эсэх
async function ownLearner(env, user, id) {
  return env.DB.prepare('SELECT id FROM learners WHERE id = ?1 AND user_id = ?2').bind(+id || 0, user.id).first();
}

// Дуртай үгс: GET ?learner_id=  →  {ids:[...]}
export async function favoritesGet(request, env, user) {
  const lid = new URL(request.url).searchParams.get('learner_id');
  if (!(await ownLearner(env, user, lid))) return err('learner', 404);
  const r = await env.DB.prepare('SELECT vocab_id FROM favorites WHERE learner_id = ?1 ORDER BY at DESC').bind(+lid).all();
  return json({ ids: r.results.map((x) => x.vocab_id) });
}
// POST {learner_id, vocab_id, on}
export async function favoritesSet(env, user, body) {
  if (!(await ownLearner(env, user, body.learner_id))) return err('learner', 404);
  const vid = +body.vocab_id || 0;
  if (vid < 1 || vid > 30000) return err('vocab_id');
  if (body.on) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM favorites WHERE learner_id = ?1').bind(+body.learner_id).first();
    if (n.n >= 2000) return err('favorites_limit', 409);
    await env.DB.prepare('INSERT OR IGNORE INTO favorites(learner_id, vocab_id) VALUES(?1,?2)').bind(+body.learner_id, vid).run();
  } else await env.DB.prepare('DELETE FROM favorites WHERE learner_id = ?1 AND vocab_id = ?2').bind(+body.learner_id, vid).run();
  return json({ ok: true });
}
// POST /api/learners/<id> {nickname?, daily_goal?, avatar?}
export async function updateLearner(env, user, id, body) {
  if (!(await ownLearner(env, user, id))) return err('learner', 404);
  const nick = body.nickname === undefined ? null : String(body.nickname).trim().slice(0, 30) || null;
  const goal = body.daily_goal === undefined ? null : Math.max(5, Math.min(100, +body.daily_goal || 10));
  const av = body.avatar === undefined ? null : String(body.avatar).slice(0, 16);
  await env.DB.prepare('UPDATE learners SET nickname = COALESCE(?1, nickname), daily_goal = COALESCE(?2, daily_goal), avatar = COALESCE(?3, avatar) WHERE id = ?4')
    .bind(nick, goal, av, +id).run();
  return json({ ok: true });
}

// POST /api/learners/<id>/photo {img: 'data:image/jpeg;base64,…'} эсвэл {img: null} = устгах
const PHOTO_RE = /^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/;
export async function setPhoto(env, user, id, body) {
  if (!(await ownLearner(env, user, id))) return err('learner', 404);
  if (body.img === null) {
    await env.DB.prepare('DELETE FROM learner_photos WHERE learner_id = ?1').bind(+id).run();
    return json({ ok: true, photo_v: null });
  }
  const img = String(body.img || '');
  if (img.length > 60000 || !PHOTO_RE.test(img)) return err('photo');
  const v = Math.floor(Date.now() / 1000);
  await env.DB.prepare('INSERT INTO learner_photos(learner_id, img, v) VALUES(?1,?2,?3) ON CONFLICT(learner_id) DO UPDATE SET img = ?2, v = ?3').bind(+id, img, v).run();
  return json({ ok: true, photo_v: v });
}
// GET /api/photo/<learner_id> — нэвтэрсэн хэрэглэгч бүр (шилдгийн жагсаалтад харагдана)
export async function getPhoto(env, id) {
  const r = await env.DB.prepare('SELECT img FROM learner_photos WHERE learner_id = ?1').bind(+id).first();
  if (!r) return err('not_found', 404);
  const i = r.img.indexOf(',');
  const bin = Uint8Array.from(atob(r.img.slice(i + 1)), (c) => c.charCodeAt(0));
  return new Response(bin, { headers: { 'content-type': r.img.slice(5, r.img.indexOf(';')), 'cache-control': 'private, max-age=2592000', 'x-content-type-options': 'nosniff' } });
}

// POST /api/auth/password {old_password, new_password} — бусад төхөөрөмжийн сессийг гаргана
export async function changePassword(request, env, user, body) {
  const oldPw = String(body.old_password || ''), newPw = String(body.new_password || '');
  if (newPw.length < 8 || newPw.length > 128) return err('password');
  const ip = clientIp(request);
  if ((await recentCount(env, 'pw_fail', 'user', user.id, 15)) >= 5) return err('rate_limited', 429);
  const u = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?1').bind(user.id).first();
  if (!(await verifyPassword(oldPw, u.password_hash))) {
    await logAccess(env, { user_id: user.id, device_id: user.device_id, action: 'pw_fail', ip });
    return err('credentials', 401);
  }
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET password_hash = ?1 WHERE id = ?2').bind(await hashPassword(newPw), user.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1 AND id <> ?2').bind(user.id, user.session_id),
  ]);
  await logAccess(env, { user_id: user.id, device_id: user.device_id, action: 'pw_change', ip });
  return json({ ok: true });
}
