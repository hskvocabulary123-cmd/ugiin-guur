// Дэлгүүрийн Apps Script-ээс «төлбөр батлагдсан» мэдэгдэл (HMAC гарын үсэгтэй).
// Header: x-ug-signature = hex(HMAC-SHA256(HOOK_SECRET, "<x-ug-timestamp>.<raw body>")), x-ug-timestamp = unix секунд.
// Body: {order_id, phone, name, items:{b1:1,...}, total, invoice_id}
// Хариу: {ok, code}. Нэг захиалгад нэг л код (давтан ирвэл хуучныг буцаана).
import { json, err, hmacHex, timingSafeEqual, normPhone, newCode } from './util.js';

const PRODUCTS = new Set(['b1', 'b2', 'b3', 'b4', 'biz', 'mine', 'build']);

export async function orderPaid(request, env) {
  if (!env.HOOK_SECRET || env.HOOK_SECRET.length < 24) return err('hook_disabled', 503);
  const ts = request.headers.get('x-ug-timestamp') || '';
  const sig = request.headers.get('x-ug-signature') || '';
  const raw = await request.text();
  if (raw.length > 32 * 1024) return err('too_large', 413);
  if (!/^\d{10}$/.test(ts) || Math.abs(Date.now() / 1000 - +ts) > 600) return err('stale', 401);
  if (!timingSafeEqual(await hmacHex(env.HOOK_SECRET, `${ts}.${raw}`), sig)) return err('signature', 401);
  let b;
  try { b = JSON.parse(raw); } catch { return err('bad_json'); }
  const orderId = String(b.order_id || '').slice(0, 64);
  const phone = normPhone(b.phone);
  const items = Object.entries(b.items || {}).filter(([k, v]) => PRODUCTS.has(k) && +v > 0).map(([k]) => k);
  if (!orderId || !phone || !items.length) return err('fields');

  const existing = await env.DB.prepare('SELECT code FROM activation_codes WHERE order_id = ?1').bind(orderId).first();
  if (existing) return json({ ok: true, code: existing.code, duplicate: true });

  let code = newCode();
  for (let i = 0; i < 3 && (await env.DB.prepare('SELECT 1 FROM activation_codes WHERE code = ?1').bind(code).first()); i++) code = newCode();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO orders(id, phone, name, items, total, qpay_invoice_id, paid_at) VALUES(?1,?2,?3,?4,?5,?6, datetime('now'))
       ON CONFLICT(id) DO NOTHING`
    ).bind(orderId, phone, String(b.name || '').slice(0, 80), JSON.stringify(b.items || {}), Math.round(+b.total || 0), String(b.invoice_id || '').slice(0, 80) || null),
    env.DB.prepare("INSERT INTO payments(order_id, provider, amount, status, raw) VALUES(?1,'qpay',?2,'PAID',?3)").bind(orderId, Math.round(+b.total || 0), raw.slice(0, 4000)),
    env.DB.prepare("INSERT INTO activation_codes(code, order_id, product_ids, source) VALUES(?1,?2,?3,'order')").bind(code, orderId, items.join(',')),
  ]);
  return json({ ok: true, code });
}
