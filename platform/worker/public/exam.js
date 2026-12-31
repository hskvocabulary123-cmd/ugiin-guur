// Үгийн гүүр — HSK 3.0 загвар шалгалт (сонсох, унших). Бүтэц: chinesetest.cn-ийн албан ёсны хуваарь (бичих хэсэг ороогүй).
// Асуулт: /exam/<түвшин>-<дугаар>.json, дуу: .bin (audioPack-тай ижил бүтэц). Эрхийг Worker шалгана.
'use strict';
const EXAMS = [
  { id: '1-1', lv: '1', L: 20, R: 20, min: [12, 20], off: [40, 35] },
  { id: '2-1', lv: '2', L: 25, R: 25, min: [17, 25], off: [60, 55] },
  { id: '3-1', lv: '3', L: 30, R: 30, min: [23, 30], off: [70, 78] },
  { id: '4-1', lv: '4', L: 32, R: 32, min: [20, 30], off: [70, 80] },
];
const EX_WAIT = 15; // сонссоны дараа нэг асуултад хариулах хугацаа (с)
const EX_LET = 'ABCDEF';
const EX = { on: false, tok: null, papers: new Map(), clips: null };
// Нүүр, тоглоомын хуудсан дахь «Шалгалтын бэлтгэл» мөрүүд
const PREP = [{ href: '#/exam', ico: '📝', name: 'HSK загвар шалгалт', desc: 'Сонсох, унших хэсэг, цагтай. HSK 1–4' }, { href: '#/confus', ico: '🔍', name: 'Андуурдаг үгс', desc: '了解, 理解 хоёр юугаараа өөр вэ? Тайлбар, дасгал' }, { href: '#/story', ico: '📖', name: 'Богино түүх', desc: 'Түвшнийхээ үгээр бичсэн түүх унших, сонсох' }, { href: '#/speak', ico: '🎤', name: 'Дуудлага', desc: 'Үгээ бичээд, өнгө аялгаа жишээтэй харьцуулах' }];
const prepRows = () => (hasApp() && S.learner ? `<h2>Шалгалтын бэлтгэл</h2>${PREP.map((x) => `<a class="card favrow" href="${x.href}"><span class="fr-h">${x.ico}</span><span class="fr-t"><b>${x.name}</b><small>${x.desc}</small></span><span class="arr">›</span></a>`).join('')}${planRow()}` : '');

const exKey = () => 'ug_exam_' + S.learner.id;
const exLoad = () => { try { return JSON.parse(localStorage[exKey()] || '{}'); } catch { return {}; } };
const exStore = (o) => { try { localStorage[exKey()] = JSON.stringify(o); } catch { /* дүүрсэн бол алгасна */ } };
function exSave() { const o = exLoad(); o.run = { id: EX.id, mode: EX.mode, sec: EX.sec, i: EX.i, ans: EX.ans, left: EX.left, dur: EX.dur }; exStore(o); }

function examStop() {
  if (EX.on) { exSave(); document.removeEventListener('visibilitychange', exHidden); }
  EX.on = false; EX.tok = null; clearInterval(EX.timer); clearInterval(EX.cd); EX.timer = EX.cd = null;
  document.querySelectorAll('.exsheet').forEach((x) => x.remove());
  if (EX.playing) { EX.playing = false; player.pause(); }
}
async function exPaper(id) {
  if (EX.papers.has(id)) return EX.papers.get(id);
  const d = await api(`/exam/${id}.json?v=1`);
  let n = 0; const sec = { L: [], R: [] };
  for (const p of d.parts) for (const g of p.g) { g.part = p; for (const q of g.q) q.n = ++n; sec[p.s].push(g); }
  d.sec = sec; d.id = id; EX.papers.set(id, d); return d;
}
async function exClips(id) {
  if (EX.clips && EX.clips.id === id) return EX.clips.m;
  const r = await fetch(`/exam/${id}.bin?v=1`, { credentials: 'same-origin' }).catch(() => { throw new Error('offline'); });
  if (!r.ok) throw new Error('server');
  const buf = await r.arrayBuffer(), dv = new DataView(buf), n = dv.getUint16(0, true), m = new Map(); let off = 2 + 6 * n;
  for (let i = 0; i < n; i++) { const o = dv.getUint16(2 + 6 * i, true), len = dv.getUint32(4 + 6 * i, true); m.set(o, URL.createObjectURL(new Blob([buf.slice(off, off + len)], { type: 'audio/mpeg' }))); off += len; }
  if (EX.clips) EX.clips.m.forEach((u) => URL.revokeObjectURL(u));
  EX.clips = { id, m }; return m;
}

// ---------- Шалгалтын жагсаалт ----------
async function viewExam(parts) {
  if (!hasApp() || !S.learner) { app().innerHTML = `<h1>📝 HSK загвар шалгалт</h1>${lockBanner()}`; return; }
  examStop(); stopTimer();
  if (parts[1] && parts[2] === 'dun') return exReview(parts[1]);
  const st = exLoad(), run = st.run && EXAMS.find((x) => x.id === st.run.id);
  app().innerHTML = `<h1>📝 HSK загвар шалгалт</h1><p class="sub">Жинхэнэ шалгалт шиг бичлэг сонсож, хугацаатай уншина. Төгсгөлд нь сул тал, давтах үгсийг тань харуулна.</p>
  ${run ? `<div class="card exrun"><b>Дутуу шалгалт: HSK ${run.lv}</b><p class="small">${st.run.sec === 'L' ? 'Сонсох' : 'Унших'} хэсэг дээр зогссон.</p><div class="row"><button class="btn" id="exCont">Үргэлжлүүлэх</button><button class="btn ghost" id="exDrop">Устгах</button></div></div>` : ''}
  ${EXAMS.map((x) => { const open = lvOpen(x.lv), last = (st.last || {})[x.id];
    return `<div class="card exc"><div class="exc-t"><span class="badge b${x.lv}">HSK ${x.lv}</span><div><b>${x.L + x.R} асуулт</b><small>Сонсох ${x.L} · Унших ${x.R}, ${x.min[1]} минут</small></div>${last ? `<span class="exp">${last.p}%<small>сүүлд</small></span>` : ''}</div>
      ${open ? `<button class="btn" data-exgo="${x.id}" data-m="LR">Бүтэн шалгалт эхлэх</button>
      <div class="row"><button class="btn ghost" data-exgo="${x.id}" data-m="L">🎧 Зөвхөн сонсох</button><button class="btn ghost" data-exgo="${x.id}" data-m="R">📖 Зөвхөн унших</button></div>
      ${last ? `<a class="more" href="#/exam/${x.id}/dun">Сүүлийн дүнгээ харах</a>` : ''}` : '<a class="btn ghost" href="#/library" style="text-align:center;text-decoration:none">🔒 HSK 1–4 номоор нээгдэнэ</a>'}</div>`; }).join('')}
  <div class="card small"><b>Жинхэнэ шалгалтаас юугаараа өөр вэ?</b>
    <ul class="exul"><li>Асуултуудыг «Үгийн гүүр» зохиосон. Албан ёсны HSK шалгалт биш, оноо нь жинхэнэ шалгалтын оноог таамаглахгүй.</li>
    <li>Асуултын тоо, хэсгүүд, унших хугацаа нь HSK 3.0-ийн албан ёсны бүтцийг дагасан.</li>
    <li>Бичих хэсэг ороогүй: HSK 2, 3-т 10, HSK 4-т 6 асуулт байдаг. HSK 3-аас дээш ярих шалгалтыг тусад нь өгдөг.</li>
    <li>Зургийн оронд дүрс (emoji) ашигласан. Хариултын хуудас бөглөх 3–5 минут байхгүй.</li></ul>
    Эх сурвалж: <a href="https://www.chinesetest.cn/HSK" target="_blank" rel="noopener">chinesetest.cn</a></div>
  <div id="exHist"></div>`;
  document.querySelectorAll('[data-exgo]').forEach((b) => (b.onclick = () => exStart(b.dataset.exgo, b.dataset.m)));
  if (run) { $('#exCont').onclick = () => exStart(st.run.id, st.run.mode, st.run); $('#exDrop').onclick = () => { const o = exLoad(); delete o.run; exStore(o); viewExam(parts); }; }
  try {
    const h = (await api('/api/exam/history?learner_id=' + S.learner.id)).items, el = $('#exHist');
    if (el && h.length) el.innerHTML = `<h2>Миний дүн</h2><div class="card"><ul class="list">${h.map((x) => { const [lv, r] = x.level.split('-'), m = r.slice(1);
      return `<li><div class="grow"><b>HSK ${esc(lv)}</b><div class="small">${esc(ubStamp(x.at))} · ${m === 'L' ? 'зөвхөн сонсох' : m === 'R' ? 'зөвхөн унших' : 'бүтэн'}</div></div><b>${x.score}/${x.max_score}</b></li>`; }).join('')}</ul></div>`;
  } catch { /* дүнгийн түүх заавал биш */ }
}

// ---------- Шалгалт ----------
async function exStart(id, mode, run) {
  const tok = (EX.tok = {});
  // iPhone: товч дарсан мөчид тоглуулагчийг нээж өгнө
  if (mode !== 'R') { player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='; player.play().catch(() => {}); }
  app().innerHTML = '<div class="empty">Шалгалт бэлдэж байна…</div>';
  try { const d = await exPaper(id); if (mode !== 'R' && !(run && run.sec === 'R')) await exClips(id); if (EX.tok !== tok) return; EX.d = d; }
  catch (e) { if (EX.tok !== tok) return; app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button> <button class="more" id="exBk">Буцах</button></div>`; $('#retry').onclick = () => exStart(id, mode, run); $('#exBk').onclick = () => viewExam(['exam']); return; }
  Object.assign(EX, { on: true, id, mode, sec: run ? run.sec : mode[0], i: run ? run.i : 0, ans: run ? run.ans : {}, left: run ? run.left : EX.d.min[1] * 60, dur: run ? run.dur || 0 : 0, partSeen: null });
  $('#nav').classList.add('hide');
  document.addEventListener('visibilitychange', exHidden);
  exSave(); EX.sec === 'L' ? exListen() : exReadIntro();
}
const exGroups = () => EX.d.sec[EX.sec];
const exTotal = (s) => EX.d.sec[s].reduce((a, g) => a + g.q.length, 0);
const exTxt = (a, cls = '') => `<div class="zh ${cls}">${esc(a[0]).replace(/（）/g, '<u class="exgap">　　</u>').replace(/（(\d)）/g, '<u class="exgap">$1</u>')}</div>${a[1] ? `<div class="expy">${esc(a[1])}</div>` : ''}`;
const exPic = (q) => !/[㐀-鿿]/.test(q.o[0][0]);
function exOpts(g, q) {
  const cur = EX.ans[q.n], pic = exPic(q);
  // Нэг сангаас сонгодог асуултад өмнө сонгосон хариултыг тэмдэглэнэ
  const used = (o) => { if (q.o.length < 6) return ''; const gs = exGroups(); const hit = gs.find((x) => x !== g && x.part === g.part && x.q[0].o.length === 6 && x.q[0].o.every((y, k) => y[0] === q.o[k][0]) && x.q[0].o[EX.ans[x.q[0].n]] && x.q[0].o[EX.ans[x.q[0].n]][0] === o[0]); return hit ? `<em>№${hit.q[0].n}</em>` : ''; };
  return `<div class="exo ${pic ? 'pic' : ''}">${q.o.map((o, k) => `<button type="button" class="exb ${cur === k ? 'on' : ''}" data-ea="${q.n}:${k}"><i>${EX_LET[k]}</i><span>${pic ? `<b class="exe">${o[0]}</b>` : exTxt(o)}</span>${used(o)}</button>`).join('')}</div>`;
}
function exBind() {
  document.querySelectorAll('[data-ea]').forEach((b) => (b.onclick = () => {
    const [n, k] = b.dataset.ea.split(':').map(Number); EX.ans[n] = k;
    document.querySelectorAll(`[data-ea^="${n}:"]`).forEach((x) => x.classList.toggle('on', x === b)); exSave();
  }));
  const q = $('#exQuit'); if (q) q.onclick = exQuit;
}
const exHead = (g, right) => { const gs = exGroups(), n0 = gs[0].q[0].n, tot = exTotal(EX.sec);
  return `<div class="row exhd"><button type="button" class="back" id="exQuit" aria-label="Гарах">✕</button><div class="bar"><i style="width:${Math.round(((g.q[0].n - n0) / tot) * 100)}%"></i></div>${right}</div>
  <div class="small exsub">${EX.sec === 'L' ? '🎧 Сонсох' : '📖 Унших'} · ${g.part.p}-р хэсэг · №${g.q[0].n}${g.q.length > 1 ? '–' + g.q.at(-1).n : ''}</div>`; };
function exSheet(html) {
  const w = document.createElement('div'); w.className = 'sheet exsheet'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  w.innerHTML = `<div class="sheet-card">${html}</div>`; w.onclick = (e) => { if (e.target === w || e.target.closest('[data-close]')) w.remove(); };
  document.body.appendChild(w); return w;
}
function exQuit() {
  const w = exSheet('<h2>Шалгалтаас гарах уу?</h2><p class="small">Хариултууд хадгалагдана. Дараа нь эндээс үргэлжлүүлж болно.</p><button class="btn" data-close>Үргэлжлүүлэх</button><button class="btn ghost" id="exOut">Гарах</button>');
  w.querySelector('#exOut').onclick = () => { w.remove(); render(); };
}

// ---------- Сонсох ----------
const exSleep = (ms, tok) => new Promise((ok, no) => setTimeout(() => (EX.tok === tok ? ok() : no(new Error('stop'))), ms));
const exPlay = (u, tok) => new Promise((ok, no) => {
  const done = (f, e) => { player.removeEventListener('ended', a); player.removeEventListener('error', b); EX.playing = false; EX.tok === tok ? f(e) : no(new Error('stop')); };
  const a = () => done(ok), b = () => done(no, new Error('audio'));
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  player.addEventListener('ended', a); player.addEventListener('error', b); EX.playing = true;
  player.pause(); player.src = u; player.currentTime = 0; player.play().catch(() => done(no, new Error('blocked')));
});
function exListen() {
  if (EX.sec !== 'L') return;
  const g = exGroups()[EX.i]; if (!g) return exNextSec();
  clearInterval(EX.cd);
  if (EX.partSeen !== g.part) {
    EX.partSeen = g.part; EX.tok = {};
    const rep = EX.d.rep;
    app().innerHTML = `${exHead(g, '')}<div class="card hero expi"><div style="font-size:48px">🎧</div><h1>Сонсох, ${g.part.p}-р хэсэг</h1><p>${esc(g.part.how)}</p><p class="small">${rep > 1 ? 'Бичлэг бүр хоёр удаа тоглоно.' : 'Бичлэг нэг л удаа тоглоно.'} Дараа нь хариулах ${EX_WAIT} секунд өгнө. Буцаж сонсох боломжгүй.</p><button class="btn" id="exGo">Эхлэх</button></div>`;
    exBind(); $('#exGo').onclick = exListen; return;
  }
  app().innerHTML = `${exHead(g, '')}<div class="card exq"><div class="exau" id="exAu" aria-live="polite"><span class="exwv"><i></i><i></i><i></i><i></i></span><b>Сонсож байна</b></div>
    ${g.q.map((q) => `${g.q.length > 1 ? `<div class="exn">Асуулт ${q.n}</div>` : ''}${exOpts(g, q)}`).join('')}</div><button class="btn" id="exNx">Дараах</button>`;
  exBind(); $('#exNx').onclick = () => { EX.tok = {}; player.pause(); EX.playing = false; EX.i++; exSave(); exListen(); };
  exRun(g);
}
async function exRun(g) {
  const tok = (EX.tok = {}), lab = (t, on) => { const el = $('#exAu'); if (el) { el.classList.toggle('on', on); el.querySelector('b').textContent = t; } }, t0 = Date.now();
  try {
    for (let k = 1; k <= EX.d.rep; k++) {
      lab(EX.d.rep > 1 ? `${k}-р удаа` : 'Сонсож байна', true);
      await exSleep(k === 1 ? 700 : 1500, tok); await exPlay(EX.clips.m.get(g.a), tok);
    }
    let s = EX_WAIT * g.q.length; lab(`Хариулна уу: ${s} с`, false);
    clearInterval(EX.cd);
    EX.cd = setInterval(() => { if (EX.tok !== tok) return clearInterval(EX.cd); s--; lab(`Хариулна уу: ${s} с`, false); if (s <= 0) { clearInterval(EX.cd); EX.dur += Math.round((Date.now() - t0) / 1000); EX.i++; exSave(); exListen(); } }, 1000);
  } catch (e) { if (e.message !== 'stop' && EX.on) exPaused(e.message === 'audio' ? 'Бичлэг тоглосонгүй.' : 'Дуу эхлүүлэхийн тулд дарна уу.'); }
}
// Утас түгжигдсэн, өөр апп руу орсон бол зогсоож, буцаж ирэхэд тухайн бичлэгийг эхнээс нь тоглуулна
function exPaused(t) {
  EX.tok = {}; clearInterval(EX.cd); player.pause(); EX.playing = false; const el = $('#exAu'); if (!el) return;
  el.classList.remove('on'); el.innerHTML = `<b>${esc(t)}</b><button class="btn sm" id="exRe">▶ Тоглуулах</button>`; $('#exRe').onclick = exListen;
}
function exHidden() { if (document.hidden && EX.on) { exSave(); if (EX.sec === 'L' && $('#exAu')) exPaused('Түр зогссон.'); } }
function exNextSec() {
  if (EX.mode === 'LR' && EX.sec === 'L') { EX.sec = 'R'; EX.i = 0; exSave(); return exReadIntro(); }
  exFinish();
}

// ---------- Унших ----------
const exClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function exReadIntro() {
  EX.tok = {}; const g = exGroups()[EX.i] || exGroups()[0];
  app().innerHTML = `${exHead(g, '')}<div class="card hero expi"><div style="font-size:48px">📖</div><h1>Унших хэсэг</h1><p>${exTotal('R')} асуулт, ${exClock(EX.left)} минут.</p><p class="small">Асуултаа алгасаад дараа нь буцаж болно. Хугацаа дуусмагц өөрөө хаагдана.</p><button class="btn" id="exGo">${EX.left < EX.d.min[1] * 60 ? 'Үргэлжлүүлэх' : 'Эхлэх'}</button></div>`;
  exBind(); $('#exGo').onclick = () => { exTick(); exRead(); };
}
function exTick() {
  clearInterval(EX.timer); let last = Date.now();
  EX.timer = setInterval(() => {
    if (!EX.on || EX.sec !== 'R') return clearInterval(EX.timer);
    const d = Math.floor((Date.now() - last) / 1000); if (d < 1) return; last += d * 1000;
    EX.left = Math.max(0, EX.left - d); EX.dur += d;
    const c = $('#exClk'); if (c) { c.textContent = exClock(EX.left); c.classList.toggle('low', EX.left <= 60); }
    if (EX.left % 5 === 0) exSave();
    if (!EX.left) { clearInterval(EX.timer); toast('Хугацаа дууслаа'); exFinish(); }
  }, 500);
}
function exRead() {
  const gs = exGroups(), g = gs[EX.i];
  const head = EX.i === 0 || gs[EX.i - 1].part !== g.part ? `<p class="exhow">${esc(g.part.how)}</p>` : '';
  app().innerHTML = `${exHead(g, `<span class="exclk ${EX.left <= 60 ? 'low' : ''}" id="exClk">${exClock(EX.left)}</span>`)}
  <div class="card exq">${head}<div class="expas ${g.t[0][1].length > 45 ? 'long' : ''}">${g.t.map((t) => exTxt([(t[0] ? t[0] + '：' : '') + t[1], t[2]])).join('')}</div>
    ${g.q.map((q) => `${q.z ? `<div class="exqz"><b>${q.n}.</b> <div>${exTxt(q.z)}</div></div>` : g.fill ? `<div class="exn">Зай ${g.q.indexOf(q) + 1}</div>` : ''}${exOpts(g, q)}`).join('')}</div>
  <div class="row"><button class="btn ghost" id="exPv" ${EX.i ? '' : 'disabled'}>Өмнөх</button><button class="btn ghost" id="exLs">Бүгд</button><button class="btn" id="exNx">${EX.i === gs.length - 1 ? 'Дуусгах' : 'Дараах'}</button></div>`;
  app().scrollTop = 0; exBind();
  $('#exPv').onclick = () => { EX.i--; exSave(); exRead(); };
  $('#exNx').onclick = () => { if (EX.i === gs.length - 1) return exList(); EX.i++; exSave(); exRead(); };
  $('#exLs').onclick = exList;
}
function exList() {
  const gs = exGroups(), miss = gs.flatMap((g) => g.q).filter((q) => EX.ans[q.n] == null).length;
  const w = exSheet(`<h2>${miss ? `${miss} асуулт хариулаагүй` : 'Бүгдэд хариулсан'}</h2><div class="exgrid">${gs.map((g, i) => g.q.map((q) => `<button type="button" class="${EX.ans[q.n] != null ? 'dn' : ''} ${i === EX.i ? 'cur' : ''}" data-ej="${i}">${q.n}</button>`).join('')).join('')}</div>
    <button class="btn" id="exEnd">Шалгалт дуусгах</button><button class="btn ghost" data-close>Буцах</button>`);
  w.querySelectorAll('[data-ej]').forEach((b) => (b.onclick = () => { EX.i = +b.dataset.ej; w.remove(); exSave(); exRead(); }));
  w.querySelector('#exEnd').onclick = () => { w.remove(); exFinish(); };
}

// ---------- Дүн ----------
function exScore(d, mode, ans) {
  const parts = d.parts.filter((p) => mode.includes(p.s)).map((p) => { let ok = 0, n = 0; for (const g of p.g) for (const q of g.q) { n++; if (ans[q.n] === q.k) ok++; } return { p, ok, n }; });
  const sum = (s) => parts.filter((x) => !s || x.p.s === s).reduce((a, x) => [a[0] + x.ok, a[1] + x.n], [0, 0]);
  const wrong = d.parts.filter((p) => mode.includes(p.s)).flatMap((p) => p.g).filter((g) => g.q.some((q) => ans[q.n] !== q.k));
  // Алдсан асуулт бүрийн түлхүүр үг; ихээр давтагдсан нь эхэнд
  const cnt = new Map(); for (const g of wrong) for (const id of g.kw) cnt.set(id, (cnt.get(id) || 0) + 1);
  return { parts, sum, wrong, words: [...cnt].sort((a, b) => b[1] - a[1]).map((x) => x[0]) };
}
async function exFinish() {
  const { d, id, mode, ans, dur } = EX;
  examStop(); $('#nav').classList.remove('hide');
  const r = exScore(d, mode, ans), [ok, n] = r.sum(), o = exLoad();
  delete o.run; o.last = { ...(o.last || {}), [id]: { mode, ans, p: Math.round((ok / n) * 100) } }; exStore(o);
  app().innerHTML = '<div class="empty">Дүнг бодож байна…</div>';
  const tok = (EX.tok = {}); let res = null, added = 0, bad = '';
  try { res = await api('/api/quiz/result', { learner_id: S.learner.id, quiz_type: 'exam', level: id + (mode === 'LR' ? '' : mode), score: ok, max_score: n, duration_s: dur }); S.qs = null; } catch (e) { bad = tmsg(e); }
  if (r.words.length) { try { added = (await api('/api/cards/missed', { learner_id: S.learner.id, ids: r.words.slice(0, 50) })).added; } catch { /* дараа давтаж болно */ } }
  if (EX.tok === tok) exResult(d, mode, ans, { res, added, bad });
}
async function exReview(id) {
  const l = (exLoad().last || {})[id]; if (!l) { location.hash = '#/exam'; return; }
  const tok = (EX.tok = {}); app().innerHTML = '<div class="empty">Ачаалж байна…</div>';
  try { const d = await exPaper(id); if (EX.tok === tok) exResult(d, l.mode, l.ans, {}); } catch (e) { app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><a class="more" href="#/exam">Буцах</a></div>`; }
}
async function exResult(d, mode, ans, x) {
  const r = exScore(d, mode, ans), [ok, n] = r.sum(), pc = Math.round((ok / n) * 100), tok = EX.tok;
  const nm = (p) => `${p.s === 'L' ? '🎧 Сонсох' : '📖 Унших'}, ${p.p}-р хэсэг`, weak = r.parts.filter((y) => y.ok / y.n < 0.6);
  try { for (let l = 1; l <= +d.lv; l++) if (lvOpen(String(l))) await loadLevel(String(l)); } catch { /* үгийн жагсаалт хоосон гарна */ }
  if (EX.tok !== tok || route().parts[0] !== 'exam') return;
  const ws = r.words.map((id) => S.words.get(id)).filter(Boolean);
  app().innerHTML = `<div class="card hero done">${mascot(S.learner.avatar, 110, pc >= 60 ? 'happy' : 'sad')}<h1>HSK ${d.lv}: ${ok}/${n} зөв</h1>
    <div class="exsc">${['L', 'R'].filter((s) => mode.includes(s)).map((s) => { const [a, b] = r.sum(s); return `<div><b>${Math.round((a / b) * 100)}%</b><span>${s === 'L' ? 'Сонсох' : 'Унших'} ${a}/${b}</span></div>`; }).join('')}</div>
    <p class="small">Зөв хариултын хувь. Албан ёсны HSK оноо биш.</p>
    ${x.res ? `<p><b>+${x.res.points} оноо</b></p>` : x.bad ? `<p class="msg e">Дүн серверт хадгалагдсангүй: ${esc(x.bad)}</p>` : ''}</div>
  <h2>Хэсэг бүрийн дүн</h2><div class="card">${r.parts.map((y) => `<div class="expt"><div><span>${nm(y.p)}</span><b class="${y.ok / y.n < 0.6 ? 'lo' : ''}">${y.ok}/${y.n}</b></div><div class="bar"><i style="width:${Math.round((y.ok / y.n) * 100)}%"></i></div></div>`).join('')}
    <p style="margin:12px 0 0">${weak.length ? `<b>Анхаарах зүйл:</b> ${weak.map((y) => `${nm(y.p)} (${esc(y.p.how.replace(/\.$/, '').toLowerCase())})`).join('; ')}.` : pc === 100 ? 'Нэг ч алдаагүй. Гайхалтай!' : 'Бүх хэсэгт 60%-иас дээш зөв хариулжээ. Доорх алдаагаа нэг хараарай.'}</p></div>
  ${ws.length ? `<h2>Давтах үгс (${ws.length})</h2>${x.added ? '<p class="small">🔁 Эдгээр үгийг <a href="#/cards">флэш карт</a>-ын давталтад нэмлээ.</p>' : ''}${ws.map((w) => wordRow(w)).join('')}` : ''}
  ${r.wrong.length ? `<h2>Алдсан асуултууд</h2>${r.wrong.map((g) => exWrong(d, g, ans)).join('')}` : ''}
  <button class="btn" id="exAg">🔁 Дахин өгөх</button><a class="btn ghost" href="#/exam" id="exHm" style="text-align:center;text-decoration:none">Бүх шалгалт</a>`;
  app().scrollTop = 0;
  $('#exAg').onclick = () => exStart(d.id, mode); $('#exHm').onclick = (e) => { if (location.hash === '#/exam') { e.preventDefault(); viewExam(['exam']); } };
  document.querySelectorAll('[data-exa]').forEach((b) => (b.onclick = async () => { try { const m = await exClips(d.id); if ('speechSynthesis' in window) speechSynthesis.cancel(); EX.playing = true; player.src = m.get(+b.dataset.exa); await player.play(); } catch (e) { toast(tmsg(e)); } }));
}
function exWrong(d, g, ans) {
  const o = (q, k) => (k == null ? '<span class="small">хариулаагүй</span>' : exPic(q) ? `<span class="exe">${q.o[k][0]}</span>` : `<span class="zh">${esc(q.o[k][0])}</span>`);
  return `<details class="card exw"><summary><b>№${g.q.filter((q) => ans[q.n] !== q.k).map((q) => q.n).join(', ')}</b><span class="zh">${esc(g.t[0][1].slice(0, 18))}${g.t[0][1].length > 18 ? '…' : ''}</span></summary>
    ${g.a ? `<button class="btn sm ghost" data-exa="${g.a}">🔊 Дахин сонсох</button>` : ''}
    <div class="expas">${g.t.map((t) => exTxt([(t[0] ? t[0] + '：' : '') + t[1], t[2]])).join('')}</div><p class="small">${esc(g.mn)}</p>
    ${g.q.map((q) => `<div class="exan">${q.z ? `<div class="zh">${esc(q.z[0])}</div>` : g.q.length > 1 ? `<div class="small">Зай ${g.q.indexOf(q) + 1}</div>` : ''}<div>${ans[q.n] === q.k ? '✔' : `Таных: ${o(q, ans[q.n])}`}</div><div class="exok">Зөв: ${o(q, q.k)}</div></div>`).join('')}</details>`;
}
