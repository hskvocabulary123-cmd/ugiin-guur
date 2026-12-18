// Messenger / Instagram / Facebook доторх браузерээс орвол утасны хөтөч (Safari/Chrome)-өөр нээх заавар үзүүлнэ.
// iOS дээр эдгээр апп Safari руу автоматаар шилжүүлэхийг хаадаг тул улаан мөр + «Заавар» цонх л найдвартай.
(function () {
  var UA = navigator.userAgent || '';
  var android = /Android/i.test(UA);
  var ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  var iab = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|Messenger|LightSpeed|Instagram|Line\/|KAKAOTALK|musical_ly|TikTok|BytedanceWebview/i.test(UA)
    || (ios && !navigator.standalone && !/Safari\//.test(UA))
    || (android && /; wv\)/.test(UA));
  if (!iab) return;
  window.UG_IAB = true;
  var name = /Instagram/i.test(UA) ? 'Instagram' : /Messenger|LightSpeed|FB_IAB\/MESSENGER/i.test(UA) ? 'Messenger' : /FBAN|FBAV|FB_IAB|FB4A/i.test(UA) ? 'Facebook' : 'Энэ апп';
  var BR = ios || !android ? 'Safari' : 'Chrome';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function toast(m) { var t = el('div', 'ig-toast', m); document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2000); }
  function copy(t, inp) {
    var fb = function () { inp.hidden = false; inp.value = t; inp.focus(); inp.select(); toast('Холбоосыг сонгоод хуулна уу'); };
    try { navigator.clipboard.writeText(t).then(function () { toast('Хуулагдлаа'); }, fb); } catch (_) { fb(); }
  }
  function steps(isIos) {
    var b = isIos ? 'Safari' : 'Chrome';
    return [
      ['Дэлгэцийн ', 'баруун дээд', ' буланд байгаа ', isIos ? '⋯' : '⋮', isIos ? ' (гурван цэг) дээр дарна.' : ' (босоо гурван цэг) дээр дарна.', ''],
      ['Гарч ирсэн цэснээс ', isIos ? '«Гадаад хөтчөөр нээх»' : '«Chrome-оор нээх»', '', '', '', isIos ? 'Open in external browser' : 'Open in Chrome'],
      ['Апп ', b, ' хөтөч дээр нээгдэж, бүрэн ажиллана.', '', '', '']
    ];
  }
  function guide() {
    if (document.querySelector('.ig-wrap')) return;
    var isIos = ios || !android, url = location.href;
    var wrap = el('div', 'ig-wrap'); wrap.setAttribute('role', 'dialog');
    wrap.appendChild(el('div', 'ig-arrow', '↑ Энд дарна'));
    var card = el('div', 'ig-card'); wrap.appendChild(card);
    card.appendChild(el('h2', '', 'Утасныхаа хөтчөөр нээх заавар'));
    card.appendChild(el('p', 'ig-warn', name + ' дотор апп бүрэн ажиллахгүй, утсандаа суулгах ч боломжгүй. ' + BR + ' дээр нээнэ үү.'));
    var tabs = el('div', 'ig-tabs'), list = el('div', 'ig-steps');
    var t1 = el('button', '', 'iPhone'), t2 = el('button', '', 'Android / Samsung');
    t1.type = t2.type = 'button'; tabs.appendChild(t1); tabs.appendChild(t2);
    function draw() {
      t1.className = isIos ? 'on' : ''; t2.className = isIos ? '' : 'on';
      list.textContent = '';
      steps(isIos).forEach(function (r, i) {
        var row = el('div', 'ig-step'); row.appendChild(el('span', 'ig-n', String(i + 1)));
        var p = el('p'); p.appendChild(document.createTextNode(r[0])); p.appendChild(el('b', '', r[1])); p.appendChild(document.createTextNode(r[2]));
        if (r[3]) p.appendChild(el('b', 'ig-dots', r[3])); if (r[4]) p.appendChild(document.createTextNode(r[4]));
        if (r[5]) { p.appendChild(el('span', 'ig-en', ' (' + r[5] + ')')); p.appendChild(document.createTextNode(' гэснийг дарна. Утасны хэл англи бол хаалтанд байгаа үгээр харагдана.')); }
        row.appendChild(p); list.appendChild(row);
      });
    }
    t1.onclick = function () { isIos = true; draw(); }; t2.onclick = function () { isIos = false; draw(); };
    draw(); card.appendChild(tabs); card.appendChild(list);
    if (android) {
      var go = el('button', 'ig-pri', 'Chrome-оор шууд нээж үзэх'); go.type = 'button';
      go.onclick = function () { location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end'; };
      card.appendChild(go);
    }
    var alt = el('div', 'ig-alt');
    alt.appendChild(el('b', '', 'Өөр арга: холбоосыг хуулах'));
    alt.appendChild(el('p', '', 'Доорх товчийг дараад ' + BR + '-оо нээж, дээд талын хаягийн мөрөнд удаан дарж «Буулгах» (Paste) гэнэ.'));
    var inp = el('input'); inp.readOnly = true; inp.hidden = true; alt.appendChild(inp);
    var c = el('button', 'ig-sec', 'Холбоос хуулах'); c.type = 'button'; c.onclick = function () { copy(url, inp); }; alt.appendChild(c);
    card.appendChild(alt);
    var x = el('button', 'ig-sec', 'Хаах'); x.type = 'button'; x.onclick = function () { wrap.remove(); }; card.appendChild(x);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) wrap.remove(); });
    document.body.appendChild(wrap);
  }
  window.UG_IAB_GUIDE = guide;
  var css = el('style');
  css.textContent = '.ig-bar{position:sticky;top:0;z-index:999;display:flex;align-items:center;gap:10px;padding:10px 14px;padding-top:calc(10px + env(safe-area-inset-top,0px));background:#d93025;color:#fff;font:13px/1.35 -apple-system,system-ui,sans-serif}'
    + '.ig-bar div{flex:1;display:grid;gap:2px}.ig-bar b{font-size:14px}'
    + '.ig-bar button{flex:none;border:0;border-radius:999px;padding:10px 18px;background:#fff;color:#d93025;font-weight:800;font-size:15px;animation:igp 1.6s ease-in-out infinite}'
    + '@keyframes igp{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}'
    + '.ig-wrap{position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.6);overflow:auto;padding:56px 12px 24px;font:15px/1.45 -apple-system,system-ui,sans-serif}'
    + '.ig-arrow{position:fixed;top:calc(6px + env(safe-area-inset-top,0px));right:10px;background:#ffd400;color:#000;font-weight:800;font-size:16px;padding:6px 12px;border-radius:999px;box-shadow:0 4px 14px rgba(0,0,0,.35);animation:igb 1s ease-in-out infinite}'
    + '@keyframes igb{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}'
    + '.ig-card{background:#fff;color:#111;border-radius:16px;padding:16px;display:grid;gap:12px;max-width:480px;margin:0 auto}.ig-card h2{margin:0;font-size:20px}'
    + '.ig-warn{margin:0;background:#fdecea;color:#5f1410;border-left:4px solid #d93025;padding:10px;border-radius:8px;font-weight:600}'
    + '.ig-tabs{display:flex;gap:6px}.ig-tabs button{flex:1;border:1.5px solid #2f7d5b;background:#fff;color:#2f7d5b;border-radius:999px;padding:8px;font-weight:700;font-size:14px}.ig-tabs button.on{background:#2f7d5b;color:#fff}'
    + '.ig-steps{display:grid;gap:10px}.ig-step{display:flex;gap:10px;align-items:flex-start}.ig-step p{margin:0;font-size:16px;line-height:1.5}'
    + '.ig-n{flex:none;width:30px;height:30px;border-radius:50%;background:#2f7d5b;color:#fff;display:grid;place-items:center;font-weight:800}'
    + '.ig-dots{display:inline-block;background:#ffd400;color:#000;border-radius:6px;padding:0 6px;font-size:18px;line-height:1.3}'
    + '.ig-alt{display:grid;gap:6px;border-top:1px dashed #ccc;padding-top:10px}.ig-alt p{margin:0;font-size:14px;color:#444}.ig-alt input{width:100%;padding:8px;font-size:13px;box-sizing:border-box}'
    + '.ig-pri{border:0;border-radius:12px;padding:13px;background:#2f7d5b;color:#fff;font-weight:700;font-size:15px}'
    + '.ig-sec{border:1px solid #ccc;border-radius:12px;padding:12px;background:#fff;color:#111;font-size:15px}'
    + '.ig-en{color:#777;font-size:14px}.ig-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#222;color:#fff;padding:8px 14px;border-radius:999px;z-index:10001;font:13px system-ui,sans-serif}';
  function start() {
    document.head.appendChild(css);
    var bar = el('div', 'ig-bar'), d = el('div');
    d.appendChild(el('b', '', '⚠️ ' + name + ' дотор нээгдсэн байна'));
    d.appendChild(el('span', '', 'Утасныхаа хөтөч (' + BR + ')-өөр нээхгүй бол апп утсанд татагдахгүй.'));
    bar.appendChild(d);
    var btn = el('button', '', 'Заавар'); btn.type = 'button'; btn.onclick = guide; bar.appendChild(btn);
    document.body.insertBefore(bar, document.body.firstChild);
    try { if (!sessionStorage.getItem('ug_guide')) { sessionStorage.setItem('ug_guide', '1'); setTimeout(guide, 600); } } catch (_) {}
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
