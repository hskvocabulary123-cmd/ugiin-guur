/*  Үгийн гүүр — захиалга + QPay (Merchant V2)
 *  Script Properties (Project Settings → Script properties):
 *    QPAY_CLIENT_ID, QPAY_CLIENT_SECRET, QPAY_INVOICE_CODE   ← QPay-ээс авсан мэдээлэл
 *    QPAY_URL  (заавал биш) туршилтад: https://merchant-sandbox.qpay.mn
 *    APP_HOOK_URL, APP_HOOK_SECRET  ← сурах апп-д код үүсгүүлэх (хоосон бол код үүсгэхгүй, дэлгүүр хэвээр ажиллана)
 */
var SITE = 'https://hskvocabulary123-cmd.github.io/ugiin-guur/';
var HEAD = ['Огноо','Дугаар','Нэр','Утас','Сошиал','Хот/аймаг','Хаяг','Ном','Дүн','Төлбөр','Төлсөн хүн','Шалгасан'];

function props_() { return PropertiesService.getScriptProperties(); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_() {
  var p = props_(), id = p.getProperty('ID'), ss;
  if (id) { ss = SpreadsheetApp.openById(id); }
  else { ss = SpreadsheetApp.create('Үгийн гүүр захиалгууд'); p.setProperty('ID', ss.getId()); ss.appendRow(HEAD); }
  return ss;
}
function addRow_(d, checked) {
  try {   // эзэнд имэйлээр мэдэгдэх (скрипт эзэмшигчийн өөрийн имэйл рүү)
    var to = Session.getEffectiveUser().getEmail();
    if (to) MailApp.sendEmail(to, (d.pay === 'QPay' ? 'QPay төлбөр орлоо · ' : 'Шинэ захиалга · ') + d.id,
      (checked ? checked + '\n\n' : '') + (d.text || [d.name, d.phone, d.city + ' ' + (d.address || ''), d.items, d.total + '₮'].join('\n')));
  } catch (_) {}
  sheet_().appendRow([new Date(), d.id, d.name, "'" + d.phone, d.social, d.city, d.address, d.items, d.total, d.pay, d.payer, checked || '']);
}

function doPost(e) {
  if (e && e.parameter && e.parameter.inv) { try { qpayCheck_(e.parameter.inv); } catch (_) {} return ContentService.createTextOutput('SUCCESS'); }
  var d = JSON.parse(e.postData.contents);
  if (d.action === 'qpay_status') return out_(qpayStatus_(d.id));
  if (d.action === 'qpay_create') return out_(qpayCreate_(d));
  if (d.action === 'qpay_check')  return out_(qpayCheck_(d.id));
  addRow_(d, '');                                   // дансаар төлсөн захиалга
  return out_({ ok: true });
}
// QPay төлбөр орох үед энэ хаяг руу дуудна (callback)
function doGet(e) {
  if (e && e.parameter && e.parameter.inv) { try { qpayCheck_(e.parameter.inv); } catch (_) {} }
  return ContentService.createTextOutput('SUCCESS');
}

/* ---------- QPay ---------- */
function base_() { return (props_().getProperty('QPAY_URL') || 'https://merchant.qpay.mn').replace(/\/+$/, ''); }
/* Token: QPay-ийн зааврын дагуу — expires_in (Unix секунд) хүртэл дахин ашиглана, дуусвал /v2/auth/refresh,
   болохгүй бол /v2/auth/token. Token-ийг зөвхөн серверийн түр cache-д хадгална (хөтөч рүү хэзээ ч явуулахгүй). */
function ttl_(exp) { var t = Math.floor((+exp || 0) - Date.now() / 1000) - 60; return Math.max(0, Math.min(t, 21600)); }
function saveTok_(j) {
  var c = CacheService.getScriptCache(), t = ttl_(j.expires_in);
  if (t > 0) c.put('qpay_token', j.access_token, t);
  var rt = ttl_(j.refresh_expires_in); if (j.refresh_token && rt > 0) c.put('qpay_refresh', j.refresh_token, rt);
}
function newToken_() {
  var p = props_(), id = p.getProperty('QPAY_CLIENT_ID'), sec = p.getProperty('QPAY_CLIENT_SECRET');
  if (!id || !sec) throw new Error('not_configured');
  var r = UrlFetchApp.fetch(base_() + '/v2/auth/token', { method: 'post', muteHttpExceptions: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(id + ':' + sec) } });
  var j = JSON.parse(r.getContentText() || '{}');
  if (!j.access_token) throw new Error('auth_failed ' + r.getResponseCode());
  saveTok_(j); return j.access_token;
}
function token_(force) {
  var c = CacheService.getScriptCache();
  if (force) { c.remove('qpay_token'); c.remove('qpay_refresh'); return newToken_(); }
  var t = c.get('qpay_token'); if (t) return t;
  var rt = c.get('qpay_refresh');
  if (rt) {
    var r = UrlFetchApp.fetch(base_() + '/v2/auth/refresh', { method: 'post', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + rt } });
    var j = JSON.parse(r.getContentText() || '{}');
    if (j.access_token) { saveTok_(j); return j.access_token; }
  }
  return newToken_();
}
function api_(path, body) {
  var send = function (tok) {
    return UrlFetchApp.fetch(base_() + path, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + tok }, payload: JSON.stringify(body) });
  };
  var r = send(token_(false));
  if (r.getResponseCode() === 401 || r.getResponseCode() === 403) r = send(token_(true));   // хамгийн ихдээ 1 удаа дахин
  var j = {}; try { j = JSON.parse(r.getContentText() || '{}'); } catch (_) {}
  return { code: r.getResponseCode(), j: j };
}
// Үнийг сайтаас (prices.json) авч дахин тооцно — худалдан авагч дүнг өөрчилж чадахгүй
function prices_() {
  var c = CacheService.getScriptCache(), s = c.get('prices');
  if (!s) { s = UrlFetchApp.fetch(SITE + 'prices.json?t=' + Date.now()).getContentText(); c.put('prices', s, 600); }
  return JSON.parse(s);
}
function total_(cart) {
  var P = prices_(), sub = 0, n = 0, sets = Infinity, bb = 0;
  Object.keys(cart || {}).forEach(function (id) {
    var q = Math.max(0, Math.floor(+cart[id] || 0)); if (!q || !P.books[id]) return;
    sub += P.books[id].price * q; n += q;
  });
  if (!n) throw new Error('empty');
  Object.keys(P.books).forEach(function (id) { if (P.books[id].bundle) { bb++; sets = Math.min(sets, Math.floor(+cart[id] || 0)); } });
  var disc = bb > 1 && isFinite(sets) ? sets * P.bundleDiscount : 0;
  return sub - disc + P.delivery;
}
function qpayCreate_(d) {
  try {
    if (!/^UG-[0-9-]+$/.test(d.id || '')) return { ok: false, error: 'bad_id' };
    var p = props_(), saved = p.getProperty('Q_' + d.id);
    if (saved) { var s = JSON.parse(saved); if (s.inv) return { ok: true, total: s.total, qr: s.qr, urls: s.urls, invoice_id: s.inv }; }
    var total = total_(d.cart);
    var r = api_('/v2/invoice', {
      invoice_code: p.getProperty('QPAY_INVOICE_CODE'),
      sender_invoice_no: d.id,
      invoice_receiver_code: 'terminal',
      invoice_description: 'Үгийн гүүр ' + d.id,
      amount: total,
      callback_url: ScriptApp.getService().getUrl() + '?inv=' + encodeURIComponent(d.id)
    });
    if (!r.j.invoice_id) return { ok: false, error: 'invoice_failed', code: r.code, msg: r.j.message || r.j.error };
    var f = d.f || {}; f.total = total; f.pay = 'QPay'; f.id = d.id;
    var rec = { inv: r.j.invoice_id, total: total, f: f, cart: d.cart || {}, qr: r.j.qr_image, urls: (r.j.urls || []).map(function (u) { return { name: u.name, logo: u.logo, link: u.link }; }) };
    p.setProperty('Q_' + d.id, JSON.stringify(rec));
    return { ok: true, total: total, qr: rec.qr, urls: rec.urls, invoice_id: rec.inv };
  } catch (err) { return { ok: false, error: String(err.message || err) }; }
}
// Хөтөч зөвхөн манай хадгалсан төлөвийг асууна. QPay-ийн /payment/check-ийг callback ирэхэд,
// эсвэл callback ирээгүй бол 30 секундэд нэгээс илүүгүй дууддаг (QPay-ийн "ойр ойрхон poll хийхгүй" зөвлөмж).
function qpayStatus_(id) {
  var p = props_();
  if (p.getProperty('PAID_' + id)) return { ok: true, paid: true, code: appCodeFor_(id) };
  if (!p.getProperty('Q_' + id)) return { ok: false, error: 'unknown' };
  var c = CacheService.getScriptCache();
  if (c.get('chk_' + id)) return { ok: true, paid: false };
  c.put('chk_' + id, '1', 30);
  return qpayCheck_(id);
}
function qpayCheck_(id) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var p = props_();
    if (p.getProperty('PAID_' + id)) return { ok: true, paid: true, code: p.getProperty('CODE_' + id) || '' };
    var s = p.getProperty('Q_' + id); if (!s) return { ok: false, error: 'unknown' };
    var rec = JSON.parse(s);
    var r = api_('/v2/payment/check', { object_type: 'INVOICE', object_id: rec.inv, offset: { page_number: 1, page_limit: 100 } });
    var paid = (r.j.rows || []).filter(function (x) { return x.payment_status === 'PAID'; })
                               .reduce(function (a, x) { return a + (+x.payment_amount || 0); }, 0);
    if (paid >= rec.total) {
      rec.f.payer = 'QPay';
      var code = appHook_(id, rec, paid);
      if (code) p.setProperty('CODE_' + id, code);
      else if (unlocks_(rec.cart)) p.setProperty('H_' + id, JSON.stringify({ f: { phone: rec.f.phone, name: rec.f.name }, cart: rec.cart, inv: rec.inv, paid: paid }));
      addRow_(rec.f, 'QPay ✓ ' + paid + '₮ автоматаар баталгаажсан' + (code ? ' · Апп код: ' + code : unlocks_(rec.cart) ? ' · Апп код үүсээгүй (дахин оролдоно)' : ''));
      p.setProperty('PAID_' + id, '1'); p.deleteProperty('Q_' + id);
      return { ok: true, paid: true, code: code };
    }
    return { ok: true, paid: false };
  } catch (err) { return { ok: false, error: String(err.message || err) }; }
  finally { lock.releaseLock(); }
}

// ---------- Сурах апп: төлбөр батлагдмагц «эрх нээх код» үүсгүүлэх ----------
// Апп-ыг нээдэг ном (уул уурхай, барилгын тольноос бусад) сагсанд байвал л код үүсгэнэ.
var APP_UNLOCK = ['b1', 'b2', 'b3', 'b4', 'biz', 'mine', 'build'];
function unlocks_(cart) { return APP_UNLOCK.some(function (k) { return +((cart || {})[k] || 0) > 0; }); }
function appHook_(id, rec, paid) {
  try {
    if (!unlocks_(rec.cart)) return '';
    var p = props_(), url = p.getProperty('APP_HOOK_URL'), secret = p.getProperty('APP_HOOK_SECRET');
    if (!url || !secret) return '';
    var f = rec.f || {};
    var body = JSON.stringify({ order_id: id, phone: String(f.phone || ''), name: String(f.name || ''), items: rec.cart || {}, total: paid, invoice_id: rec.inv || '' });
    var ts = String(Math.floor(Date.now() / 1000));
    var sig = Utilities.computeHmacSha256Signature(ts + '.' + body, secret, Utilities.Charset.UTF_8)
      .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
    var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: body, muteHttpExceptions: true,
                                     headers: { 'x-ug-timestamp': ts, 'x-ug-signature': sig } });
    var j = JSON.parse(r.getContentText() || '{}');
    return j.code || '';
  } catch (err) { return ''; }
}
// Төлөгдсөн захиалгын код (эхний оролдлого бүтээгүй бол 30 секундэд нэг удаа дахин оролдоно)
function appCodeFor_(id) {
  var p = props_(), code = p.getProperty('CODE_' + id);
  if (code) return code;
  var h = p.getProperty('H_' + id); if (!h) return '';
  var c = CacheService.getScriptCache(); if (c.get('hk_' + id)) return ''; c.put('hk_' + id, '1', 30);
  var rec = JSON.parse(h);
  code = appHook_(id, rec, rec.paid);
  if (code) {
    p.setProperty('CODE_' + id, code); p.deleteProperty('H_' + id);
    try { var to = Session.getEffectiveUser().getEmail(); if (to) MailApp.sendEmail(to, 'Апп код үүслээ · ' + id, id + ' захиалгын апп код: ' + code + '\nУтас: ' + (rec.f.phone || '')); } catch (_) {}
  }
  return code;
}
// ТУРШИЛТ (мөнгө хөдлөхгүй): testAppHook-ийг сонгоод ▶ Run → Execution log-д «АМЖИЛТТАЙ: UG-…» гарвал холболт зөв.
// Туршилтын код (mine) хэн ч оруулаагүй тул юуг ч нээхгүй, захиалга TEST- гэж эхэлнэ.
function testAppHook() {
  var save = APP_UNLOCK; APP_UNLOCK = ['mine'];
  var code = appHook_('TEST-' + Date.now(), { f: { phone: '88000000', name: 'Туршилт' }, cart: { mine: 1 }, inv: 'TEST' }, 1);
  APP_UNLOCK = save;
  Logger.log(code ? 'АМЖИЛТТАЙ: ' + code : 'Алдаа: APP_HOOK_URL / APP_HOOK_SECRET шалгана уу');
}

// ТУРШИЛТ: редактор дээр энэ функцийг сонгоод ▶ Run дарна. Мөнгө хөдлөхгүй, зөвхөн QPay-д нэвтэрч чадаж байгааг шалгана.
function testQpay() {
  var t = token_(true);
  Logger.log(t ? 'АМЖИЛТТАЙ: QPay-д холбогдлоо ✓' : 'Алдаа');
  Logger.log('Callback хаяг: ' + ScriptApp.getService().getUrl());
}
