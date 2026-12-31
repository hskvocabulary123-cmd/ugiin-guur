// Үгийн гүүр — ангийн тэмцээн. Багш түвшин сонгож өрөө нээнэ, сурагчид кодоор орж зэрэг хариулна.
// Сервер: src/live.js (LiveRoom). games.js-ийн дараа ачаална.
'use strict';
const LV_KINDS = [['mix', '🎲 Холимог'], ['h2m', 'Ханз → утга'], ['m2h', 'Утга → ханз'], ['listen', '🔊 Сонсгол'], ['blank', 'Өгүүлбэр нөхөх']];
const LV_KN = { h2m: 'Энэ ханз ямар утгатай вэ?', m2h: 'Аль ханз вэ?', listen: 'Сонсоод зөв ханзыг сонго', blank: 'Хоосон зайд аль үг тохирох вэ?' };
const LV_AV = ['🐼', '🐯', '🐰', '🦊', '🐨', '🐸', '🦁', '🐧', '🐵', '🐶', '🐱', '🐻', '🐷', '🐮', '🦄', '🐲'];
const LV_ABC = ['A', 'B', 'C', 'D'];
Object.assign(T, { no_room: 'Ийм кодтой тэмцээн алга. Кодоо шалгана уу.', closed: 'Багш тэмцээнийг хаасан байна.', name_taken: 'Энэ нэрээр өөр сурагч орсон байна. Өөр нэр бичнэ үү.',
  live_name: 'Нэрээ бичнэ үү.', room_full: 'Өрөө дүүрсэн байна (100 сурагч).', kicked: 'Багш таныг өрөөнөөс гаргасан байна.', replaced: 'Та өөр цонхноос орсон тул энэ цонх салсан.' });
const L = { ws: null, d: null, host: false, tick: null, retry: 0, off: true };
const lsGet = (k) => { try { return JSON.parse(localStorage[k] || 'null'); } catch { return null; } };

// ---------- Холболт ----------
function liveStop() {
  scanStop();
  L.off = true; clearInterval(L.tick); clearInterval(L.beat); clearTimeout(L.rt);
  if (L.ws) { const w = L.ws; L.ws = null; w.onclose = w.onmessage = null; w.close(); }
  if (L.lock) { L.lock.release().catch(() => {}); L.lock = null; }
  L.d = null; document.body.classList.remove('live-on', 'live-host');
}
// hello: серверт өөрийгөө таниулах мэдээлэл; onErr: орж чадаагүй үед
function liveConnect(pin, hello, onErr) {
  liveStop(); L.off = false; L.retry = 0; L.host = hello.role === 'host';
  document.body.classList.add('live-on'); document.body.classList.toggle('live-host', L.host);
  liveAwake();
  const open = () => {
    const ws = L.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/live/ws?pin=' + pin);
    let alive = Date.now();
    clearInterval(L.beat);
    L.beat = setInterval(() => { if (Date.now() - alive > 35000) ws.close(); else if (ws.readyState === 1) ws.send('ping'); }, 15000);
    ws.onopen = () => ws.send(JSON.stringify(hello));
    ws.onmessage = (e) => {
      alive = Date.now();
      if (e.data === 'pong') return;
      const d = JSON.parse(e.data);
      if (d.t === 'err') { liveStop(); return onErr(d.e); }
      L.retry = 0;
      if (!L.host) localStorage.ug_live = pin;
      liveMsg(d);
    };
    ws.onclose = (e) => {
      if (L.off || L.ws !== ws) return;
      if (e.code === 4002) { liveStop(); return onErr('replaced'); }
      liveNet(true);
      // Нэвтрэлт дууссан бол дахин холбогдох боломжгүй: шалгаад нэвтрэх хуудас руу
      if (L.retry === 3) loadMe().then(() => { if (!hasApp()) { liveStop(); liveNet(false); render(); } }, () => {});
      L.rt = setTimeout(open, Math.min(5000, 400 * 2 ** L.retry++));
    };
  };
  open();
}
const liveSend = (d) => { if (L.ws && L.ws.readyState === 1) L.ws.send(JSON.stringify(d)); };
function liveNet(bad) { let b = $('#lnet'); if (bad && !b) { b = document.createElement('div'); b.id = 'lnet'; b.className = 'lnet'; b.textContent = 'Холболт тасарлаа. Дахин холбогдож байна…'; document.body.appendChild(b); } if (!bad && b) b.remove(); }
// Тоглоомын үеэр дэлгэц унтрахгүй
async function liveAwake() { try { if (navigator.wakeLock && !L.off && document.visibilityState === 'visible') L.lock = await navigator.wakeLock.request('screen'); } catch { /* дэмжихгүй */ } }
document.addEventListener('visibilitychange', () => { if (!L.off) liveAwake(); });

// ---------- Маршрут: #/live (кодоор орох), #/live/123456, #/live/host ----------
async function viewLive(parts) {
  liveStop(); liveNet(false);
  if (!hasApp()) { app().innerHTML = `<h1>🏆 Ангийн тэмцээн</h1>${lockBanner()}`; return; }
  if (parts[1] === 'host') {
    const h = localStorage.ug_live_host;
    if (h) { app().innerHTML = '<div class="empty">Холбогдож байна…</div>'; return liveHostJoin(h); }
    return liveSetup();
  }
  const pin = /^\d{6}$/.test(parts[1] || '') ? parts[1] : '';
  const s = localStorage.ug_live;
  if (s && (!pin || s === pin)) { app().innerHTML = '<div class="empty">Холбогдож байна…</div>'; return liveConnect(s, { t: 'hello', role: 'player', name: localStorage.ug_live_name, av: localStorage.ug_live_av }, (e) => { delete localStorage.ug_live; liveJoin(pin, e === 'no_room' ? '' : e); }); }
  liveJoin(pin);
}

// ---------- Сурагч орох ----------
function liveJoin(pin, error) {
  document.body.classList.remove('live-on');
  const l = S.learner || {};
  let av = localStorage.ug_live_av || (LV_AV.includes(l.avatar) ? l.avatar : LV_AV[Math.floor(Math.random() * LV_AV.length)]);
  app().innerHTML = `<a class="back" href="#/games">← Буцах</a>
  <div class="card ljoin"><h1>🏆 Ангийн тэмцээн</h1><p class="sub">Багшийн дэлгэц дээрх ${canScan() ? 'QR-ыг уншуулах эсвэл кодыг бичээд' : 'кодыг бичээд'} ороорой.</p>
  ${canScan() ? '<button type="button" class="btn ghost" id="bQ">📷 QR уншуулах</button>' : ''}
  <form id="fJ"><label for="lpin">Тэмцээний код</label><input id="lpin" class="lpin" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="000000" value="${esc(pin)}">
    <label for="lnm">Таны нэр</label><input id="lnm" maxlength="20" autocomplete="off" value="${esc(localStorage.ug_live_name || l.nickname || '')}">
    <label>Дүрс</label><div class="lavs">${LV_AV.map((a) => `<button type="button" class="${a === av ? 'on' : ''}" data-lav="${a}" aria-label="Дүрс ${a}">${a}</button>`).join('')}</div>
    <button class="btn" id="bJ">Орох</button><div id="mJ" class="msg e" role="alert">${esc(error ? T[error] || T.server : '')}</div></form></div>`;
  document.querySelectorAll('[data-lav]').forEach((b) => (b.onclick = () => { av = b.dataset.lav; document.querySelectorAll('[data-lav]').forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#lpin').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, ''); };
  if (pin) $('#lnm').focus(); else if (!canScan()) $('#lpin').focus();
  if ($('#bQ')) $('#bQ').onclick = () => scanOpen((p) => { $('#lpin').value = p; $('#mJ').textContent = ''; if ($('#lnm').value.trim()) $('#bJ').focus(); else $('#lnm').focus(); toast('Код уншигдлаа. «Орох» дарна уу.'); });
  $('#fJ').onsubmit = (e) => {
    e.preventDefault();
    const p = $('#lpin').value, name = $('#lnm').value.trim();
    if (p.length !== 6) { $('#mJ').textContent = 'Код 6 оронтой тоо байна.'; return; }
    if (!name) { $('#mJ').textContent = T.live_name; return; }
    localStorage.ug_live_name = name; localStorage.ug_live_av = av;
    $('#bJ').disabled = true; $('#bJ').textContent = 'Холбогдож байна…';
    liveConnect(p, { t: 'hello', role: 'player', name, av }, (x) => { delete localStorage.ug_live; liveJoin(p, x); });
  };
}

// ---------- QR уншуулах ----------
// iPhone-ы камер QR-ыг үргэлж Safari-д нээдэг (суулгасан апп руу шилжүүлэх боломжгүй) тул апп дотроо уншуулна.
let scan = null;
const canScan = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
const scanPin = (s) => (/#\/live\/(\d{6})$/.exec(s) || /^(\d{6})$/.exec(s) || [])[1] || '';
function scanStop() {
  if (!scan) return;
  clearTimeout(scan.timer); if (scan.stream) scan.stream.getTracks().forEach((t) => t.stop());
  scan.el.remove(); scan = null;
}
async function scanOpen(done) {
  scanStop();
  const el = document.createElement('div'); el.className = 'lscan'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'QR уншуулах');
  el.innerHTML = '<video playsinline muted autoplay></video><i></i><p role="status">Камер нээгдэж байна…</p><button type="button" class="btn">Болих</button>';
  document.body.appendChild(el);
  const me = scan = { el, stream: null, timer: null }, say = (t) => { el.querySelector('p').textContent = t; };
  el.querySelector('button').onclick = scanStop;
  const v = el.querySelector('video');
  try {
    const lib = window.jsQR ? null : new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/jsqr.min.js?v=1'; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.appendChild(s); });
    if (lib) lib.catch(() => {}); // алдааг доор await дээр барина
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
    if (scan !== me) { st.getTracks().forEach((t) => t.stop()); return; } // хооронд нь хаасан
    me.stream = st; v.srcObject = st; await v.play(); await lib;
  } catch (e) {
    if (scan === me) say(e.name === 'NotAllowedError' ? 'Камерын зөвшөөрөл өгөөгүй байна. «Болих» дараад 6 оронтой кодоо бичээд ороорой.' : 'Камер нээгдсэнгүй. «Болих» дараад 6 оронтой кодоо бичээд ороорой.');
    return;
  }
  if (scan !== me) return;
  say('Багшийн дэлгэц дээрх QR-ыг хүрээнд оруулна уу');
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  let near = false;
  const step = () => {
    if (scan !== me) return;
    const w = v.videoWidth, h = v.videoHeight;
    if (w && h) {
      // Ээлжлэн: бүтэн зураг, дараа нь голын хэсэг (хол суусан сурагчид QR жижиг харагдана)
      const z = near ? 0.5 : 1, k = Math.min(1, 720 / (Math.max(w, h) * z)); near = !near;
      c.width = Math.round(w * z * k); c.height = Math.round(h * z * k);
      x.drawImage(v, w * (1 - z) / 2, h * (1 - z) / 2, w * z, h * z, 0, 0, c.width, c.height);
      const r = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' });
      if (r && r.data) { const p = scanPin(r.data.trim()); if (p) { scanStop(); return done(p); } say('Энэ QR тэмцээнийх биш байна'); }
    }
    me.timer = setTimeout(step, 120);
  };
  step();
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && scan && scan.stream) scanStop(); });

// ---------- Багш: тохиргоо ----------
const liveCfg = () => ({ kind: 'mix', n: 10, limit: 20, py: true, auto: true, ...lsGet('ug_live_cfg') });
function liveSetup(again) {
  document.body.classList.remove('live-on', 'live-host');
  const c = liveCfg();
  const chips = (key, list, cur) => `<div class="chips wrap">${list.map(([v, n]) => `<button type="button" class="chip ${String(v) === String(cur) ? 'on' : ''}" data-lc="${key}" data-v="${v}">${n}</button>`).join('')}</div>`;
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>🏆 Ангийн тэмцээн</h1><p class="sub">Сурагчид утсаараа орж зэрэг хариулна. Асуулт бүрийн дараа байр нь солигдоно.</p>
  <div class="card"><b>Түвшин</b>${chips('lv', LEVELS.filter((l) => lvOpen(l.id)).map((l) => [l.id, l.name]), fcLv())}
    <b class="lh">Асуултын төрөл</b>${chips('kind', LV_KINDS, c.kind)}
    <b class="lh">Асуултын тоо</b>${chips('n', [5, 10, 15, 20, 30].map((x) => [x, x]), c.n)}
    <b class="lh">Нэг асуултын хугацаа</b>${chips('limit', [10, 15, 20, 30].map((x) => [x, x + ' сек']), c.limit)}
    <b class="lh">Пиньинь</b>${chips('py', [[true, 'Харуулна'], [false, 'Нууна']], c.py)}
    <b class="lh">Дараагийн асуулт руу</b>${chips('auto', [[true, 'Өөрөө шилжинэ'], [false, 'Би товч дарна']], c.auto)}
    <button class="btn" id="bH">${again ? 'Дахин тоглох' : 'Тэмцээн нээх'}</button><div id="mH" class="msg e" role="alert"></div></div>`;
  document.querySelectorAll('[data-lc]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.lc, v = b.dataset.v;
    document.querySelectorAll(`[data-lc="${k}"]`).forEach((x) => x.classList.toggle('on', x === b));
    if (k === 'lv') { localStorage.ug_fc_lv = v; return; }
    c[k] = k === 'kind' ? v : JSON.parse(v); localStorage.ug_live_cfg = JSON.stringify(c);
  }));
  $('#bH').onclick = async () => {
    const lv = fcLv(); $('#bH').disabled = true; $('#mH').textContent = '';
    try {
      await loadLevel(lv);
      const game = liveGame(lv, c);
      if (!game.qs.length) throw new Error('live_few');
      if (again) { document.body.classList.add('live-on', 'live-host'); return liveSend({ t: 'again', game }); }
      const h = await api('/api/live/create', { level: lv, ...game });
      localStorage.ug_live_host = h.pin; liveHostJoin(h.pin);
    } catch (e) { if (!$('#bH')) return; $('#bH').disabled = false; $('#mH').textContent = e.message === 'live_few' ? 'Энэ түвшинд ийм төрлийн асуулт гаргах үг хүрэлцэхгүй байна. Өөр төрөл сонгоно уу.' : tmsg(e); }
  };
}
function liveHostJoin(pin) {
  liveConnect(pin, { t: 'hello', role: 'host' }, (e) => { if (e !== 'replaced') delete localStorage.ug_live_host; liveSetup(); if (e === 'closed') toast('Тэмцээн хаагдлаа'); });
}

// ---------- Асуулт бэлтгэх ----------
// Утга нь давхцах (爸爸 / 父亲 гэх мэт), дуудлага эсвэл ханз нь ижил үгийг буруу хариултад оруулахгүй
const mnKeys = (w) => w.s.flatMap((s) => String(s.mn || '').toLowerCase().replace(/\([^)]*\)/g, '').split(/[,;/]/)).map((x) => x.trim()).filter(Boolean);
function liveWrong(w, pool) {
  const keys = new Set(mnKeys(w)), len = [...w.h].length;
  const out = [], used = (x) => [w, ...out].some((o) => o.h === x.h || o.p === x.p) || mnKeys(x).some((k) => keys.has(k));
  for (const same of [true, false]) for (const x of pickN(pool, pool.length)) {
    if (out.length === 3) return out;
    if (same && [...x.h].length !== len) continue;
    if (!used(x)) { out.push(x); mnKeys(x).forEach((k) => keys.add(k)); }
  }
  return out.length === 3 ? out : null;
}
function liveQ(k, w, pool, py) {
  const ds = liveWrong(w, pool); if (!ds) return null;
  const s = exampleWith(w), s1 = s || w.s.find((x) => x.z) || {};
  if (k === 'blank' && !s) return null;
  const opts = shuffle([w, ...ds]), p = {};
  if (k === 'h2m') { p.h = w.h; if (py) p.p = w.p; }
  else if (k === 'm2h') p.m = meanings(w, 2);
  else if (k === 'blank') { p.h = s.z.replace(w.h, '＿＿'); p.m = s.zm; const m = py && pyMask(s.z, s.zp, w.h); if (m) { p.a = m.pre; p.b = m.post; } }
  return { k, p, ok: opts.indexOf(w), o: opts.map((o) => (k === 'h2m' ? { t: meanings(o, 1) } : { t: o.h, p: py ? o.p : '' })),
    w: { id: w.id, h: w.h, p: w.p, m: meanings(w, 2), z: s1.z, zp: s1.zp, zm: s1.zm } };
}
function liveGame(lv, c) {
  const pool = poolOf(lv).filter((w) => meanings(w, 1)), qs = [];
  const seq = c.kind === 'mix' ? ['h2m', 'm2h', 'listen', 'blank'] : [c.kind];
  for (const w of pickN(pool, pool.length)) {
    if (qs.length >= c.n) break;
    const k = seq[qs.length % seq.length];
    const q = liveQ(k, w, pool, c.py) || (c.kind === 'mix' ? liveQ('h2m', w, pool, c.py) : null);
    if (q) qs.push(q);
  }
  return { title: lvName(lv), limit: c.limit, auto: c.auto, qs };
}

// ---------- Дэлгэц ----------
function liveMsg(d) {
  liveNet(false);
  if (d.t === 'players') { if (L.d && L.d.t === 'lobby') { L.d.players = d.players; livePlayers(); } return; }
  if (d.t === 'got') { if (L.d) Object.assign(L.d, d, { t: L.d.t }); const e = $('#lgot'); if (e) e.textContent = `${d.got}/${d.of}`; return; }
  if (d.t === 'auto') { if (L.d && $('#lau')) { clearInterval(L.tick); Object.assign(L.d, { auto: d.auto, next: d.next }); $('.lact').outerHTML = hostBtn(L.btn); liveBind(); } return; }
  if (d.t === 'cut') { if (L.d && L.d.t === 'q' && L.d.i === d.i) L.end = performance.now() + d.left; return; }
  clearInterval(L.tick); L.d = d;
  app().scrollTop = 0;
  ({ lobby: liveLobby, q: liveQuestion, rev: liveReveal, board: liveBoard, fin: liveFinal }[d.t] || (() => {}))(d);
}
const liveNext = () => liveSend({ t: 'next', p: L.d.t, i: L.d.i });
function liveTop(d, right = '') {
  return `<div class="ltop"><button type="button" class="lx" data-lx>${L.host ? 'Дуусгах' : 'Гарах'}</button><span class="lt">${esc(d.title)}${d.i >= 0 && d.t !== 'fin' ? ` · ${d.i + 1}/${d.n}` : ''}</span><span class="lr">${right}</span></div>`;
}
const meBar = (d) => (d.you ? `<div class="lme"><span>${esc(d.you.av)}</span><b>${esc(d.you.name)}</b><span>${d.you.s.toLocaleString('en')} оноо</span></div>` : '');
const hostBtn = (t, dis) => (L.btn = t, L.host ? `<div class="lact">${L.d.next != null || L.d.auto ? '<button class="btn ghost" id="lau">⏸ Зогсоох</button>' : L.d.auto === false ? '<button class="btn ghost" id="lau">▶ Автоматаар</button>' : ''}<button class="btn" id="lnx" ${dis ? 'disabled' : ''}>${t}<span id="lcd"></span></button></div>` : '');
function liveBind() {
  const n = $('#lnx'); if (n) n.onclick = liveNext;
  const au = $('#lau'); if (au) au.onclick = () => liveSend({ t: 'auto', on: !L.d.auto });
  if (L.d.next != null) { // автомат шилжилт хүртэл үлдсэн секунд
    const at = performance.now() + L.d.next, f = () => { const e = $('#lcd'); if (e) e.textContent = ' · ' + Math.ceil(Math.max(0, at - performance.now()) / 1000); };
    f(); clearInterval(L.tick); L.tick = setInterval(f, 200);
  }
  const x = $('[data-lx]'); if (!x) return;
  x.onclick = () => {
    if (x.dataset.armed !== '1') { const t = x.textContent; x.dataset.armed = '1'; x.textContent = L.host ? 'Дуусгах уу?' : 'Гарах уу?'; x.classList.add('arm'); setTimeout(() => { if (x.isConnected) { x.dataset.armed = ''; x.textContent = t; x.classList.remove('arm'); } }, 3000); return; }
    if (L.host) return liveSend({ t: 'end' });
    liveSend({ t: 'leave' }); liveExit();
  };
}
function liveExit() { delete localStorage.ug_live; liveStop(); location.hash = '#/games'; }

// Хүлээлгийн өрөө
function liveLobby(d) {
  if (!L.host) {
    app().innerHTML = `${liveTop(d)}<div class="card hero"><div class="lbig">${esc(d.you.av)}</div><h1>${esc(d.you.name)}</h1><p class="sub">Та орлоо. Багш эхлүүлэхийг хүлээгээрэй.</p></div>`;
    return liveBind();
  }
  const url = location.origin + '/#/live/' + d.pin;
  app().innerHTML = `${liveTop(d)}<div class="card llobby"><div class="lqr" id="lqr"></div><div><p class="small">Апп дотроо 🎮 Тоглоом → «Кодоор орох» → «📷 QR уншуулах» дарж уншуулна. Эсвэл энэ кодыг бичнэ. Утасны үндсэн камераар уншуулбал апп биш, вэбсайт нээгдэж магадгүй.</p>
    <div class="lcode">${d.pin.slice(0, 3)} ${d.pin.slice(3)}</div><button type="button" class="btn ghost sm" id="lcp">🔗 Холбоос хуулах</button></div></div>
    <h2>Орсон сурагчид: <span id="lcnt"></span></h2><div class="lpl" id="lpl"></div>${hostBtn('Эхлүүлэх')}`;
  liveBind(); livePlayers();
  $('#lcp').onclick = () => { try { navigator.clipboard.writeText(url).then(() => toast('Холбоос хуулагдлаа'), () => toast(url)); } catch { toast(url); } };
  liveQr(url);
}
function liveQr(url) {
  const draw = () => { const e = $('#lqr'); if (!e) return; const q = qrcode(0, 'M'); q.addData(url); q.make(); e.innerHTML = q.createSvgTag({ scalable: true, margin: 2 }); };
  if (window.qrcode) return draw();
  const s = document.createElement('script'); s.src = '/qrcode.min.js?v=1'; s.onload = draw; document.head.appendChild(s);
}
function livePlayers() {
  const p = L.d.players || [], e = $('#lpl'); if (!e) return;
  $('#lcnt').textContent = p.length; $('#lnx').disabled = !p.length;
  e.innerHTML = p.length ? p.map((x) => `<button type="button" class="${x.on ? '' : 'off'}" data-kick="${esc(x.id)}">${esc(x.av)} ${esc(x.name)}</button>`).join('') + '<p class="small">Сурагчийг өрөөнөөс гаргах бол нэр дээр нь хоёр дарна.</p>' : '<p class="small">Одоохондоо хэн ч ороогүй байна.</p>';
  e.querySelectorAll('[data-kick]').forEach((b) => (b.onclick = () => { if (b.dataset.armed) return liveSend({ t: 'kick', id: b.dataset.kick }); b.dataset.armed = '1'; b.classList.add('arm'); b.textContent = '✕ Гаргах уу?'; setTimeout(() => { if (b.isConnected) livePlayers(); }, 3000); }));
}

// Асуулт
function livePrompt(d) {
  const p = d.p;
  if (d.k === 'h2m') return `<div class="lq-h zh${zLen(p.h)}">${esc(p.h)}</div>${p.p ? `<div class="lq-p">${esc(p.p)}</div>` : ''}`;
  if (d.k === 'm2h') return `<div class="lq-m">${esc(p.m)}</div>`;
  if (d.k === 'listen') return L.host && d.say ? '<button type="button" class="ibtn big" id="lsay" aria-label="Дахин сонсох">🔊</button>' : '<div class="lbig">🔊</div>';
  return `<div class="lq-s zh">${esc(p.h)}</div>${p.a || p.b ? `<div class="lq-p sm">${esc(p.a)}＿＿${esc(p.b)}</div>` : ''}<div class="lq-t">${esc(p.m)}</div>`;
}
function liveOpts(d, cls = () => '', extra = () => '') {
  return `<div class="lopts ${d.k === 'h2m' ? 'txt' : ''}">${d.o.map((o, i) => `<button type="button" class="lo o${i} ${cls(i)}" data-la="${i}" ${L.host || d.t !== 'q' ? 'disabled' : ''}><i>${LV_ABC[i]}</i><span>${o.p ? `<small>${esc(o.p)}</small>` : ''}<b class="${d.k === 'h2m' ? '' : 'zh'}">${esc(o.t)}</b></span>${extra(i)}</button>`).join('')}</div>`;
}
function liveQuestion(d) {
  const t0 = performance.now() + d.wait; L.end = t0 + d.left;
  const draw = () => {
    app().innerHTML = `${liveTop(d, L.host ? `Хариулсан: <b id="lgot">${d.got}/${d.of}</b>` : '')}<div class="ltime"><i id="lbar"></i></div><div class="lsec" id="lsec" role="timer"></div>
      <div class="lq"><div class="small">${LV_KN[d.k]}</div>${livePrompt(d)}</div>${liveOpts(d)}<div id="lnote" class="lnote"></div>${meBar(d)}${hostBtn('Хариуг харах')}`;
    liveBind();
    document.querySelectorAll('[data-la]').forEach((b) => (b.onclick = () => { const k = +b.dataset.la; if (k !== d.picked && performance.now() < L.end) { d.picked = k; liveSend({ t: 'a', i: d.i, k }); livePicked(); } }));
    if (d.picked != null) livePicked();
    if (d.say) { const say = () => play(d.id, 0, d.say, d.sp); $('#lsay').onclick = say; say(); }
  };
  let on = false;
  const tick = () => {
    const now = performance.now();
    if (now < t0) { const s = Math.ceil((t0 - now) / 1000); if ($('#lrdy')) $('#lrdy').textContent = s; return; }
    if (!on) { on = true; draw(); }
    const left = Math.max(0, L.end - now), b = $('#lbar'); if (!b) return;
    b.style.width = (left / (d.limit * 1000)) * 100 + '%';
    $('#lsec').textContent = Math.ceil(left / 1000); $('#lsec').classList.toggle('hot', left < 5000);
    if (!left && !L.host) { $('#lnote').textContent = 'Хугацаа дууслаа'; document.querySelectorAll('[data-la]').forEach((x) => (x.disabled = true)); }
  };
  app().innerHTML = `${liveTop(d)}<div class="lready"><p>${d.i + 1}-р асуулт</p><b id="lrdy"></b><p>${LV_KN[d.k]}</p></div>${meBar(d)}`;
  liveBind(); tick(); L.tick = setInterval(tick, 100);
}
function livePicked() {
  document.querySelectorAll('[data-la]').forEach((b) => { const on = +b.dataset.la === L.d.picked; b.classList.toggle('dim', !on); b.classList.toggle('pick', on); });
  const n = $('#lnote'); if (n) n.textContent = 'Хариулт илгээгдлээ. Хугацаа дуустал өөр хариулт дарж сольж болно.';
}

// Хариу
const moveHtml = (n) => (n > 0 ? `<span class="mv up">▲${n}</span>` : n < 0 ? `<span class="mv dn">▼${-n}</span>` : '<span class="mv">–</span>');
function wordCard(w) {
  return `<div class="card lword"><div><span class="zh">${esc(w.h)}</span> <span class="p">${esc(w.p)}</span></div><b>${esc(w.m)}</b>${w.z ? `<div class="ex"><div class="z zh">${esc(w.z)}</div><div class="zp">${esc(w.zp)}</div><div class="zm">${esc(w.zm)}</div></div>` : ''}</div>`;
}
function liveReveal(d) {
  const y = d.you, ok = y && y.k === d.ok;
  app().innerHTML = `${liveTop(d)}${y ? `<div class="lres ${ok ? 'ok' : 'bad'}"><h1>${ok ? '✔ Зөв!' : y.k == null ? 'Хариулж амжсангүй' : '✘ Буруу'}</h1>${ok ? `<b>+${y.pts.toLocaleString('en')} оноо</b>${y.streak > 1 ? `<span>🔥 ${y.streak} дараалан зөв</span>` : ''}` : ''}
      <p>${y.r}-р байр (${y.of} сурагчаас) ${y.up ? moveHtml(y.up) : ''}</p></div>` : `<div class="lq rv">${livePrompt(d)}</div>`}
    ${liveOpts(d, (i) => (i === d.ok ? 'yes' : y && i === y.k ? 'no' : 'dim'), (i) => (d.cnt ? `<em>${d.cnt[i]}</em>` : i === d.ok ? '<em>✔</em>' : y && i === y.k ? '<em>✘</em>' : ''))}
    ${wordCard(d.w)}${meBar(d)}${hostBtn(d.last ? 'Дүнг харах 🏆' : 'Байр харах')}`;
  liveBind();
  if (L.host) play(d.w.id, 0, d.w.h);
}

// Байр: өмнөх дарааллаас шинэ дараалал руу хөдөлж харагдана
function liveBoard(d) {
  const N = 10, H = L.host ? Math.max(48, Math.min(64, Math.floor((innerHeight - 230) / N))) : 52; // багшийн дэлгэцэд 10 мөр бүтнээрээ багтана
  const clamp = (i) => (i == null ? N : Math.min(i, N));
  const shown = d.rows.filter((r) => r.idx < N || r.pidx < N), mine = d.rows.find((r) => r.id === d.me && r.idx >= N);
  const len = Math.min(N, Math.max(...shown.map((r) => r.idx + 1), 1));
  const inner = (r) => `<span class="rk">${r.r <= 3 && r.s ? ['🥇', '🥈', '🥉'][r.r - 1] : r.r}</span><span class="av">${esc(r.av)}</span><b>${esc(r.name)}</b>${d.i ? moveHtml(r.up) : ''}<span class="pt" data-s="${r.s}">${r.ps.toLocaleString('en')}</span>`;
  app().innerHTML = `${liveTop(d)}<h1 class="lbt">Байр</h1><div class="lbd" style="height:${len * H}px">${shown.map((r) => `<div class="lrow ${r.id === d.me ? 'me' : ''}" data-to="${r.idx}" style="height:${H - 8}px;transform:translateY(${clamp(r.pidx) * H}px)">${inner(r)}</div>`).join('')}</div>
    ${mine ? `<div class="lrow me solo">${inner(mine)}</div>` : ''}${hostBtn('Дараагийн асуулт')}`;
  liveBind();
  setTimeout(() => document.querySelectorAll('.lrow').forEach((e) => {
    if (e.dataset.to != null) { e.style.transform = `translateY(${clamp(+e.dataset.to) * H}px)`; e.style.opacity = +e.dataset.to < N ? 1 : 0; }
    const pt = e.querySelector('.pt'), a = +pt.textContent.replace(/\D/g, ''), b = +pt.dataset.s, t0 = performance.now();
    const step = () => { const f = Math.min(1, (performance.now() - t0) / 700); pt.textContent = Math.round(a + (b - a) * f).toLocaleString('en'); if (f < 1 && pt.isConnected) requestAnimationFrame(step); };
    step();
  }), 700);
}

// Төгсгөл
function liveFinal(d) {
  const top = d.rows.slice(0, 3), y = d.you;
  app().innerHTML = `<div class="ltop"><span></span><span class="lt">${esc(d.title)}</span><span></span></div>
    <div class="card hero done"><h1>🏆 Ялагчид</h1><div class="podium">${[1, 0, 2].map((i) => top[i] && { ...top[i], pos: i + 1 }).filter(Boolean).map((r) => `<div class="pd r${r.pos}${r.id === d.me ? ' me' : ''}"><div class="pd-av"><span class="av-emo" style="font-size:${r.pos === 1 ? 52 : 40}px">${esc(r.av)}</span><i>${['🥇', '🥈', '🥉'][r.pos - 1]}</i></div><b>${esc(r.name)}</b><small>${r.s.toLocaleString('en')}</small></div>`).join('')}</div>
    ${y ? `<p><b>Та ${y.r}-р байр</b> (${y.of} сурагчаас) · ${y.right}/${d.n} зөв</p>` : ''}</div>
    ${d.rows.length > 3 ? `<div class="card"><ol class="lb">${d.rows.slice(3).map((r) => `<li class="${r.id === d.me ? 'me' : ''}"><span class="rk">${r.r}</span>${esc(r.av)}<b>${esc(r.name)}</b><span class="small">${r.right}/${d.n}</span><span class="pt">${r.s.toLocaleString('en')}</span></li>`).join('')}</ol></div>` : ''}
    ${d.hard && d.hard.length ? `<h2>Хамгийн их алдсан үгс</h2><div class="card"><ul class="list">${d.hard.map((x) => `<li><span class="zh lhz">${esc(x.w.h)}</span><div class="grow"><b>${esc(x.w.p)}</b><div class="small">${esc(x.w.m)}</div></div><span class="small">${x.ok}/${x.of} зөв</span></li>`).join('')}</ul></div>` : ''}
    ${d.miss && d.miss.length ? `<h2>Таны алдсан үгс</h2><div class="card"><ul class="list">${d.miss.map((w) => `<li><span class="zh lhz">${esc(w.h)}</span><div class="grow"><b>${esc(w.p)}</b><div class="small">${esc(w.m)}</div></div></li>`).join('')}</ul></div>` : ''}
    ${L.host ? '<button class="btn" id="lag">🔁 Энэ ангитайгаа дахин тоглох</button>' : '<p class="small lcenter">Багш дахин эхлүүлбэл энд шууд үргэлжилнэ.</p>'}<button class="btn ghost" id="lout">Гарах</button>`;
  if (L.host) $('#lag').onclick = () => liveSetup(true);
  $('#lout').onclick = () => { if (L.host) { delete localStorage.ug_live_host; liveStop(); location.hash = '#/games'; } else liveExit(); };
}
