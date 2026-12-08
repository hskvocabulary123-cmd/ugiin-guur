// Нийтлэг туслах функцууд.
export const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
export const err = (code, status = 400, extra) => json({ error: code, ...(extra || {}) }, status);

const enc = new TextEncoder();
export const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const fromHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
export const randHex = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));

export function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Монгол утасны дугаар → 8 оронтой тоо, буруу бол null
export function normPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('976')) d = d.slice(3);
  return /^[5-9]\d{7}$/.test(d) ? d : null;
}

// Нууц үг: PBKDF2-SHA256. Хадгалах хэлбэр: pbkdf2$<давталт>$<давс hex>$<хаш hex>
export const PBKDF2_ITER = 60000;
async function pbkdf2(password, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
export async function hashPassword(password, iter = PBKDF2_ITER) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${iter}$${hex(salt)}$${await pbkdf2(password, salt, iter)}`;
}
export async function verifyPassword(password, stored) {
  const [alg, iter, salt, h] = String(stored || '').split('$');
  if (alg !== 'pbkdf2') return false;
  return timingSafeEqual(await pbkdf2(password, fromHex(salt), +iter), h);
}

export async function hmacHex(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}

// Идэвхжүүлэх код: UG-XXXX-XXXX (андуурагдах 0 O 1 I ороогүй)
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function newCode() {
  const b = crypto.getRandomValues(new Uint8Array(8));
  const s = [...b].map((x) => ABC[x % 32]).join('');
  return `UG-${s.slice(0, 4)}-${s.slice(4)}`;
}
export const normCode = (c) => {
  const s = String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^UG/, '');
  return s.length === 8 ? `UG-${s.slice(0, 4)}-${s.slice(4)}` : null;
};

export async function readJson(request, max = 64 * 1024) {
  const t = await request.text();
  if (t.length > max) throw new Error('too_large');
  try { return JSON.parse(t || '{}'); } catch { throw new Error('bad_json'); }
}

export function getCookie(request, name) {
  const c = request.headers.get('cookie') || '';
  for (const part of c.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export const clientIp = (request) => request.headers.get('cf-connecting-ip') || '';

export async function logAccess(env, { user_id = null, device_id = null, action, detail = null, ip = null }) {
  await env.DB.prepare('INSERT INTO access_log(user_id, device_id, action, detail, ip) VALUES(?1,?2,?3,?4,?5)')
    .bind(user_id, device_id, action, detail, ip).run();
}

// Сүүлийн N минутад тухайн үйлдэл хэдэн удаа болсон (хурдны хязгаарт)
export async function recentCount(env, action, field, value, minutes) {
  const r = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM access_log WHERE action = ?1 AND ${field === 'ip' ? 'ip' : field === 'user' ? 'user_id' : 'detail'} = ?2 AND at > datetime('now', ?3)`
  ).bind(action, value, `-${minutes} minutes`).first();
  return r.n;
}
