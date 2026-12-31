// Үгийн гүүр — ханз бичих: «Ханз бичих» тоглоом (цээжээр) ба «Бичих дасгал» (үзэх → дагаж зурах → цээжээр).
// Зурлагын өгөгдөл, сан: strokes.js (UG_HZ). Дүнг games.js-ийн finishGame хадгална.
'use strict';
const WR = { hw: null, tok: null };
const WR_N = { write: 5, trace: 3 };

function viewWrite() {
  if (!hasApp() || !S.learner) { app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>✍️ Ханз бичих</h1>${lockBanner()}`; return; }
  const n = favIds().length;
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>✍️ Ханз бичих</h1><p class="sub">Хуруугаараа зурлага бүрийг дарааллаар нь зурна.</p>
  <div class="card"><b>Түвшин</b><div class="chips">${LEVELS.filter((l) => lvOpen(l.id)).map((l) => `<button class="chip ${fcLv() === l.id ? 'on' : ''}" data-glv="${l.id}">${l.name}</button>`).join('')}</div></div>
  <div class="card wrc"><div class="wrc-t"><span>🖌️</span><div><b>Бичих дасгал</b><p>Зурлагыг үзээд, дагаж зураад, эцэст нь цээжээр бичнэ. ${WR_N.trace} үг.</p></div></div>
    <div class="row"><a class="btn" href="#/play/trace">Эхлэх</a>${n ? '<a class="btn ghost" href="#/play/trace?src=fav">❤ Хадгалсан үгс</a>' : ''}</div></div>
  <div class="card wrc"><div class="wrc-t"><span>✍️</span><div><b>Ханз бичих тоглоом</b><p>Монгол утгыг хараад ханзыг цээжээр бичнэ. ${WR_N.write} үг, оноотой.</p></div></div>
    <div class="row"><a class="btn" href="#/play/write">Эхлэх</a>${n ? '<a class="btn ghost" href="#/play/write?src=fav">❤ Хадгалсан үгс</a>' : ''}</div></div>`;
  document.querySelectorAll('[data-glv]').forEach((b) => (b.onclick = () => { localStorage.ug_fc_lv = b.dataset.glv; document.querySelectorAll('[data-glv]').forEach((x) => x.classList.toggle('on', x === b)); }));
}

async function startWrite(type, pool) {
  const run = G.t0, live = () => G.t0 === run && G.type === type && route().parts[0] === 'play';
  // Зөвхөн ханзаас бүтсэн, 4 хүртэл ханзтай үг
  const cand = pickN(pool.filter((w) => { const c = [...w.h]; return c.length <= 4 && c.every((x) => UG_HZ.HAN.test(x)); }), 15);
  const got = []; let net = false;
    for (const w of cand) {
    if (got.length >= WR_N[type]) break;
    try { const ds = await Promise.all([...w.h].map((c) => UG_HZ.charData(c))); got.push({ w, strokes: ds.reduce((a, d) => a + d.strokes.length, 0) }); }
    catch (e) { if (e.message === 'slow' || e.message === 'lib' || (e.message !== 'nodata' && !navigator.onLine)) { net = true; break; } }
  }
  if (!live()) return;
  if (!got.length) {
    app().innerHTML = `<div class="empty">${cand.length ? 'Зурлагын мэдээлэл ачаалсангүй. Интернэт холболтоо шалгаад дахин оролдоно уу.' : 'Эдгээр үгэнд бичих дасгал тохирохгүй байна (4-өөс олон ханзтай).'}<br><button class="more" id="again">Дахин оролдох</button> <a class="more" href="${gHome()}">Буцах</a></div>`;
    $('#again').onclick = () => startGame(type, G.fav); return;
  }
  G.qs = got; G.max = got.length;
  showWrite();
}

const padSize = () => Math.max(190, Math.min(300, window.innerWidth - 72, Math.round(window.innerHeight * 0.38)));
function showWrite() {
  if (G.done) return;
  if (G.i >= G.qs.length) return finishGame();
  const q = G.qs[G.i], w = q.w, cs = [...w.h], tr = G.type === 'trace', sz = padSize();
  Object.assign(q, { ci: 0, miss: 0, peek: false });
  app().innerHTML = `${gbar()}<div class="card fc wr"><div class="front wr-f"><div class="fm">${esc(meanings(w, 2))}</div>
      <div class="wr-p"><span class="fhp">${esc(w.p)}</span><button class="ibtn" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button>
      <div class="wr-s">${cs.map((c, k) => `<span class="zh" data-ws="${k}">${tr ? c : ''}</span>`).join('')}</div></div></div>
    ${tr ? '<div class="wr-st"><i>1. Үзэх</i><i>2. Дагаж зурах</i><i>3. Цээжээр</i></div>' : ''}
    <div class="wr-pad" style="width:${sz}px;height:${sz}px">${UG_HZ.grid(sz)}<div id="wrP"></div></div>
    <div class="wr-m"><span id="wrM"></span></div><div id="back"></div></div><div id="acts"></div>`;
  prefetchAudio(w.id); play(w.id, 0, w.h);
  tr ? traceStep(0) : writeChar(false);
}
const wrMsg = (t, c = '') => { const m = $('#wrM'); if (m) { m.textContent = t; m.className = c; } };
// Зурах талбарт тухайн ханзыг шинээр байрлуулна
function mountChar(outline, shown) {
  const q = G.qs[G.i], ch = [...q.w.h][q.ci], el = $('#wrP'); if (!el) return null;
  if (WR.hw) { try { WR.hw.cancelQuiz(); } catch { /* эхлээгүй */ } }
  el.innerHTML = ''; const sz = el.parentNode.clientWidth;
  document.querySelectorAll('[data-ws]').forEach((s, k) => { s.classList.toggle('on', k === q.ci); s.classList.toggle('dn', k < q.ci); if (k < q.ci) s.textContent = [...q.w.h][k]; });
  WR.tok = {};
  return (WR.hw = window.HanziWriter.create(el, ch, { width: sz, height: sz, padding: 14, showOutline: outline, showCharacter: shown,
    strokeColor: '#2f6fe0', outlineColor: '#cfd6d3', highlightColor: '#e5484d', drawingColor: '#1f9d66', drawingWidth: 22, strokeAnimationSpeed: 1, delayBetweenStrokes: 220,
    charDataLoader: (c, ok, no) => { UG_HZ.charData(c).then(ok, no); } }));
}
function quizChar(hw, scored, done) {
  const q = G.qs[G.i], tok = WR.tok;
  hw.quiz({ leniency: 1.2, showHintAfterMisses: 3, highlightOnComplete: true,
    onMistake: (s) => { if (scored) q.miss++; wrMsg(s.mistakesOnStroke >= 3 ? 'Улаанаар гарсан зурлагыг дагаарай.' : 'Дахиад нэг оролдоорой.', 'bad'); },
    onCorrectStroke: (s) => wrMsg(s.strokesRemaining ? `${s.strokesRemaining} зурлага үлдлээ` : 'Болсон!', 'ok'),
    onComplete: () => setTimeout(() => { if (WR.tok === tok && $('#wrP')) done(); }, 750) });
}
function nextChar(go) { const q = G.qs[G.i]; q.ci++; if (q.ci < [...q.w.h].length) go(); else wordDone(); }

// Тоглоом: цээжээр
function writeChar(again) {
  const hw = mountChar(false, false); if (!hw) return;
  if (!again) wrMsg('Эхний зурлагаас нь эхлээрэй.');
  $('#acts').innerHTML = '<div class="row"><button class="btn ghost" id="wrSee">👀 Үзүүлээч</button><button class="btn ghost" id="wrRe">↺ Дахин</button></div>';
  quizChar(hw, true, () => nextChar(() => writeChar(false)));
  $('#wrRe').onclick = () => { wrMsg(''); writeChar(true); };
  $('#wrSee').onclick = () => seeChar(() => writeChar(true));
}
// Зурлагыг үзүүлнэ: энэ үгэнд оноо өгөхгүй
function seeChar(back) {
  const q = G.qs[G.i]; q.peek = true;
  const hw = mountChar(true, false), tok = WR.tok; wrMsg('Сайн хараарай, дараа нь өөрөө бичнэ.');
  $('#acts').innerHTML = '<button class="btn" id="wrGo">Өөрөө бичих</button>';
  $('#wrGo').onclick = () => { wrMsg(''); back(); };
  hw.animateCharacter({ onComplete: () => { if (WR.tok === tok) wrMsg('Одоо өөрөө бичээрэй.'); } });
}
// Дасгал: 0 үзэх, 1 дагаж зурах, 2 цээжээр
function traceStep(st) {
  document.querySelectorAll('.wr-st i').forEach((x, k) => { x.classList.toggle('on', k === st); x.classList.toggle('dn', k < st); });
  const hw = mountChar(st < 2, false); if (!hw) return;
  const slot = $('[data-ws].on'); slot.textContent = st === 2 ? '' : [...G.qs[G.i].w.h][G.qs[G.i].ci]; // цээжээр бичихэд хариулт харагдахгүй
  if (st === 0) {
    wrMsg('Зурлагын дарааллыг хараарай.');
    $('#acts').innerHTML = '<div class="row"><button class="btn ghost" id="wrRe">▶ Дахин үзэх</button><button class="btn" id="wrGo">Дагаж зурах</button></div>';
    $('#wrGo').onclick = () => traceStep(1); $('#wrRe').onclick = () => traceStep(0);
    hw.animateCharacter(); return;
  }
  wrMsg(st === 1 ? 'Саарал ханзан дээр дагаж зураарай.' : 'Одоо сүүдэргүйгээр бичээрэй.');
  $('#acts').innerHTML = `<div class="row"><button class="btn ghost" id="wrSee">${st === 1 ? '▶ Дахин үзэх' : '👀 Үзүүлээч'}</button><button class="btn ghost" id="wrRe">↺ Дахин</button></div>`;
  $('#wrRe').onclick = () => traceStep(st);
  $('#wrSee').onclick = () => (st === 1 ? traceStep(0) : seeChar(() => traceStep(2)));
  quizChar(hw, st === 2, () => (st === 1 ? traceStep(2) : nextChar(() => traceStep(0))));
}

function wordDone() {
  const q = G.qs[G.i], w = q.w, s = exampleWith(w);
  const ok = !q.peek && q.miss <= Math.max(1, Math.round(q.strokes * 0.2));
  if (ok) G.score++; else G.missed.add(w.id);
  WR.tok = null;
  document.querySelectorAll('[data-ws]').forEach((x, k) => { x.className = 'zh dn'; x.textContent = [...w.h][k]; });
  const st = $('.wr-st'); if (st) st.remove();
  $('.wr-pad').remove(); $('.wr-m').remove();
  const why = ok ? (q.miss ? `Алдаа: ${q.miss}` : 'Нэг ч алдаагүй бичлээ') : q.peek ? 'Үзэж бичсэн тул оноо өгөхгүй, давталтад нэмнэ' : `Алдаа: ${q.miss}. Давталтад нэмнэ`;
  $('#back').innerHTML = `<div class="verdict ${ok ? 'ok' : 'bad'}">${mascot(S.learner.avatar, 96, ok ? 'happy' : 'sad')}${ok ? '✔ Сайн бичлээ!' : 'Дахиад давтаарай'}</div><div class="small ansrow">${why} ${favBtn(w.id)}</div>
    ${s ? `<div class="ex" style="text-align:left"><div class="z zh">${esc(s.z)}</div><div class="zp">${esc(s.zp)}</div><div class="zm">${esc(s.zm)}</div></div>` : ''}`;
  play(w.id, 0, w.h);
  $('#acts').innerHTML = '<button class="btn" id="nx">Дараах →</button>';
  $('#nx').onclick = () => { G.i++; showWrite(); };
}
