// Үгийн гүүр — тест, тоглоом, ахиц (5-р үе шат). app.js, cards.js-ийн дараа ачаална.
'use strict';
const GAMES = [
  { id: 'mc', ico: '✅', name: 'Сонголттой тест', desc: 'Ханз ↔ утга, 10 асуулт' },
  { id: 'match', ico: '🧩', name: 'Хослуулах', desc: 'Ханзыг утгатай нь холбо' },
  { id: 'puzzle', ico: '🧱', name: 'Өгүүлбэр угсрах', desc: 'Хэсгүүдийг зөв дараалуул' },
  { id: 'listen', ico: '🎧', name: 'Сонсоод сонгох', desc: 'Сонсоод зөв ханзыг ол' },
  { id: 'blank', ico: '✏️', name: 'Хоосон нөхөх', desc: 'Өгүүлбэрт тохирох үг' },
  { id: 'write', ico: '✍️', name: 'Ханз бичих', desc: 'Утгаар нь ханзыг цээжээр бич' },
  { id: 'trace', ico: '🖌️', name: 'Бичих дасгал', desc: 'Үзэх, дагаж зурах, цээжээр' },
  { id: 'timed', ico: '⏱️', name: '60 секунд', desc: 'Аль болох олон зөв хариул' },
];
const QN = 10;
const G = {};
S.qs = null; // quiz summary

// ---------- туслах ----------
function seeded(str) { // mulberry32
  let h = 1779033703; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 3432918353), h = (h << 13) | (h >>> 19);
  return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pickN = (arr, n, rnd = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const poolOf = (lv) => (S.byLevel[lv] || []).filter((r) => !r.x).map((r) => S.words.get(r.id)).filter(Boolean);
const starStr = (n) => '⭐'.repeat(n) + '☆'.repeat(3 - n);
const gname = (id) => (id === 'daily' ? '📅 Өдрийн сорил' : (GAMES.find((g) => g.id === id) || {}).name || id);

async function needGames() {
  if (!S.me) { location.hash = '#/'; return false; }
  if (!hasApp() || !S.learner) { app().innerHTML = `<h1>Тоглоом</h1>${lockBanner()}`; return false; }
  return true;
}
async function loadSummary() { S.qs = await api('/api/quiz/summary?learner_id=' + S.learner.id); S.qs.learner = S.learner.id; return S.qs; }

// ---------- Тоглоомын төв ----------
async function viewGames() {
  if (!(await needGames())) return;
  stopTimer();
  app().innerHTML = '<div class="empty">Ачаалж байна…</div>'; const here = stay();
  let qs, lb;
  // Оноо, чансаа ачаалагдаагүй ч дасгалын жагсаалт нээгдэнэ
  const none = (d) => (e) => { err = err || e; return d; }; let err = null;
  [qs, lb] = await Promise.all([loadSummary().catch(none(null)), api('/api/leaderboard?learner_id=' + S.learner.id).catch(none(null))]);
  if (!here() || !S.me) return;
  if (!qs) qs = { by_type: {}, points_total: null, daily_today: null }; if (!lb) lb = { top: null };
  const d = qs.daily_today;
  app().innerHTML = `<h1>🎯 Дасгал, тоглоом</h1><p class="sub">${esc(S.learner.nickname)}${qs.points_total == null ? '' : ` · ⭐ ${qs.points_total} оноо`}</p>
  ${err ? `<div class="card"><b>Оноо, чансаа ачаалсангүй</b><p class="small">${esc(tmsg(err))}</p><button class="btn sm ghost" id="retry">Дахин оролдох</button></div>` : ''}
  <div class="card lcta"><b>🏆 Ангийн тэмцээн</b><p>Багш тоглоом нээнэ, сурагчид утсаараа орж зэрэг хариулна.</p>
    <div class="row"><a class="btn y" href="#/live/host">Тэмцээн нээх</a><a class="btn w" href="#/live">Кодоор орох</a></div></div>
  <a class="card favrow" href="#/cards"><span class="fr-h">🃏</span><span class="fr-t"><b>Флэш карт</b><small>Шинэ үг сурах, сурснаа давтах</small></span><span class="arr">›</span></a>
  <h2>Тоглоом, тест</h2>
  <div class="card"><b>Түвшин</b><div class="chips">${LEVELS.filter((l) => lvOpen(l.id)).map((l) => `<button class="chip ${fcLv() === l.id ? 'on' : ''}" data-glv="${l.id}">${l.name}</button>`).join('')}</div></div>
  <div class="card daily"><div class="row"><div><b style="font-size:18px">📅 Өдрийн сорил</b>
    <div class="small">${d ? `Өнөөдөр хийсэн: ${d.score}/${d.max_score} ${starStr(d.stars)}` : '10 асуулт · +20 урамшуулал · өдөрт 1 удаа'}</div></div>
    ${d ? '<span style="flex:none;font-size:30px">✅</span>' : '<button class="btn sm" style="flex:none" data-play="daily">Эхлэх</button>'}</div></div>
  <div class="feats">${GAMES.map((g) => { const b = qs.by_type[g.id];
    return `<a class="feat" href="#/play/${g.id}"><div class="ico">${g.ico}</div><b>${g.name}</b><small>${g.desc}</small>
      ${b ? `<div class="small" style="margin-top:4px">${starStr(b.best_stars)} · ${b.plays} удаа</div>` : ''}</a>`; }).join('')}</div>
  ${favRow()}
  ${prepRows()}
  ${lb.prev && lb.prev.top.length ? `<h2>👑 Өнгөрсөн 7 хоногийн ялагчид</h2>
  <div class="card"><div class="podium">${[1, 0, 2].map((i) => lb.prev.top[i]).filter(Boolean).map((x) => `<div class="pd r${x.rank}${x.me ? ' me' : ''}">
    <div class="pd-av">${avHtml(x, x.rank === 1 ? 64 : 52)}<i>${['🥇', '🥈', '🥉'][x.rank - 1]}</i></div><b>${esc(x.nickname)}</b><small>${x.points} оноо</small>${lbDel(x)}</div>`).join('')}</div>
    <p class="small" style="text-align:center">${esc(wkRange(lb.prev.week_start))}${lb.prev.top.some((x) => x.me) ? ' · 🎉 Та ялагчдын нэг боллоо!' : ''}</p></div>` : ''}
  <h2>🏆 Энэ 7 хоногийн шилдэг</h2>
  <div class="card">${!lb.top ? '<p class="small">Чансаа ачаалсангүй.</p>' : lb.top.length ? `<ol class="lb">${lb.top.map((x) => `<li class="${x.me ? 'me' : ''}"><span class="rk">${x.rank <= 3 ? ['🥇', '🥈', '🥉'][x.rank - 1] : x.rank}</span>${avHtml(x, 32)}<b>${esc(x.nickname)}</b>${lbDel(x)}<span class="pt">${x.points}</span></li>`).join('')}</ol>` : '<p class="small">Энэ долоо хоногт хараахан оноо цуглуулаагүй байна. Түрүүлээрэй!</p>'}
    <p class="small">Оноо: флэш карт болон тоглоомоор цуглуулна. Даваа гараг бүр шинээр эхэлнэ. Зөвхөн нэрийн эхний үг харагдана.</p></div>
  <a class="btn ghost" href="#/progress" style="text-align:center;text-decoration:none">📈 Миний ахиц, шагналууд</a>`;
  document.querySelectorAll('[data-glv]').forEach((b) => (b.onclick = () => { localStorage.ug_fc_lv = b.dataset.glv; document.querySelectorAll('[data-glv]').forEach((x) => x.classList.toggle('on', x === b)); }));
  if (err) $('#retry').onclick = viewGames;
  const dp = $('[data-play="daily"]'); if (dp) dp.onclick = () => { location.hash = '#/play/daily'; };
  document.querySelectorAll('[data-phdel]').forEach((b) => (b.onclick = async () => {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Устгах уу?'; return; }
    try { await api('/api/admin/learners/' + b.dataset.phdel + '/photo/delete', {}); toast('Зураг устгалаа'); viewGames(); } catch (x) { toast(tmsg(x)); }
  }));
}
// Админд: зохисгүй профайл зургийг шилдгийн жагсаалтаас шууд устгах товч
const lbDel = (x) => (x.lid && x.photo ? `<button class="btn sm ghost" style="flex:none;padding:2px 8px" data-phdel="${x.lid}" title="Зураг устгах (админ)" aria-label="Зураг устгах">🗑</button>` : '');
// '2026-12-07' → '12/07–12/13'
function wkRange(ws) {
  const d = new Date(ws + 'T00:00:00Z'), e = new Date(d.getTime() + 6 * 86400e3);
  const f = (x) => String(x.getUTCMonth() + 1).padStart(2, '0') + '/' + String(x.getUTCDate()).padStart(2, '0');
  return f(d) + '–' + f(e);
}

// Өгүүлбэрийн pinyin тааруулж чадаагүй үед: хэсгийг толь бичгийн үгээр, эс бөгөөс ханз ханзаар нь
function pyOfPiece(p) {
  const dict = new Map(); for (const w of S.words.values()) if (!dict.has(w.h)) dict.set(w.h, w.p);
  if (dict.has(p)) return dict.get(p);
  const out = []; for (const c of p) { if (!/[㐀-鿿]/.test(c)) continue; if (!dict.has(c)) return ''; out.push(dict.get(c).split('/')[0]); }
  return out.join(' ');
}

// ---------- Асуулт бэлтгэх ----------
function choiceQ(kind, w, rnd) {
  const ds = distractors(w);
  if (kind === 'mc') {
    if (rnd() < 0.5) return { kind, w, prompt: `<div class="fh zh${zLen(w.h)}">${esc(w.h)}</div><div class="fhp">${esc(w.p)}</div>`, opts: shuffle([w, ...ds]).map((o) => ({ html: esc(meanings(o, 1)), ok: o.id === w.id, cls: 'txt' })) };
    return { kind, w, prompt: `<div class="fm">${esc(meanings(w, 2))}</div>`, opts: shuffle([w, ...ds]).map((o) => ({ html: pzH(o.h, o.p), ok: o.id === w.id, cls: 'zh' })) };
  }
  if (kind === 'listen') return { kind, w, audio: true, prompt: `<button class="ibtn big" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button><div class="small">Сонсоод зөв ханзыг сонго</div>`, opts: shuffle([w, ...ds]).map((o) => ({ html: pzH(o.h, o.p), ok: o.id === w.id, cls: 'zh' })) };
  const s = exampleWith(w);
  return { kind, w, s, prompt: blankHtml(w, s), opts: shuffle([w, ...ds]).map((o) => ({ html: pzH(o.h, o.p), ok: o.id === w.id, cls: 'zh' })) };
}
// Өгүүлбэрийг хэсэглэх: мэдэгдэх үгсээр урт тааруулах, бусдыг 2 ханзаар
function chunks(z) {
  const end = /[。！？!?.]$/.test(z) ? z.slice(-1) : '';
  const body = end ? z.slice(0, -1) : z;
  const dict = new Set(); for (const w of S.words.values()) if (w.h.length <= 4) dict.add(w.h);
  const ch = [...body], out = [];
  let i = 0, loose = '';
  const flush = () => { for (const c of loose) out.push(c); loose = ''; };
  while (i < ch.length) {
    if (!/[㐀-鿿]/.test(ch[i])) { flush(); if (out.length) out[out.length - 1] += ch[i]; else loose += ch[i]; i++; continue; }
    let got = 0;
    for (let n = Math.min(4, ch.length - i); n >= 2; n--) if (dict.has(ch.slice(i, i + n).join(''))) { got = n; break; }
    if (got) { flush(); out.push(ch.slice(i, i + got).join('')); i += got; } else { loose += ch[i]; i++; }
  }
  flush();
  while (out.length > 7) { let k = 0, best = 1e9; for (let j = 0; j < out.length - 1; j++) { const l = out[j].length + out[j + 1].length; if (l < best) { best = l; k = j; } } out.splice(k, 2, out[k] + out[k + 1]); }
  return { parts: out, end };
}
function puzzleQ(w) {
  const s = exampleWith(w) || w.s.find((x) => x.z);
  if (!s) return null;
  const { parts, end } = chunks(s.z);
  if (parts.length < 3) return null;
  const py = pyParts(s.z, s.zp, end ? [...parts, end] : parts) || parts.map((p) => pyOfPiece(p));
  // өгүүлбэрийн эхний том үсэг эхний хэсгийг илчлэхгүйн тулд жижиг үсгээр
  if (py[0]) py[0] = py[0][0].toLowerCase() + py[0].slice(1);
  return { kind: 'puzzle', w, s, parts, end, py };
}

// Хослуулах тоглоомд утга, ханз нь давхцсан үг хамт орохгүй
function pickClear(pool, n, rnd) {
  const out = [], keys = new Set();
  for (const w of pickN(pool, pool.length, rnd)) { if (out.length === n) break; const k = [w.h, ...mnKeys(w)]; if (k.some((x) => keys.has(x))) continue; out.push(w); k.forEach((x) => keys.add(x)); }
  return out;
}
const inGame = (t0) => G.t0 === t0 && !G.done && route().parts[0] === 'play';

async function startGame(type, fav) {
  if (!(await needGames())) return;
  stopTimer();
  const lv = fcLv();
  app().innerHTML = '<div class="empty">Бэлдэж байна…</div>'; const here = stay();
  try { fav ? await loadFavs() : await loadLevel(lv); } catch (e) { if (here()) errBox(e); return; }
  if (!here()) return;
  const rnd = type === 'daily' ? seeded(ubDateClient(Date.now()) + '|' + lv) : Math.random;
  const pool = fav ? favWords() : poolOf(lv);
  if (fav && pool.length < favMin(type)) { location.hash = '#/fav'; return; }
  Object.assign(G, { type, fav: !!fav, lv: fav ? 'fav' : lv, i: 0, score: 0, max: 0, t0: Date.now(), qs: [], done: false, missed: new Set() });
  if (type === 'write' || type === 'trace') return startWrite(type, pool);
  if (type === 'match') { G.rounds = [pickClear(pool, 5, rnd), pickClear(pool, 5, rnd)]; G.max = G.rounds[0].length + G.rounds[1].length; return showMatch(); }
  if (type === 'puzzle') { G.qs = pickN(pool.filter((w) => w.s.some((x) => x.z)), 30, rnd).map(puzzleQ).filter(Boolean).slice(0, 5); G.max = G.qs.length;
    if (!G.max) { app().innerHTML = '<div class="empty">Эдгээр үгэнд угсрах жишээ өгүүлбэр алга. Өөр тоглоом сонгоно уу.<br><a class="more" href="' + gHome() + '">Буцах</a></div>'; return; }
    return showQ(); }
  if (type === 'blank' && !pool.some(exampleWith)) { app().innerHTML = `<div class="empty">Эдгээр үгэнд жишээ өгүүлбэр алга. Өөр тоглоом сонгоно уу.<br><a class="more" href="${gHome()}">Буцах</a></div>`; return; }
  if (type === 'timed') { G.pool = pool; G.left = 60; G.qs = [choiceQ('mc', pickN(pool, 1)[0], rnd)]; startTimer(); return showQ(); }
  const kinds = type === 'daily' ? ['mc', 'listen', 'blank', 'mc', 'listen', 'blank', 'mc', 'mc', 'listen', 'blank'] : Array(Math.min(QN, pool.length)).fill(type);
  const ws = pickN(pool.filter((w) => w.s.some((x) => x.z && x.z.includes(w.h))), QN, rnd);
  const ws2 = pickN(pool, QN, rnd);
  // Жишээ өгүүлбэргүй үг байвал «хоосон нөхөх»-ийн оронд утгаар нь асууна
  G.qs = kinds.map((k, i) => { const w = k === 'blank' ? ws[i] || ws2[i] : ws2[i]; return choiceQ(k === 'blank' && !exampleWith(w) ? 'mc' : k, w, rnd); });
  G.max = G.qs.length;
  showQ();
}

// ---------- Цаг ----------
function startTimer() { stopTimer(); G.timer = setInterval(() => { G.left--; const el = $('#tleft'); if (el) el.textContent = G.left; if (G.left <= 0) { stopTimer(); finishGame(); } }, 1000); }
function stopTimer() { if (G.timer) clearInterval(G.timer); G.timer = null; }

const gHome = () => (G.fav ? '#/fav' : G.type === 'write' || G.type === 'trace' ? '#/write' : '#/games');
function gbar() {
  if (G.type === 'timed') return `<div class="row" style="margin-bottom:10px"><a class="back" href="${gHome()}" style="flex:none;margin:0" aria-label="Гарах">✕</a><div class="timer">⏱️ <b id="tleft">${G.left}</b> с</div><span class="small" style="flex:none">✔ ${G.score}</span></div><div class="pyrow">${pyBtn()}</div>`;
  return `<div class="row" style="margin-bottom:10px"><a class="back" href="${gHome()}" style="flex:none;margin:0" aria-label="Гарах">✕</a><div class="bar" style="margin:0"><i style="width:${Math.round((G.i / G.max) * 100)}%"></i></div><span class="small" style="flex:none">${G.i}/${G.max}</span></div><div class="pyrow">${pyBtn()}</div>`;
}

function showQ() {
  if (G.done) return;
  if (G.type !== 'timed' && G.i >= G.qs.length) return finishGame();
  const q = G.qs[G.i];
  if (q.kind === 'puzzle') return showPuzzle(q);
  prefetchAudio(q.w.id);
  app().innerHTML = `${gbar()}<div class="card fc"><div class="small">${gname(G.type)}</div><div class="front">${q.prompt}</div>
    <div class="opts ${q.opts[0].cls === 'txt' ? 'one' : ''}">${q.opts.map((o, k) => `<button class="opt ${o.cls}" data-qo="${k}">${o.html}</button>`).join('')}</div><div id="back"></div></div><div id="acts"></div>`;
  if (q.audio) setTimeout(() => play(q.w.id, 0, q.w.h), 250);
  document.querySelectorAll('[data-qo]').forEach((b) => (b.onclick = () => answer(+b.dataset.qo)));
}
function answer(k) {
  const q = G.qs[G.i];
  if (q.answered) return; q.answered = true;
  const ok = q.opts[k].ok;
  if (ok) G.score++; else G.missed.add(q.w.id);
  if (G.type === 'timed') G.max++;
  document.querySelectorAll('[data-qo]').forEach((b) => { const o = q.opts[+b.dataset.qo]; if (o.ok) b.classList.add('ok'); else if (+b.dataset.qo === k) b.classList.add('bad'); b.disabled = true; });
  if (!q.audio) play(q.w.id, 0, q.w.h);
  const run = G.t0, next = () => {
    if (!inGame(run)) return;
    G.i++;
    if (G.type === 'timed') { if (G.left > 0) { G.qs.push(choiceQ('mc', pickN(G.pool.length > 1 ? G.pool.filter((w) => w !== q.w) : G.pool, 1)[0], Math.random)); showQ(); } return; }
    showQ();
  };
  if (G.type === 'timed') { setTimeout(next, ok ? 350 : 900); return; }
  $('#back').innerHTML = `<div class="verdict ${ok ? 'ok' : 'bad'}">${mascot(S.learner.avatar, 64, ok ? 'happy' : 'sad')}${ok ? '✔ Зөв!' : '✘ Буруу'}</div><div class="small ansrow"><span class="zh" style="font-size:20px">${esc(q.w.h)}</span> ${esc(q.w.p)} — ${esc(meanings(q.w, 2))} ${favBtn(q.w.id)}</div>${q.s ? `<div class="ex"><div class="z zh">${esc(q.s.z)}</div><div class="zp">${esc(q.s.zp)}</div></div>` : ''}`;
  $('#acts').innerHTML = '<button class="btn" id="nx">Дараах →</button>';
  $('#nx').onclick = next;
}

// ---------- Хослуулах ----------
function showMatch() {
  const r = G.rounds[G.i];
  if (!r) return finishGame();
  const left = shuffle(r.slice()), right = shuffle(r.slice());
  const st = { sel: null, missed: new Set(), done: new Set() };
  app().innerHTML = `${gbar()}<div class="card"><div class="small" style="text-align:center">Ханзыг утгатай нь холбо (${G.i + 1}/2)</div>
    <div class="match"><div>${left.map((w) => `<button class="mt zh" data-ml="${w.id}">${pzH(w.h, w.p)}</button>`).join('')}</div>
    <div>${right.map((w) => `<button class="mt txt" data-mr="${w.id}">${esc(meanings(w, 1))}</button>`).join('')}</div></div></div>`;
  document.querySelectorAll('[data-ml]').forEach((b) => (b.onclick = () => {
    if (st.done.has(+b.dataset.ml)) return;
    st.sel = +b.dataset.ml; document.querySelectorAll('[data-ml]').forEach((x) => x.classList.toggle('sel', x === b));
    play(st.sel, 0, S.words.get(st.sel).h);
  }));
  document.querySelectorAll('[data-mr]').forEach((b) => (b.onclick = () => {
    const id = +b.dataset.mr;
    if (st.done.has(id)) return;
    if (st.sel == null) return toast('Эхлээд зүүн талаас ханз сонгоно уу');
    if (id === st.sel) {
      st.done.add(id); if (!st.missed.has(id)) G.score++;
      document.querySelector(`[data-ml="${id}"]`).className = 'mt zh ok'; b.className = 'mt txt ok'; st.sel = null;
      if (st.done.size === r.length) { G.i++; const run = G.t0; setTimeout(() => { if (inGame(run)) showMatch(); }, 600); }
    } else {
      st.missed.add(st.sel); G.missed.add(st.sel); b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 500);
    }
  }));
}

// ---------- Өгүүлбэр угсрах ----------
function showPuzzle(q) {
  const order = shuffle(q.parts.map((p, i) => i));
  if (order.every((v, i) => v === i) && order.length > 1) order.reverse();
  const picked = [];
  const draw = () => {
    $('#built').innerHTML = picked.length ? picked.map((i) => `<button type="button" class="pc zh" data-un="${i}">${pzH(q.parts[i], q.py[i])}</button>`).join('') + (picked.length === q.parts.length ? esc(q.end) : '') : '<span class="small">Доорх хэсгүүдийг дарж өгүүлбэр угсар</span>';
    document.querySelectorAll('[data-pc]').forEach((b) => (b.disabled = picked.includes(+b.dataset.pc)));
    document.querySelectorAll('[data-un]').forEach((b) => (b.onclick = () => { if (!$('#chk')) return; picked.splice(picked.indexOf(+b.dataset.un), 1); draw(); })); // тавьсан хэсгээ дарж буцаана
  };
  app().innerHTML = `${gbar()}<div class="card fc"><div class="small">🧱 Өгүүлбэр угсрах</div><p class="fm" style="font-size:18px">${esc(q.s.zm)}</p>
    <div id="built" class="built"></div><div class="pieces">${order.map((i) => `<button class="pc zh" data-pc="${i}">${pzH(q.parts[i], q.py[i])}</button>`).join('')}</div>
    <div id="back"></div></div><div id="acts"><div class="row"><button class="btn ghost" id="undo">↩ Буцаах</button><button class="btn" id="chk">Шалгах</button></div></div>`;
  draw();
  document.querySelectorAll('[data-pc]').forEach((b) => (b.onclick = () => { picked.push(+b.dataset.pc); draw(); }));
  $('#undo').onclick = () => { picked.pop(); draw(); };
  $('#chk').onclick = () => {
    if (picked.length !== q.parts.length) return toast('Бүх хэсгийг байрлуулна уу');
    const built = picked.map((i) => q.parts[i]).join('');
    const ok = built === q.parts.join('');
    if (ok) G.score++; else G.missed.add(q.w.id);
    $('#back').innerHTML = `<div class="verdict ${ok ? 'ok' : 'bad'}">${mascot(S.learner.avatar, 64, ok ? 'happy' : 'sad')}${ok ? '✔ Зөв!' : '✘ Зөв хариулт:'}</div><div class="ex"><div class="z zh">${esc(q.s.z)}</div><div class="zp">${esc(q.s.zp)}</div></div>`;
    play(q.w.id, q.s.o, q.s.z);
    $('#acts').innerHTML = '<button class="btn" id="nx">Дараах →</button>';
    $('#nx').onclick = () => { G.i++; showQ(); };
  };
}

// ---------- Төгсгөл ----------
async function finishGame() {
  if (G.done) return; G.done = true; stopTimer();
  const max = Math.max(1, G.max), dur = Math.round((Date.now() - G.t0) / 1000);
  app().innerHTML = '<div class="empty">Хадгалж байна…</div>'; const here = stay();
  const before = new Set(((S.qs && S.qs.learner === S.learner.id && S.qs.achievements) || []).filter((a) => a.got).map((a) => a.id));
  let r = null, errMsg = '';
  try { r = await saveQuiz({ learner_id: S.learner.id, quiz_type: G.type, level: G.lv, score: Math.min(G.score, max), max_score: Math.min(max, 100), duration_s: dur }); }
  catch (e) { errMsg = e.message === 'daily_done' ? 'Өнөөдрийн сорилыг аль хэдийн хийсэн байна.' : quizErr(e); }
  const stars = r ? r.stars : (G.score / max >= 0.9 ? 3 : G.score / max >= 0.7 ? 2 : G.score / max >= 0.4 ? 1 : 0);
  // Алдсан үгсийг карт давталтад нэмнэ (оноо, өдрийн зорилгод нөлөөлөхгүй)
  let missedN = 0;
  const missed = [...G.missed].filter((id) => Number.isInteger(id)).slice(0, 50);
  if (missed.length) { try { missedN = (await api('/api/cards/missed', { learner_id: S.learner.id, ids: missed })).added; } catch {} }
  const fresh = r && S.qs ? r.achievements.filter((a) => a.got && !before.has(a.id)) : [];
  if (r) S.qs = null;
  if (!here()) return;
  app().innerHTML = `<div class="card hero done">${mascot(S.learner.avatar, 120, stars ? 'happy' : 'sad')}<div style="font-size:44px">${starStr(stars)}</div>
    <h1>${stars === 3 ? 'Гайхалтай!' : stars === 2 ? 'Сайн байна!' : stars === 1 ? 'Болж байна!' : 'Дахин оролдоорой!'}</h1>
    <p class="sub">${gname(G.type)} · ${G.score}/${max} зөв${G.type === 'timed' ? ' · 60 секундэд' : ''}</p>
    ${r ? `<p><b>+${r.points} оноо</b></p>` : `<p class="msg e">${esc(errMsg)}</p>`}
    ${missedN ? `<p class="small">🔁 Алдсан ${missedN} үгийг <a href="#/cards">флэш карт</a>-ын давталтад нэмлээ.</p>` : ''}
    ${fresh.length ? `<div class="newach">🎉 Шинэ шагнал: ${fresh.map((a) => `<span class="pill on">${a.icon} ${esc(a.name)}</span>`).join(' ')}</div>` : ''}
    ${G.type === 'daily' ? '' : `<button class="btn" id="again">🔁 Дахин тоглох</button>`}<a class="btn ghost" href="${gHome()}" style="text-decoration:none">${G.fav ? '❤ Хадгалсан үгс' : gHome() === '#/write' ? '✍️ Ханз бичих' : '🎮 Тоглоомууд'}</a></div>`;
  const ag = $('#again'); if (ag) ag.onclick = () => startGame(G.type, G.fav);
}

// ---------- Миний ахиц ----------
async function viewProgress() {
  if (!(await needGames())) return;
  app().innerHTML = '<div class="empty">Ачаалж байна…</div>'; const here = stay();
  let c, q;
  try { [c, q] = await Promise.all([loadState(), loadSummary()]); } catch (e) { if (here()) errBox(e); return; }
  if (!here()) return;
  const got = q.achievements.filter((a) => a.got).length;
  app().innerHTML = `<a class="back" href="#/" data-back>← Буцах</a><h1>📈 Миний ахиц</h1><p class="sub">${esc(S.learner.nickname)}</p>
  <div class="stats">
    <div class="stat"><b>🔥 ${c.streak}</b><span>Дараалсан өдөр</span></div>
    <div class="stat"><b>${c.learned_total}</b><span>✅ Сурсан үг</span></div>
    <div class="stat"><b>${q.points_total}</b><span>⭐ Нийт оноо</span></div>
  </div>
  <div class="stats">
    <div class="stat"><b>${c.seen.length}</b><span>🃏 Үзсэн үг</span></div>
    <div class="stat"><b>${c.today.new_words}/${c.goal}</b><span>🆕 Өнөөдөр</span></div>
    <div class="stat"><b>${c.due_count}</b><span>🔁 Давтах</span></div>
  </div>
  ${weekChart(c)}
  <h2>🏅 Шагнал (${got}/${q.achievements.length})</h2>
  <div class="achs">${q.achievements.map((a) => `<div class="ach ${a.got ? 'got' : ''}"><span>${a.icon}</span><small>${esc(a.name)}</small></div>`).join('')}</div>
  <h2>🎮 Тоглоомууд</h2>
  <div class="card"><ul class="list">${[...GAMES, { id: 'daily', name: '📅 Өдрийн сорил' }].map((g) => { const b = q.by_type[g.id];
    return `<li><div class="grow"><b>${esc(g.name)}</b><div class="small">${b ? `${b.plays} удаа · шилдэг ${b.best_pct}%` : 'Тоглоогүй'}</div></div>${b ? starStr(b.best_stars) : ''}</li>`; }).join('')}</ul></div>`;
}
