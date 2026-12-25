// Messenger / Instagram / Facebook доторх цонхноос утасны жинхэнэ хөтөч (Safari/Chrome) руу гаргах туслах.
//  Android: intent:// — нэг товчоор Chrome нээгдэнэ.
//  iPhone + Meta-гийн апп: Safari руу автоматаар шилжихийг Meta хаадаг (x-safari-https ч ажиллахгүй),
//    тиймээс «Холбоос хуулах» → Safari-д буулгах, эсвэл ⋯ цэс.
//  iPhone + бусад апп (Viber, Telegram …): x-safari-https:// оролдоод, болохгүй бол заавар.
// Холбоост номын код, утасны дугаар (мэдэгдэж байвал) хамт явна: шинэ хөтөч дээр дахин бичих шаардлагагүй.
(function () {
  var UA = navigator.userAgent || '';
  var android = /Android/i.test(UA);
  var ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  var meta = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|LightSpeed|Instagram|Barcelona/i.test(UA);
  var iab = meta || /Line\/|KAKAOTALK|Viber|musical_ly|TikTok|BytedanceWebview/i.test(UA)
    || (ios && !navigator.standalone && !/Safari\//.test(UA))
    || (android && /; wv\)/.test(UA));

  // Код, утсыг агуулсан холбоос (app.js мөн ашиглана)
  function handoff() {
    var L = localStorage, code = '', ph = '';
    try { code = L.ug_code || (window.UG_MYCODE && window.UG_MYCODE()) || ''; ph = L.ug_phone || ''; } catch (_) {}
    var base = location.origin + '/#/';
    return code ? base + '?code=' + encodeURIComponent(code) + (ph ? '&ph=' + encodeURIComponent(ph) : '') : base;
  }
  window.UG_HANDOFF = handoff;
  if (!iab) return;
  window.UG_IAB = true;
  var name = /Instagram/i.test(UA) ? 'Instagram' : /Messenger|LightSpeed|FB_IAB\/(MESSENGER|Orca)/i.test(UA) ? 'Messenger' : meta ? 'Facebook' : /Viber/i.test(UA) ? 'Viber' : 'Энэ апп';
  var BR = android ? 'Chrome' : 'Safari', BY = android ? 'Chrome-оор' : 'Safari-аар';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
  function para(parts) { var p = el('p'); parts.forEach(function (x) { p.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); }); return p; }
  function step(n, parts) { var r = el('div', 'ig-step'); r.appendChild(el('span', 'ig-n', n)); r.appendChild(para(parts)); return r; }

  // ⋯ цэсээр нээхэд ч код хамт явахын тулд хаягийн мөрийг бэлдэнэ
  function primeUrl() { try { history.replaceState(history.state, '', handoff().slice(location.origin.length)); } catch (_) {} }

  function intentUrl(url) { return 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end'; }
  // Гарах оролдлого. Хуудас 2 секундийн дараа ч нээлттэй байвал onStay дуудна.
  function leave(href, onStay) {
    var left = false, mark = function () { left = true; };
    var vis = function () { if (document.hidden) mark(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('pagehide', mark, { once: true });
    location.href = href;
    setTimeout(function () { document.removeEventListener('visibilitychange', vis); if (!left) onStay(); }, 2000);
  }

  function guide() {
    if (document.querySelector('.ig-wrap')) return;
    primeUrl();
    var url = handoff();
    var wrap = el('div', 'ig-wrap'); wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    var card = el('div', 'ig-card'); wrap.appendChild(card);
    var close = function () { wrap.remove(); };
    card.appendChild(el('div', 'ig-logo', '词'));
    card.appendChild(el('h2', '', 'Апп-аа ' + BY + ' нээгээрэй'));
    card.appendChild(el('p', 'ig-lead', BR + ' дээр нээвэл утсандаа суулгаж, дараа нь нүүр дэлгэцээсээ шууд орно.'));

    var box = el('div', 'ig-steps'), manual = el('div', 'ig-steps ig-menu');
    // Арга: цэсээр нээх
    var dots = el('b', 'ig-dots', android ? '⋮' : '⋯');
    manual.appendChild(step('1', ['Дэлгэцийн буланд байгаа ', dots, ' товчийг дарна.']));
    manual.appendChild(step('2', [el('b', '', android ? '«Chrome-оор нээх»' : '«Гадаад хөтчөөр нээх»'), el('span', 'ig-en', android ? ' (Open in Chrome)' : ' (Open in external browser)'), ' гэснийг сонгоно.']));

    // Арга: хуулах
    var copied = el('div', 'ig-steps ig-copied'); copied.hidden = true;
    copied.appendChild(el('p', 'ig-ok', '✓ Холбоос хуулагдлаа. Одоо:'));
    copied.appendChild(step('1', [el('b', '', BR), '-оо нээнэ.']));
    copied.appendChild(step('2', ['Хаягийн мөрөнд удаан дарж ', el('b', '', '«Буулгах»'), el('span', 'ig-en', ' (Paste)'), ' гэнэ.']));
    var inp = el('input'); inp.readOnly = true; inp.hidden = true; inp.setAttribute('aria-label', 'Апп-ын холбоос');
    var copy = function () {
      var ok = function () { copied.hidden = false; copied.scrollIntoView({ block: 'nearest' }); };
      var fb = function () {
        inp.hidden = false; inp.value = url; inp.focus(); inp.select(); inp.setSelectionRange(0, url.length);
        var done = false; try { done = document.execCommand('copy'); } catch (_) {}
        if (done) { inp.hidden = true; ok(); } else copied.hidden = true;
      };
      try { navigator.clipboard.writeText(url).then(ok, fb); } catch (_) { fb(); }
    };

    var showManual = function () { more.open = true; more.scrollIntoView({ block: 'nearest' }); };
    var more = el('details', 'ig-more');
    if (android || !meta) {
      box.appendChild(btn('ig-pri', BY + ' нээх', function () { leave(android ? intentUrl(url) : url.replace(/^https:/, 'x-safari-https:'), showManual); }));
      more.appendChild(el('summary', '', 'Нээгдэхгүй байна уу?'));
      more.appendChild(manual); more.appendChild(btn('ig-sec', 'Холбоос хуулах', copy)); more.appendChild(inp); more.appendChild(copied);
      card.appendChild(box); card.appendChild(more);
    } else {
      box.appendChild(btn('ig-pri', 'Холбоос хуулах', copy)); box.appendChild(inp);
      card.appendChild(box); card.appendChild(copied);
      more.open = true; more.appendChild(el('summary', '', 'Эсвэл цэсээр нээх')); more.appendChild(manual); card.appendChild(more);
    }
    card.appendChild(btn('ig-skip', 'Одоохондоо энд үзэх', close));
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    document.body.appendChild(wrap);
  }
  window.UG_IAB_GUIDE = guide;

  var css = el('style');
  css.textContent = '.ig-bar{flex:0 0 auto;display:flex;align-items:center;gap:10px;padding:9px 14px;padding-top:calc(9px + env(safe-area-inset-top,0px));background:#d93025;color:#fff;font:600 14px/1.35 -apple-system,system-ui,sans-serif}'
    + '.ig-bar span{flex:1}.ig-bar button{flex:none;border:0;border-radius:999px;min-height:40px;padding:0 18px;background:#fff;color:#b3261e;font-weight:800;font-size:15px}'
    + '.ig-wrap{position:fixed;inset:0;z-index:10000;background:rgba(10,25,18,.6);overflow:auto;display:flex;align-items:flex-end;justify-content:center;font:16px/1.5 -apple-system,system-ui,sans-serif}'
    + '.ig-card{background:#fff;color:#14231d;border-radius:24px 24px 0 0;padding:22px 20px calc(18px + env(safe-area-inset-bottom,0px));display:grid;gap:14px;width:100%;max-width:480px}'
    + '@media(min-width:560px){.ig-wrap{align-items:center}.ig-card{border-radius:24px}}'
    + '.ig-logo{width:52px;height:52px;border-radius:14px;background:#2f7d5b;color:#fff;display:grid;place-items:center;font:700 30px "Songti SC","Noto Serif SC",serif}'
    + '.ig-card h2{margin:0;font-size:23px;line-height:1.25}.ig-lead{margin:-6px 0 0;color:#52625b}'
    + '.ig-steps{display:grid;gap:10px}.ig-steps[hidden]{display:none}.ig-step{display:flex;gap:12px;align-items:flex-start}.ig-step p{margin:0;padding-top:2px}'
    + '.ig-n{flex:none;width:28px;height:28px;border-radius:50%;background:#e4f3ec;color:#1f6b49;display:grid;place-items:center;font-weight:800;font-size:15px}'
    + '.ig-dots{display:inline-block;background:#14231d;color:#fff;border-radius:8px;padding:0 9px;line-height:1.45}'
    + '.ig-pri{border:0;border-radius:14px;min-height:54px;background:#2f7d5b;color:#fff;font-weight:700;font-size:18px;width:100%}'
    + '.ig-sec{border:1.5px solid #cfdcd5;border-radius:14px;min-height:48px;background:#fff;color:#14231d;font-weight:600;font-size:16px;width:100%}'
    + '.ig-skip{border:0;background:none;color:#52625b;font-size:15px;min-height:44px;text-decoration:underline}'
    + '.ig-more{border-top:1px solid #dfe8e3;padding-top:12px}.ig-more summary{font-weight:700;cursor:pointer;min-height:28px}.ig-more[open]>*+*{margin-top:12px}'
    + '.ig-copied{background:#e4f3ec;border-radius:14px;padding:14px}.ig-copied .ig-n{background:#fff}.ig-ok{margin:0;font-weight:700;color:#1f6b49}'
    + '.ig-card input{width:100%;padding:10px;font-size:14px;box-sizing:border-box;border:1px solid #cfdcd5;border-radius:10px;background:#fff;color:#14231d}'
    + '.ig-en{color:#66756e;font-size:14px}';
  function start() {
    if (/^#\/live\b/.test(location.hash)) return; // тэмцээнд орж буй сурагчид суулгах заавар саад болохгүй
    document.head.appendChild(css);
    var bar = el('div', 'ig-bar');
    bar.appendChild(el('span', '', name + ' дотор нээгдсэн байна. Суулгахын тулд ' + BY + ' нээнэ үү.'));
    bar.appendChild(btn('', 'Нээх', guide));
    document.body.insertBefore(bar, document.body.firstChild);
    try { if (!sessionStorage.getItem('ug_guide')) { sessionStorage.setItem('ug_guide', '1'); setTimeout(guide, 600); } } catch (_) {}
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
