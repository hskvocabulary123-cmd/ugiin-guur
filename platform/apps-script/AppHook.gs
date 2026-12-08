/*  Үгийн гүүр — QPay төлбөр батлагдмагц сурах апп-д «эрх нээх код» үүсгүүлэх нэмэлт.
 *  ЭНЭ ФАЙЛЫГ ОДООХОНДОО СУУЛГААГҮЙ. Суулгахдаа (эзний зөвшөөрөлтэй):
 *   1) Apps Script төсөлд шинэ файл AppHook.gs нэмээд энэ кодыг хуулна.
 *   2) Script Properties: APP_HOOK_URL = https://ugiin-guur-app-api.hskvocabulary123.workers.dev/api/hooks/order-paid
 *                         APP_HOOK_SECRET = Worker-ийн HOOK_SECRET-тэй яг ижил (32+ тэмдэгт)
 *   3) Code.gs-д 2 жижиг өөрчлөлт:
 *      qpayCreate_ дотор:  var rec = { inv: ..., total: total, f: f, ...    →  дээр нь  cart: d.cart  талбар нэмнэ
 *      qpayCheck_ дотор:   addRow_(rec.f, 'QPay ✓ ' + paid + '₮ автоматаар баталгаажсан');
 *                     →    var code = appHook_(id, rec, paid);
 *                          addRow_(rec.f, 'QPay ✓ ' + paid + '₮ автоматаар баталгаажсан' + (code ? ' · Апп код: ' + code : ''));
 *                          if (code) p.setProperty('CODE_' + id, code);
 *  Hook амжилтгүй болсон ч захиалга, Sheet, имэйл хэвээр ажиллана (try/catch).
 */
function appHook_(id, rec, paid) {
  try {
    var p = PropertiesService.getScriptProperties();
    var url = p.getProperty('APP_HOOK_URL'), secret = p.getProperty('APP_HOOK_SECRET');
    if (!url || !secret) return '';
    var f = rec.f || {};
    var body = JSON.stringify({ order_id: id, phone: String(f.phone || ''), name: String(f.name || ''),
                                items: rec.cart || {}, total: paid, invoice_id: rec.inv || '' });
    var ts = String(Math.floor(Date.now() / 1000));
    var sig = Utilities.computeHmacSha256Signature(ts + '.' + body, secret, Utilities.Charset.UTF_8)
      .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
    var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: body, muteHttpExceptions: true,
                                     headers: { 'x-ug-timestamp': ts, 'x-ug-signature': sig } });
    var j = JSON.parse(r.getContentText() || '{}');
    return j.code || '';
  } catch (err) { return ''; }
}

// ТУРШИЛТ (мөнгө хөдлөхгүй): ▶ Run → Log-д "UG-...." код гарвал холболт зөв.
function testAppHook() {
  Logger.log(appHook_('TEST-' + Date.now(), { f: { phone: '88000000', name: 'Туршилт' }, cart: { mine: 1 }, inv: 'TEST' }, 1));   // mine = апп нээдэггүй тул аюулгүй
}
