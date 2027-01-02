// Үгийн гүүр — HSK 3.0 жишиг шалгалт (сонсох, унших, бичих). Бүтэц: chinesetest.cn-ийн албан ёсны хуваарь.
// Асуулт: /exam/<түвшин>-<дугаар>.json, дуу: .bin (audioPack-тай ижил бүтэц). Эрхийг Worker шалгана.
'use strict';
const EXAMS = [
  { id: '1-1', lv: '1', n: [20, 20, 0], min: [12, 20, 0] },
  { id: '2-1', lv: '2', n: [25, 25, 10], min: [17, 25, 10] },
  { id: '3-1', lv: '3', n: [30, 30, 10], min: [23, 30, 20] },
  { id: '4-1', lv: '4', n: [32, 32, 6], min: [20, 30, 25] },
  { id: '5-1', lv: '5', n: [35, 35, 2], min: [25, 35, 40] },
  { id: '6-1', lv: '6', n: [40, 40, 2], min: [30, 40, 45] },
];
const EX_SEC = { L: ['🎧', 'Сонсох'], R: ['📖', 'Унших'], W: ['✍️', 'Бичих'] };
const exMin = (s) => EX.d.min['LRW'.indexOf(s)] * 60;
// Бичих хэсэг: ch = дутуу ханз (өөрөө шалгана), sen = өгүүлбэр, es = эх (загвар хариулттай өөрөө харьцуулна, оноонд орохгүй)
const exFree = (q) => q.ty === 'sen' || q.ty === 'es';
const exRight = (q, a) => (q.ty === 'ch' ? String(a || '').trim() === q.a : a === q.k);
const exDone = (q) => { const a = EX.ans[q.n]; return typeof a === 'string' ? a.trim() !== '' : a != null; };
const exHan = (t) => (String(t || '').match(/[㐀-鿿0-9，。！？、；：“”‘’《》…—]/g) || []).length;
const EX_WAIT = 15; // сонссоны дараа нэг асуултад хариулах хугацаа (с)
const EX_LET = 'ABCDEF';
const EX = { on: false, tok: null, papers: new Map(), clips: null };
// Нүүр, тоглоомын хуудсан дахь «Шалгалтын бэлтгэл» мөрүүд
const PREP = [{ href: '#/exam', ico: '📝', name: 'HSK жишиг шалгалт', desc: 'Сонсох, унших, бичих хэсэг, цагтай. HSK 1–6' }, { href: '#/confus', ico: '🔍', name: 'Андуурдаг үгс', desc: '了解, 理解 хоёр юугаараа өөр вэ? Тайлбар, дасгал' }, { href: '#/story', ico: '📖', name: 'Богино түүх', desc: 'Түвшнийхээ үгээр бичсэн түүх унших, сонсох' }, { href: '#/speak', ico: '🎤', name: 'Дуудлага', desc: 'Үгээ бичээд, өнгө аялгаа жишээтэй харьцуулах' }];
const prepRows = () => (hasApp() && S.learner ? `<h2>Шалгалтын бэлтгэл</h2>${PREP.map((x) => `<a class="card favrow" href="${x.href}"><span class="fr-h">${x.ico}</span><span class="fr-t"><b>${x.name}</b><small>${x.desc}</small></span><span class="arr">›</span></a>`).join('')}${planRow()}` : '');

const exKey = () => 'ug_exam_' + S.learner.id;
const exLoad = () => { try { return JSON.parse(localStorage[exKey()] || '{}'); } catch { return {}; } };
const exStore = (o) => { try { localStorage[exKey()] = JSON.stringify(o); } catch { /* дүүрсэн бол алгасна */ } };
function exSave() { const o = exLoad(); o.run = { id: EX.id, mode: EX.mode, sec: EX.sec, i: EX.i, ans: EX.ans, ink: EX.ink, left: EX.left, dur: EX.dur }; exStore(o); }

// Сонсох хэсэгт зарцуулсан хугацааг нэмнэ
function exLap() { if (EX.t0) { EX.dur += Math.round((Date.now() - EX.t0) / 1000); EX.t0 = 0; } }
function examStop() {
  if (EX.on) { exLap(); exSave(); document.removeEventListener('visibilitychange', exHidden); }
  EX.on = false; EX.tok = null; clearInterval(EX.timer); clearInterval(EX.cd); EX.timer = EX.cd = null;
  document.querySelectorAll('.exsheet').forEach((x) => x.remove());
  if (EX.playing) { EX.playing = false; player.pause(); }
}
async function exPaper(id) {
  if (EX.papers.has(id)) return EX.papers.get(id);
  const d = await api(`/exam/${id}.json?v=2`);
  let n = 0; const sec = { L: [], R: [], W: [] };
  for (const p of d.parts) for (const g of p.g) { g.part = p; for (const q of g.q) q.n = ++n; sec[p.s].push(g); }
  d.sec = sec; d.id = id; EX.papers.set(id, d); return d;
}
async function exClips(id, pct) {
  if (EX.clips && EX.clips.id === id) return EX.clips.m;
  const buf = await netBuf(`/exam/${id}.bin?v=2`, pct), dv = new DataView(buf), n = dv.getUint16(0, true), m = new Map(); let off = 2 + 6 * n;
  for (let i = 0; i < n; i++) { const o = dv.getUint16(2 + 6 * i, true), len = dv.getUint32(4 + 6 * i, true); m.set(o, URL.createObjectURL(new Blob([buf.slice(off, off + len)], { type: 'audio/mpeg' }))); off += len; }
  if (EX.clips) EX.clips.m.forEach((u) => URL.revokeObjectURL(u));
  EX.clips = { id, m }; return m;
}

// ---------- Шалгалтын жагсаалт ----------
async function viewExam(parts) {
  if (!hasApp() || !S.learner) { app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>📝 HSK жишиг шалгалт</h1>${lockBanner()}`; return; }
  examStop(); stopTimer();
  if (parts[1] && parts[2] === 'dun') return exReview(parts[1]);
  const st = exLoad(), run = st.run && EXAMS.find((x) => x.id === st.run.id);
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>📝 HSK жишиг шалгалт</h1><p class="sub">Жинхэнэ шалгалт шиг бичлэг сонсож, хугацаатай уншиж, бичнэ. Төгсгөлд нь сул тал, давтах үгсийг тань харуулна.</p>
  ${run ? `<div class="card exrun"><b>Дутуу шалгалт: HSK ${run.lv}</b><p class="small">${EX_SEC[st.run.sec][1]} хэсэг дээр зогссон.</p><div class="row"><button class="btn" id="exCont">Үргэлжлүүлэх</button><button class="btn ghost" id="exDrop">Устгах</button></div></div>` : ''}
  ${EXAMS.map((x) => { const open = lvOpen(x.lv), last = (st.last || {})[x.id];
    return `<div class="card exc"><div class="exc-t"><span class="badge b${x.lv}">HSK ${x.lv}</span><div><b>${x.n[0] + x.n[1] + x.n[2]} асуулт, ${x.min[0] + x.min[1] + x.min[2]} минут орчим</b><small>Сонсох ${x.n[0]} · Унших ${x.n[1]}${x.n[2] ? ` · Бичих ${x.n[2]}` : ''}</small></div>${last && last.p != null ? `<span class="exp">${last.p}%<small>сүүлд</small></span>` : ''}</div>
      ${open ? `<button class="btn" data-exgo="${x.id}" data-m="${x.n[2] ? 'LRW' : 'LR'}">Бүтэн шалгалт эхлэх</button>
      <div class="row"><button class="btn ghost" data-exgo="${x.id}" data-m="L">🎧 Сонсох</button><button class="btn ghost" data-exgo="${x.id}" data-m="R">📖 Унших</button>${x.n[2] ? `<button class="btn ghost" data-exgo="${x.id}" data-m="W">✍️ Бичих</button>` : ''}</div>
      ${last ? `<a class="more" href="#/exam/${x.id}/dun">Сүүлийн дүнгээ харах</a>` : ''}` : `<a class="btn ghost" href="#/library" style="text-align:center;text-decoration:none">🔒 HSK ${+x.lv < 5 ? '1–4' : '5–6'} номоор нээгдэнэ</a>`}</div>`; }).join('')}
  <div class="card small"><b>Жинхэнэ шалгалтаас юугаараа өөр вэ?</b>
    <ul class="exul"><li>Асуултуудыг «Үгийн гүүр» зохиосон. Албан ёсны HSK шалгалт биш, оноо нь жинхэнэ шалгалтын оноог таамаглахгүй.</li>
    <li>Асуултын тоо, төрөл, хэсгүүд, хугацаа нь HSK 3.0-ийн албан ёсны жишиг цаасны (样卷) бүтцийг дагасан.</li>
    <li>Бичих хэсэгт ханзаа хуруугаараа зурна. Дутуу ханзыг апп шалгана. Өгүүлбэр, эхээ загвар хариулттай өөрөө харьцуулна, тэр нь оноонд орохгүй.</li><li>Ярих шалгалт ороогүй. HSK 3-аас дээш түүнийг тусад нь өгдөг.</li>
    <li>Зургийн оронд дүрс (emoji) ашигласан. Хариултын хуудас бөглөх 3–5 минут байхгүй.</li></ul>
    Эх сурвалж: <a href="https://www.chinesetest.cn/HSK" target="_blank" rel="noopener">chinesetest.cn</a></div>
  <div id="exHist"></div>`;
  document.querySelectorAll('[data-exgo]').forEach((b) => (b.onclick = () => exAsk(b.dataset.exgo, b.dataset.m)));
  if (run) { $('#exCont').onclick = () => exStart(st.run.id, st.run.mode, st.run); $('#exDrop').onclick = () => { const o = exLoad(); delete o.run; exStore(o); viewExam(parts); }; }
  try {
    const h = (await api('/api/exam/history?learner_id=' + S.learner.id)).items, el = $('#exHist');
    if (el && h.length) el.innerHTML = `<h2>Миний дүн</h2><div class="card"><ul class="list">${h.map((x) => { const [lv, r] = x.level.split('-'), m = r.slice(1);
      return `<li><div class="grow"><b>HSK ${esc(lv)}</b><div class="small">${esc(ubStamp(x.at))} · ${m === 'L' ? 'зөвхөн сонсох' : m === 'R' ? 'зөвхөн унших' : m === 'W' ? 'зөвхөн бичих' : 'бүтэн'}</div></div><b>${x.score}/${x.max_score}</b></li>`; }).join('')}</ul></div>`;
  } catch { /* дүнгийн түүх заавал биш */ }
}

// ---------- Шалгалт ----------
// Дутуу шалгалт байвал шинээр эхлэхээс өмнө асууна: анхааруулгагүй устгахгүй
function exAsk(id, mode) {
  const r = exLoad().run, x = r && EXAMS.find((y) => y.id === r.id); if (!x) return exStart(id, mode);
  const w = exSheet(`<h2>Дутуу шалгалт байна</h2><p class="small">HSK ${x.lv} шалгалтаа дуусгаагүй байна. Шинээр эхэлбэл түүний хариултууд устана.</p><button class="btn" id="exOld">HSK ${x.lv} шалгалтаа үргэлжлүүлэх</button><button class="btn ghost" id="exNew">Шинээр эхлэх</button><button class="btn ghost" data-close>Болих</button>`);
  w.querySelector('#exOld').onclick = () => { w.remove(); exStart(r.id, r.mode, r); };
  w.querySelector('#exNew').onclick = () => { w.remove(); exStart(id, mode); };
}
async function exStart(id, mode, run) {
  const tok = (EX.tok = {});
  // iPhone: товч дарсан мөчид тоглуулагчийг нээж өгнө
  if (mode[0] === 'L') { player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='; player.play().catch(() => {}); }
  app().innerHTML = '<div class="empty">Шалгалт бэлдэж байна…<p class="small" id="exLd"></p></div>';
  try { const d = await exPaper(id); if (mode[0] === 'L' && !(run && run.sec !== 'L')) await exClips(id, (n) => { const el = $('#exLd'); if (el && EX.tok === tok) el.textContent = `Дуу татаж байна: ${n}%`; }); if (EX.tok !== tok) return; EX.d = d; }
  catch (e) { if (EX.tok !== tok) return; app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button> <button class="more" id="exBk">Буцах</button></div>`; $('#retry').onclick = () => exStart(id, mode, run); $('#exBk').onclick = () => viewExam(['exam']); return; }
  Object.assign(EX, { on: true, noInk: false, id, mode, sec: run ? run.sec : mode[0], i: run ? run.i : 0, ans: run ? run.ans : {}, ink: run ? run.ink || {} : {}, left: run ? run.left : EX.d.min['LRW'.indexOf(mode[0])] * 60, dur: run ? run.dur || 0 : 0, t0: 0, partSeen: null });
  $('#nav').classList.add('hide');
  document.addEventListener('visibilitychange', exHidden);
  exSave(); EX.sec === 'L' ? exListen() : exReadIntro();
}
const exGroups = () => EX.d.sec[EX.sec];
const exTotal = (s) => EX.d.sec[s].reduce((a, g) => a + g.q.length, 0);
const exTxt = (a, cls = '') => `<div class="zh ${cls}">${esc(a[0]).replace(/　/g, '<br>　　').replace(/（）/g, '<u class="exgap">　　</u>').replace(/（(\d)）/g, '<u class="exgap">$1</u>')}</div>${a[1] ? `<div class="expy">${esc(a[1])}</div>` : ''}`;
const exPic = (q) => !/[㐀-鿿A-E]/.test(q.o[0][0]);
// Бичих арга: анхдагч нь хуруугаараа зурах, хүсвэл гараар (пиньинь) бичнэ
const EX_KEY = `<p class="small exkey"><b>Дээрх хайрцаг дээр дарна уу.</b> Утасны гар гарч ирнэ. Гарын доод талын глобус товчоор хятад гар руу шилжээд, пиньинь бичиж ханзаа сонгоно.</p>
  <details class="exmn"><summary>Утсанд хятад гар байхгүй бол</summary><b>iPhone</b><ol><li>Тохиргоо <small>(Settings)</small> нээгээд Ерөнхий <small>(General)</small>, дараа нь Гар <small>(Keyboard)</small> хэсэгт орно.</li><li>Гарууд <small>(Keyboards)</small>, Шинэ гар нэмэх <small>(Add New Keyboard)</small> дээр дарна.</li><li>Хялбаршуулсан хятад <small>(Chinese, Simplified)</small>, Пиньинь <small>(Pinyin)</small> сонгоно.</li></ol><b>Android (Gboard)</b><ol><li>Гарын тохиргооноос Хэл <small>(Languages)</small>, Гар нэмэх <small>(Add keyboard)</small> дээр дарна.</li><li>Хялбаршуулсан хятад <small>(Chinese, Simplified)</small>, Пиньинь <small>(Pinyin)</small> сонгоно.</li></ol></details>`;
const exPen = () => localStorage.ug_ink !== 'key' && !EX.noInk;
const exPenBtn = () => `<button type="button" class="more expen" data-ep>${exPen() ? 'Хятад гараар (пиньинь) бичих' : '✍️ Хуруугаараа зурах'}</button>`;
function exInk() {
  const sw = $('[data-ep]'); if (sw) sw.onclick = () => { if (exPen()) localStorage.ug_ink = 'key'; else { delete localStorage.ug_ink; EX.noInk = false; } const y = app().scrollTop; exRead(); app().scrollTop = y; };
  const el = $('.exdw'); if (!el) return;
  const box = el.querySelector('.inkp'), free = el.classList.contains('free'), n = el.dataset.ed || el.dataset.ef, q = exGroups()[EX.i].q.find((x) => x.n === +n);
  const sz = free ? Math.max(150, Math.min(240, el.clientWidth - 116)) : Math.min(padSize(), el.clientWidth);
  if (!UG_INK.ready()) { // өгөгдлөө татаж дуустал хүлээнэ; болохгүй бол гараар бичих хэлбэрт шилжинэ
    box.style.width = box.style.height = sz + 'px'; box.innerHTML = '<div class="small inkw">Зурах талбар бэлдэж байна…</div>'; const g = exGroups()[EX.i], on = () => EX.on && EX.sec === 'W' && exGroups()[EX.i] === g && el.isConnected;
    UG_INK.load().then(() => { if (on()) exInk(); }, () => { if (on()) { EX.noInk = true; toast('Зурах талбар ачаалсангүй. Гараар бичиж болно.'); exRead(); } }); return; }
  let pad;
  if (!free) {
    pad = inkPad(box, sz, (EX.ink[n] ||= []), (ss) => { if (ss.length) EX.ans[n] = UG_INK.read(ss, q.a); else { delete EX.ans[n]; } exSave(); });
  } else {
    const ta = $(`[data-ew="${n}"]`), cs = el.querySelector('.inkc'), put = (t) => { const a = ta.selectionStart ?? ta.value.length, b = ta.selectionEnd ?? a; ta.setRangeText(t, t ? a : a === b ? Math.max(0, a - 1) : a, b, 'end'); ta.oninput(); ta.scrollTop = ta.scrollHeight; };
    const hint = '<span class="small">Нэг ханз зураад, гарч ирсэн сонголтоос дарна</span>'; cs.innerHTML = hint; ta.setSelectionRange(ta.value.length, ta.value.length);
    pad = inkPad(box, sz, [], (ss) => { cs.innerHTML = ss.length ? UG_INK.rank(ss, 6).map((x) => `<button type="button" class="zh" data-ei="${x.c}">${x.c}</button>`).join('') : hint; });
    el.onclick = (e) => { const b = e.target.closest('[data-ei],[data-eb]'); if (!b) return; if (b.dataset.ei) { put(b.dataset.ei); if (b.parentNode === cs) pad.clear(); } else put(''); };
  }
  el.querySelector('[data-eu]').onclick = pad.undo; el.querySelector('[data-ec]').onclick = pad.clear;
}
function exOpts(g, q) {
  const v = esc((EX.ink[q.n] || []).length ? '' : EX.ans[q.n] || ''), pen = exPen();
  if (q.ty && pen) return q.ty === 'ch' ? `<div class="exdw" data-ed="${q.n}"><div class="wr-pad inkp"></div><div class="row"><button type="button" class="btn ghost sm" data-eu>↩ Буцаах</button><button type="button" class="btn ghost sm" data-ec>Арилгах</button></div></div>${exPenBtn()}`
    : `<textarea class="zh exta" data-ew="${q.n}" lang="zh-CN" inputmode="none" rows="${q.ty === 'es' ? 6 : 2}" spellcheck="false" aria-label="Хариулт" placeholder="Доорх талбарт ханзаа зурна">${v}</textarea>${q.ty === 'es' ? `<p class="small excnt" data-min="${q.min}"></p>` : ''}
    <div class="exdw free" data-ef="${q.n}"><div class="inkc" aria-live="polite"></div><div class="inkr"><div class="inkk">${['，', '。', '？', '！', '、', '：'].map((c) => `<button type="button" data-ei="${c}">${c}</button>`).join('')}</div><div class="wr-pad inkp"></div><div class="inkk one"><button type="button" data-eu aria-label="Сүүлийн зурлагыг буцаах">↩</button><button type="button" data-ec>Зурснаа арилгах</button><button type="button" data-eb>Үсэг устгах</button></div></div></div>${exPenBtn()}`;
  if (q.ty === 'ch') return `<label class="exin"><span>Ханз</span><input class="zh" data-ew="${q.n}" lang="zh-CN" autocomplete="off" autocapitalize="off" spellcheck="false" value="${v}"></label>${EX_KEY}${exPenBtn()}`;
  if (q.ty) return `<textarea class="zh exta" data-ew="${q.n}" lang="zh-CN" rows="${q.ty === 'es' ? 10 : 3}" autocapitalize="off" spellcheck="false" aria-label="Хариулт бичих" placeholder="Энд дараад хятадаар бичнэ">${v}</textarea>${q.ty === 'es' ? `<p class="small excnt" data-min="${q.min}"></p>` : ''}${EX_KEY}${exPenBtn()}`;
  const cur = EX.ans[q.n], pic = exPic(q);
  // Нэг сангаас сонгодог асуултад өмнө сонгосон хариултыг тэмдэглэнэ
  const used = (o) => { if (q.o.length < 6) return ''; const gs = exGroups(); const hit = gs.find((x) => x !== g && x.part === g.part && x.q[0].o.length === 6 && x.q[0].o.every((y, k) => y[0] === q.o[k][0]) && x.q[0].o[EX.ans[x.q[0].n]] && x.q[0].o[EX.ans[x.q[0].n]][0] === o[0]); return hit ? `<em>№${hit.q[0].n}</em>` : ''; };
  return `<div class="exo ${pic ? 'pic' : g.ord ? 'ord' : q.o.length === 4 && q.o.every((o) => o[0].length < 5) || q.o.every((o) => o[0].length === 1) ? 'two' : ''}">${q.o.map((o, k) => `<button type="button" class="exb ${cur === k ? 'on' : ''}" data-ea="${q.n}:${k}"><i>${EX_LET[k]}</i>${g.ord ? '' : `<span>${pic ? `<b class="exe">${o[0]}</b>` : exTxt(o)}</span>`}${used(o)}</button>`).join('')}</div>`;
}
function exBind() {
  document.querySelectorAll('[data-ea]').forEach((b) => (b.onclick = () => {
    const [n, k] = b.dataset.ea.split(':').map(Number); const g = exGroups()[EX.i];
    // Дараалал тогтоох: нэг хэсгийг хоёр байранд тавихгүй
    if (g.ord) for (const y of g.q) if (y.n !== n && EX.ans[y.n] === k) { delete EX.ans[y.n]; document.querySelectorAll(`[data-ea="${y.n}:${k}"]`).forEach((x) => x.classList.remove('on')); }
    EX.ans[n] = k;
    document.querySelectorAll(`[data-ea^="${n}:"]`).forEach((x) => x.classList.toggle('on', x === b)); exSave();
  }));
  const cnt = (el) => { const c = $('.excnt'); if (c) { const n = exHan(el.value), m = +c.dataset.min; c.textContent = `${n} тэмдэгт, доод тал нь ${m}`; c.classList.toggle('exok', n >= m); } };
  document.querySelectorAll('[data-ew]').forEach((el) => { cnt(el); el.oninput = () => { EX.ans[el.dataset.ew] = el.value; delete EX.ink[el.dataset.ew]; cnt(el); exSave(); }; });
  exInk();
  const q = $('#exQuit'); if (q) q.onclick = exQuit;
}
const exHead = (g, right) => { const gs = exGroups(), n0 = gs[0].q[0].n, tot = exTotal(EX.sec);
  return `<div class="row exhd"><button type="button" class="back" id="exQuit" aria-label="Гарах">✕</button><div class="bar"><i style="width:${Math.round(((g.q[0].n - n0) / tot) * 100)}%"></i></div>${right}</div>
  <div class="small exsub">${EX_SEC[EX.sec].join(' ')} · ${g.part.p}-р хэсэг · №${g.q[0].n}${g.q.length > 1 ? '–' + g.q.at(-1).n : ''}</div>`; };
function exSheet(html) {
  const w = document.createElement('div'); w.className = 'sheet exsheet'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  w.innerHTML = `<div class="sheet-card">${html}</div>`; w.onclick = (e) => { if (e.target === w || e.target.closest('[data-close]')) w.remove(); };
  document.body.appendChild(w); return w;
}
function exQuit() {
  const lis = EX.sec === 'L' && !!$('#exAu'); if (lis) exPaused('Түр зогссон.'); // асуулт цонхны ард урагшлахгүй
  const w = exSheet('<h2>Шалгалтаас гарах уу?</h2><p class="small">Хариултууд хадгалагдана. Дараа нь эндээс үргэлжлүүлж болно.</p><button class="btn" data-close>Үргэлжлүүлэх</button><button class="btn ghost" id="exOut">Гарах</button>');
  w.querySelector('#exOut').onclick = () => { w.remove(); render(); };
  if (lis) w.addEventListener('click', () => { if (!w.isConnected && EX.on && !document.hidden) exListen(); });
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
  exBind(); $('#exNx').onclick = () => { exLap(); EX.tok = {}; player.pause(); EX.playing = false; EX.i++; exSave(); exListen(); };
  exRun(g);
}
async function exRun(g) {
  const tok = (EX.tok = {}), lab = (t, on) => { const el = $('#exAu'); if (el) { el.classList.toggle('on', on); el.querySelector('b').textContent = t; } }; exLap(); EX.t0 = Date.now();
  try {
    for (let k = 1; k <= EX.d.rep; k++) {
      lab(EX.d.rep > 1 ? `${k}-р удаа` : 'Сонсож байна', true);
      await exSleep(k === 1 ? 700 : 1500, tok); await exPlay(EX.clips.m.get(g.a), tok);
    }
    let s = EX_WAIT * g.q.length; lab(`Хариулна уу: ${s} с`, false);
    clearInterval(EX.cd);
    EX.cd = setInterval(() => { if (EX.tok !== tok) return clearInterval(EX.cd); s--; lab(`Хариулна уу: ${s} с`, false); if (s <= 0) { clearInterval(EX.cd); exLap(); EX.i++; exSave(); exListen(); } }, 1000);
  } catch (e) { if (e.message !== 'stop' && EX.on) exPaused(e.message === 'audio' ? 'Бичлэг тоглосонгүй.' : 'Дуу эхлүүлэхийн тулд дарна уу.'); }
}
// Утас түгжигдсэн, өөр апп руу орсон бол зогсоож, буцаж ирэхэд тухайн бичлэгийг эхнээс нь тоглуулна
function exPaused(t) {
  exLap(); EX.tok = {}; clearInterval(EX.cd); player.pause(); EX.playing = false; const el = $('#exAu'); if (!el) return;
  el.classList.remove('on'); el.innerHTML = `<b>${esc(t)}</b><button class="btn sm" id="exRe">▶ Тоглуулах</button>`; $('#exRe').onclick = exListen;
}
function exHidden() { if (document.hidden && EX.on) { exSave(); if (EX.sec === 'L' && $('#exAu')) exPaused('Түр зогссон.'); } }
function exNextSec() {
  const nx = EX.mode[EX.mode.indexOf(EX.sec) + 1];
  if (nx) { clearInterval(EX.timer); EX.sec = nx; EX.i = 0; EX.left = exMin(nx); exSave(); return exReadIntro(); }
  exFinish();
}

// ---------- Унших, бичих ----------
const exClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function exReadIntro() {
  EX.tok = {}; const g = exGroups()[EX.i] || exGroups()[0]; if (EX.sec === 'W' && exPen()) UG_INK.load().catch(() => {});
  app().innerHTML = `${exHead(g, '')}<div class="card hero expi"><div style="font-size:48px">${EX_SEC[EX.sec][0]}</div><h1>${EX_SEC[EX.sec][1]} хэсэг</h1><p>${exTotal(EX.sec)} асуулт, ${exClock(EX.left)} минут.</p><p class="small">Асуултаа алгасаад дараа нь буцаж болно. Хугацаа дуусмагц өөрөө хаагдана.</p>${EX.sec === 'W' ? '<p class="small">Ханзыг хуруугаараа зурж бичнэ, хятад гар хэрэггүй. Хүсвэл хятад гараараа (пиньинь) бичиж болно.</p>' : ''}<button class="btn" id="exGo">${EX.left < exMin(EX.sec) ? 'Үргэлжлүүлэх' : 'Эхлэх'}</button></div>`;
  exBind(); $('#exGo').onclick = () => { exTick(); exRead(); };
}
function exTick() {
  clearInterval(EX.timer); const sec = EX.sec; let last = Date.now();
  EX.timer = setInterval(() => {
    if (!EX.on || EX.sec !== sec) return clearInterval(EX.timer);
    const d = Math.floor((Date.now() - last) / 1000); if (d < 1) return; last += d * 1000;
    EX.left = Math.max(0, EX.left - d); EX.dur += d;
    const c = $('#exClk'); if (c) { c.textContent = exClock(EX.left); c.classList.toggle('low', EX.left <= 60); }
    if (EX.left % 5 === 0) exSave();
    if (!EX.left) { clearInterval(EX.timer); document.querySelectorAll('.exsheet').forEach((x) => x.remove()); toast('Хугацаа дууслаа'); exNextSec(); }
  }, 500);
}
// Хоосон зай, дарааллын асуултын гарчиг
const exGap = (g, q) => { const n = g.q.indexOf(q) + 1; return g.ord ? `${n}-рт аль хэсэг орох вэ?` : `${n} дугаартай хоосон зайд юу орох вэ?`; };
// Дутуу ханзны пиньинийг зайд нь бичнэ
const exPas = (g) => { const p = g.q[0].p; return g.t.map((t) => { const h = exTxt([(t[0] ? t[0] + '：' : '') + t[1], p && t[2] ? t[2].replace('＿＿', p) : t[2]]); return p ? h.replace('　　</u>', p + '</u>') : h; }).join(''); };
function exRead() {
  const gs = exGroups(), g = gs[EX.i];
  const sq = g.q[0].ty === 'sen' ? g.q[0] : null;
  const head = sq ? `<p class="exhow"><b>Зурагт юу болж байгааг нэг өгүүлбэрээр бичнэ. Өгүүлбэртээ доорх «<span class="zh">${esc(sq.w)}</span>» үгийг заавал оруулна.</b>${EX.i && gs[EX.i - 1].part === g.part ? '' : `<small>Жишээ нь алимны зураг, «<span class="zh">吃</span>» үг өгсөн бол: <span class="zh">我喜欢吃苹果。</span></small>`}</p>` : EX.i === 0 || gs[EX.i - 1].part !== g.part ? `<p class="exhow">${esc(g.part.how)}</p>` : '';
  app().innerHTML = `${exHead(g, `<span class="exclk ${EX.left <= 60 ? 'low' : ''}" id="exClk">${exClock(EX.left)}</span>`)}
  <div class="card exq">${head}${g.pic ? `<div class="exe expic">${g.pic}</div>` : ''}<div class="expas ${g.t[0][1].length > 45 ? 'long' : ''}">${exPas(g)}</div>
    ${g.how2 ? `<details class="exmn"><summary>Даалгаврыг монголоор харах</summary>${esc(g.how2)}</details>` : ''}${g.pics ? `<div class="expics">${g.pics.map((x, k) => `<div><b>${k + 1}</b><span class="exe">${x[0]}</span><small>${esc(x[1])}</small></div>`).join('')}</div>` : ''}
    ${g.q.map((q) => `${q.z ? `<div class="exqz"><b>${q.n}.</b> <div>${exTxt(q.z)}</div></div>` : g.fill || g.ord ? `<div class="exn">${exGap(g, q)}</div>` : ''}${exOpts(g, q)}`).join('')}</div>
  <div class="row"><button class="btn ghost" id="exPv" ${EX.i ? '' : 'disabled'}>Өмнөх</button><button class="btn ghost" id="exLs">Бүгд</button><button class="btn" id="exNx">${EX.i === gs.length - 1 ? 'Дуусгах' : 'Дараах'}</button></div>`;
  app().scrollTop = 0; exBind();
  $('#exPv').onclick = () => { EX.i--; exSave(); exRead(); };
  $('#exNx').onclick = () => { if (EX.i === gs.length - 1) return exList(); EX.i++; exSave(); exRead(); };
  $('#exLs').onclick = exList;
}
function exList() {
  const gs = exGroups(), miss = gs.flatMap((g) => g.q).filter((q) => !exDone(q)).length;
  const nx = EX.mode[EX.mode.indexOf(EX.sec) + 1];
  const w = exSheet(`<h2>${miss ? `${miss} асуулт хариулаагүй` : 'Бүгдэд хариулсан'}</h2><div class="exgrid">${gs.map((g, i) => g.q.map((q) => `<button type="button" class="${exDone(q) ? 'dn' : ''} ${i === EX.i ? 'cur' : ''}" data-ej="${i}">${q.n}</button>`).join('')).join('')}</div>
    <button class="btn" id="exEnd">${nx ? `${EX_SEC[nx][1]} хэсэг рүү орох` : 'Шалгалт дуусгах'}</button><button class="btn ghost" data-close>Буцах</button>`);
  w.querySelectorAll('[data-ej]').forEach((b) => (b.onclick = () => { EX.i = +b.dataset.ej; w.remove(); exSave(); exRead(); }));
  w.querySelector('#exEnd').onclick = () => { w.remove(); exNextSec(); };
}

// ---------- Дүн ----------
function exScore(d, mode, ans) {
  const parts = d.parts.filter((p) => mode.includes(p.s)).map((p) => { let ok = 0, n = 0; for (const g of p.g) for (const q of g.q) if (!exFree(q)) { n++; if (exRight(q, ans[q.n])) ok++; } return { p, ok, n }; }).filter((x) => x.n);
  const sum = (s) => parts.filter((x) => !s || x.p.s === s).reduce((a, x) => [a[0] + x.ok, a[1] + x.n], [0, 0]);
  const wrong = d.parts.filter((p) => mode.includes(p.s)).flatMap((p) => p.g).filter((g) => g.q.some((q) => !exFree(q) && !exRight(q, ans[q.n])));
  // Алдсан асуулт бүрийн түлхүүр үг; ихээр давтагдсан нь эхэнд
  const cnt = new Map(); for (const g of wrong) for (const id of g.kw) cnt.set(id, (cnt.get(id) || 0) + 1);
  const free = d.parts.filter((p) => mode.includes(p.s)).flatMap((p) => p.g).filter((g) => exFree(g.q[0]));
  return { parts, sum, wrong, free, words: [...cnt].sort((a, b) => b[1] - a[1]).map((x) => x[0]) };
}
async function exFinish() {
  const { d, id, mode, ans, ink, dur } = EX;
  examStop(); $('#nav').classList.remove('hide');
  const r = exScore(d, mode, ans), [ok, n] = r.sum(), o = exLoad();
  delete o.run; o.last = { ...(o.last || {}), [id]: { mode, ans, ink, p: n ? Math.round((ok / n) * 100) : null } }; exStore(o);
  app().innerHTML = '<div class="empty">Дүнг бодож байна…</div>';
  const tok = (EX.tok = {}); let res = null, added = 0, bad = '';
  if (n) try { res = await saveQuiz({ learner_id: S.learner.id, quiz_type: 'exam', level: id + (mode.length > 1 ? '' : mode), score: ok, max_score: n, duration_s: dur }); S.qs = null; } catch (e) { bad = quizErr(e); }
  if (r.words.length) { try { added = (await api('/api/cards/missed', { learner_id: S.learner.id, ids: r.words.slice(0, 50) })).added; } catch { /* дараа давтаж болно */ } }
  if (EX.tok === tok) exResult(d, mode, ans, { res, added, bad, ink });
}
async function exReview(id) {
  const l = (exLoad().last || {})[id]; if (!l) { location.hash = '#/exam'; return; }
  const tok = (EX.tok = {}); app().innerHTML = '<div class="empty">Ачаалж байна…</div>';
  try { const d = await exPaper(id); if (EX.tok === tok) exResult(d, l.mode, l.ans, { ink: l.ink }); } catch (e) { app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><a class="more" href="#/exam">Буцах</a></div>`; }
}
async function exResult(d, mode, ans, x) {
  const r = exScore(d, mode, ans), [ok, n] = r.sum(), pc = n ? Math.round((ok / n) * 100) : 100, tok = EX.tok;
  const nm = (p) => `${EX_SEC[p.s].join(' ')}, ${p.p}-р хэсэг`, weak = r.parts.filter((y) => y.ok / y.n < 0.6);
  try { for (let l = 1; l <= +d.lv; l++) if (lvOpen(String(l))) await loadLevel(String(l)); } catch { /* үгийн жагсаалт хоосон гарна */ }
  if (EX.tok !== tok || route().parts[0] !== 'exam') return;
  const ws = r.words.map((id) => S.words.get(id)).filter(Boolean);
  app().innerHTML = `<div class="card hero done">${mascot(S.learner.avatar, 110, pc >= 60 ? 'happy' : 'sad')}<h1>${n ? `HSK ${d.lv}: ${ok}/${n} зөв` : `HSK ${d.lv}: бичиж дууслаа`}</h1>
    <div class="exsc">${['L', 'R', 'W'].filter((s) => mode.includes(s) && r.sum(s)[1]).map((s) => { const [a, b] = r.sum(s); return `<div><b>${Math.round((a / b) * 100)}%</b><span>${EX_SEC[s][1]} ${a}/${b}</span></div>`; }).join('')}</div>
    <p class="small">${n ? 'Зөв хариултын хувь. Албан ёсны HSK оноо биш.' : ''}${r.free.length ? ' Бичсэн өгүүлбэр, эхээ доорх загвартай харьцуулаарай, оноонд орохгүй.' : ''}</p>
    ${x.res ? `<p><b>+${x.res.points} оноо</b></p>` : x.bad ? `<p class="msg e">Дүн серверт хүрсэнгүй. ${esc(x.bad)}</p>` : ''}</div>
  ${exDrawn(d, mode, ans, x.ink)}${r.free.length ? `<h2>Бичсэнээ харьцуулах</h2>${r.free.map((g) => exModel(g, ans)).join('')}` : ''}
  ${n ? `<h2>Хэсэг бүрийн дүн</h2><div class="card">${r.parts.map((y) => `<div class="expt"><div><span>${nm(y.p)}</span><b class="${y.ok / y.n < 0.6 ? 'weak' : ''}">${y.ok}/${y.n}</b></div><div class="bar"><i style="width:${Math.round((y.ok / y.n) * 100)}%"></i></div></div>`).join('')}
    <p style="margin:12px 0 0">${weak.length ? `<b>Анхаарах зүйл:</b> ${weak.map((y) => `${nm(y.p)} (${esc(y.p.how.replace(/\.$/, '').toLowerCase())})`).join('; ')}.` : pc === 100 ? 'Нэг ч алдаагүй. Гайхалтай!' : 'Бүх хэсэгт 60%-иас дээш зөв хариулжээ. Доорх алдаагаа нэг хараарай.'}</p></div>` : ''}
  ${ws.length ? `<h2>Давтах үгс (${ws.length})</h2>${x.added ? '<p class="small">🔁 Эдгээр үгийг <a href="#/cards">флэш карт</a>-ын давталтад нэмлээ.</p>' : ''}${ws.map((w) => wordRow(w)).join('')}` : ''}
  ${r.wrong.length ? `<h2>Алдсан асуултууд</h2>${r.wrong.map((g) => exWrong(d, g, ans, x.ink)).join('')}` : ''}
  <button class="btn" id="exAg">🔁 Дахин өгөх</button><a class="btn ghost" href="#/exam" id="exHm" style="text-align:center;text-decoration:none">Бүх шалгалт</a>`;
  app().scrollTop = 0;
  $('#exAg').onclick = () => exAsk(d.id, mode); $('#exHm').onclick = (e) => { if (location.hash === '#/exam') { e.preventDefault(); viewExam(['exam']); } };
  document.querySelectorAll('[data-exa]').forEach((b) => (b.onclick = async () => { try { const m = await exClips(d.id); if ('speechSynthesis' in window) speechSynthesis.cancel(); EX.playing = true; player.src = m.get(+b.dataset.exa); await player.play(); } catch (e) { toast(tmsg(e)); } }));
}
// Зурсан ханзаа зөв ханзтай зэрэгцүүлж харна
function exDrawn(d, mode, ans, ink = {}) {
  const qs = d.parts.filter((p) => mode.includes(p.s)).flatMap((p) => p.g).flatMap((g) => g.q).filter((q) => q.ty === 'ch' && (ink[q.n] || []).length); if (!qs.length) return '';
  return `<h2>Зурсан ханз</h2><div class="card exdr">${qs.map((q) => { const ok = exRight(q, ans[q.n]), a = ans[q.n]; return `<div><small>№${q.n}</small>${inkSvg(ink[q.n])}<span class="zh">${esc(q.a)}</span><p class="${ok ? 'exok' : 'small'}">${ok ? '✔ Зөв' : a === '－' ? '✖ Зурлага дутуу' : `✖ «${esc(a)}» гэж уншигдлаа`}</p></div>`; }).join('')}<p class="small">Зүүн талд таны зурсан, баруун талд зөв ханз. Апп хэлбэрийг нь уншиж шалгадаг тул зарим үед андуурч болно.</p></div>`;
}
function exModel(g, ans) {
  const q = g.q[0], a = String(ans[q.n] || '').trim(), c = exHan(a), tick = (ok, t) => `<li>${ok ? '✔' : '✖'} ${t}</li>`;
  return `<div class="card exmd"><b>№${q.n}</b>${g.pic ? ` <span class="exe">${g.pic}</span>` : ''}<div class="zh">${esc(g.t[0][1])}</div>
    <div class="small">Таны бичсэн</div>${a ? `<div class="zh exme">${esc(a)}</div><ul>${q.ty === 'sen' ? tick(a.includes(q.w), `«${esc(q.w)}» үгийг ашигласан`) : tick(c >= q.min, `${c} тэмдэгт, доод тал нь ${q.min}`)}</ul>` : '<p>Бичээгүй</p>'}
    <details ${q.ty === 'sen' ? 'open' : ''}><summary>Загвар хариулт</summary>${exTxt([q.s])}<p class="small">${esc(g.mn)}</p></details></div>`;
}
function exWrong(d, g, ans, ink = {}) {
  const o = (q, k) => (q.ty === 'ch' && k !== q.a && (ink[q.n] || []).length ? inkSvg(ink[q.n], 56) : k == null || k === '' ? '<span class="small">хариулаагүй</span>' : q.ty ? `<span class="zh">${esc(k)}</span>` : exPic(q) ? `<span class="exe">${q.o[k][0]}</span>` : `<span class="zh">${esc(q.o[k][0])}</span>`);
  return `<details class="card exw"><summary><b>№${g.q.filter((q) => !exRight(q, ans[q.n])).map((q) => q.n).join(', ')}</b><span class="zh">${esc(g.t[0][1].slice(0, 18))}${g.t[0][1].length > 18 ? '…' : ''}</span></summary>
    ${g.a ? `<button class="btn sm ghost" data-exa="${g.a}">🔊 Дахин сонсох</button>` : ''}
    <div class="expas ${g.t[0][1].length > 45 ? 'long' : ''}">${exPas(g)}</div><p class="small">${esc(g.mn)}</p>
    ${g.q.map((q) => `<div class="exan">${q.z ? `<div class="zh">${esc(q.z[0])}</div>` : g.q.length > 1 ? `<div class="small">${exGap(g, q)}</div>` : ''}<div>${exRight(q, ans[q.n]) ? '✔' : `Таных: ${o(q, ans[q.n])}`}</div><div class="exok">Зөв: ${o(q, q.ty ? q.a : q.k)}</div></div>`).join('')}</details>`;
}
