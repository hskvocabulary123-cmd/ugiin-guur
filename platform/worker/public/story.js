// Үгийн гүүр — богино түүх: унших, сонсох, үг дээр дарж утгыг харах. Өгөгдөл: /exam/<түвшин>-s0.json (жагсаалт), -s<n>.json, .bin (мөр бүрийн дуу).
// Түүх: { ico,t,p,m, l:[{t:[хэрчсэн үг…],p,m}], g:{үг:[пиньинь,утга,vocab id|0]}, q:[{z,m,o:[[ханз,пиньинь]],k}] }
'use strict';
const ST = { idx: new Map(), d: null, id: '', i: 0, tok: null, py: true, mn: false, lv: null };
const ST_LV = ['1', '2', '3', '4', '5', '6'];
const stKey = () => 'ug_story_' + S.learner.id;
const stDone = () => { try { return JSON.parse(localStorage[stKey()] || '{}'); } catch { return {}; } };
const stBtn = () => { const b = $('#stPlay'); if (b) b.textContent = ST.tok ? '⏸ Зогсоох' : ST.i > 0 ? '▶ Үргэлжлүүлж сонсох' : '▶ Бүгдийг сонсох'; };
function storyStop() {
  if (ST.tok) { ST.tok = null; player.pause(); }
  document.querySelectorAll('.stpop').forEach((x) => x.remove()); document.querySelectorAll('.stl.on').forEach((x) => x.classList.remove('on')); stBtn();
}
// ---------- Өнөөдрийн түүх ----------
// Сонгосон түвшний уншаагүй эхний түүх. Нэг өдөр нэг түүх: уншсаны дараа ч маргааш хүртэл солигдохгүй.
async function stLoad(lvs) { for (const l of lvs) if (!ST.idx.has(l)) ST.idx.set(l, (await api(`/exam/${l}-s0.json?v=3`)).s); }
async function stToday() {
  const open = ST_LV.filter(lvOpen); if (!open.length) return null;
  const own = open.includes(fcLv()) ? fcLv() : open[0], day = ubDateClient(Date.now()), key = 'ug_st_day_' + S.learner.id, done = stDone();
  let c = null; try { c = JSON.parse(localStorage[key] || 'null'); } catch { /* эвдэрсэн бол шинээр сонгоно */ }
  // Түвшингээ сольсон бол дахин сонгоно, харин өнөөдрийнхөө түүхийг уншчихсан бол хэвээр
  if (!c || c.day !== day || !open.includes(c.lv) || (c.own !== own && done[c.lv + '-' + c.n] == null)) c = null;
  // Өөрийн түвшин, дараа нь дээд, эцэст нь доод түвшнээс уншаагүйг хайна
  const order = c ? [c.lv] : [own, ...open.filter((l) => +l > +own), ...open.filter((l) => +l < +own).reverse()]; let x = null, lv = own, again = false;
  for (lv of order) { await stLoad([lv]); x = ST.idx.get(lv).find((y) => (c ? y.n === c.n : done[lv + '-' + y.n] == null)); if (x) break; }
  if (!x) { lv = own; await stLoad([lv]); const L = ST.idx.get(lv); x = L[Math.floor((Date.now() + 288e5) / 864e5) % L.length]; again = true; }
  if (!c) { c = { day, own, lv, n: x.n, again }; try { localStorage[key] = JSON.stringify(c); } catch { /* дүүрсэн бол алгасна */ } }
  return { ...x, lv, k: lv + '-' + x.n, again: c.again, ok: done[lv + '-' + x.n] };
}
const stSlot = () => (hasApp() && S.learner && ST_LV.some(lvOpen) ? '<div id="stDay"></div>' : '');
async function stDayFill() {
  let x; try { x = await stToday(); } catch { return; } // ачаалагдаагүй бол карт гарахгүй, бусад хэсэг хэвийн ажиллана
  const el = document.getElementById('stDay'); if (!el || !x) return;
  const read = x.ok != null && !x.again;
  el.innerHTML = `<a class="card favrow stday" href="#/story/${x.k}"><span class="fr-h">${x.ico}</span><span class="fr-t"><small class="std-l">${x.again ? 'Өнөөдөр дахин унших түүх' : 'Өнөөдрийн түүх'} · HSK ${x.lv}</small><b class="zh st-n">${esc(x.t)}</b><small>${esc(x.m)} · ${read ? 'Уншсан. Маргааш шинэ түүх гарна' : x.c + ' ханз'}</small></span>${read ? `<b class="st-ok">✓ ${x.ok}/3</b>` : '<span class="arr">›</span>'}</a>`;
}
async function viewStory(parts) {
  storyStop();
  if (!hasApp() || !S.learner) { app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>📖 Богино түүх</h1>${lockBanner()}`; return; }
  const open = ST_LV.filter(lvOpen);
  if (!open.length) { app().innerHTML = '<a class="back" href="#/games">← Дасгал</a><h1>📖 Богино түүх</h1><div class="empty">Түүхүүд HSK 1–6 түвшний үгээр бичигдсэн. HSK 1–4 эсвэл HSK 5–6 номоо бүртгүүлэхэд нээгдэнэ.<br><a class="more" href="#/library">Ном үзэх</a></div>'; return; }
  app().innerHTML = '<div class="empty">Ачаалж байна…</div>'; const here = location.hash;
  try {
    const m = /^([1-6])-(\d+)$/.exec(parts[1] || '');
    if (m && open.includes(m[1])) { const d = await api(`/exam/${m[1]}-s${m[2]}.json?v=3`); if (location.hash === here) stRead(d, m[1], +m[2]); return; }
    await stLoad(open);
  } catch (e) { if (location.hash !== here) return; app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button></div>`; $('#retry').onclick = () => viewStory(parts); return; }
  if (location.hash !== here) return;
  if (!open.includes(ST.lv)) ST.lv = open.includes(fcLv()) ? fcLv() : open[0];
  const done = stDone();
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>📖 Богино түүх</h1><p class="sub">Түвшнийхээ үгээр бичсэн түүхийг уншиж, сонсоорой. Мэдэхгүй үг дээрээ дарахад утга нь гарна.</p>
  ${stSlot()}
  <div class="chips stlv">${open.map((l) => `<button class="chip ${ST.lv === l ? 'on' : ''}" data-stl="${l}">HSK ${l}</button>`).join('')}</div>
  ${ST.idx.get(ST.lv).map((x) => { const k = ST.lv + '-' + x.n; return `<a class="card favrow" href="#/story/${k}"><span class="fr-h">${x.ico}</span><span class="fr-t"><b class="zh st-n">${esc(x.t)}</b><small>${esc(x.m)} · ${x.c} ханз</small></span>${done[k] != null ? `<b class="st-ok">✓ ${done[k]}/3</b>` : '<span class="arr">›</span>'}</a>`; }).join('')}`;
  stDayFill();
  document.querySelectorAll('[data-stl]').forEach((b) => (b.onclick = () => { ST.lv = b.dataset.stl; viewStory(['story']); }));
}
// ---------- Унших ----------
function stRead(d, lv, n) {
  Object.assign(ST, { d, lv, id: `${lv}-s${n}`, n, i: 0, ans: [], t0: Date.now(), sent: false, py: localStorage.ug_st_py ? localStorage.ug_st_py === '1' : +lv < 3 });
  app().innerHTML = `<a class="back" href="#/story">← Буцах</a><h1 class="st-h">${d.ico} <span class="zh">${esc(d.t)}</span></h1><p class="sub">${esc(d.p)} · ${esc(d.m)}</p>
  <div class="st-bar"><button class="btn" id="stPlay"></button><div class="row"><button class="chip" id="stPy">Пиньинь</button><button class="chip" id="stMn">Орчуулга</button></div></div>
  <div class="card st-t" id="stT">${d.l.map((l, i) => `<div class="stl" data-i="${i}"><button class="ibtn" data-stp="${i}" aria-label="Энэ өгүүлбэрийг сонсох">🔊</button><div><p class="zh">${l.t.map((w) => (d.g[w] ? `<span class="stw" role="button" tabindex="0" data-stw="${esc(w)}">${esc(w)}</span>` : esc(w))).join('')}</p><p class="expy">${esc(l.p)}</p><p class="stm">${esc(l.m)}</p></div></div>`).join('')}</div>
  <h2>Ойлгосон уу?</h2><div id="stQ">${d.q.map((q, i) => `<div class="card cf-q" data-q="${i}"><b class="zh st-q">${esc(q.z[0])}</b><div class="expy">${esc(q.z[1])}</div><p class="stm">${esc(q.m)}</p><div class="opts one">${q.o.map((o, k) => `<button class="opt txt" data-sto="${k}"><span class="zh">${esc(o[0])}</span> <span class="expy">${esc(o[1])}</span></button>`).join('')}</div></div>`).join('')}</div><div id="stE"></div>`;
  app().scrollTop = 0;
  const show = () => { app().querySelectorAll('.stl,.cf-q').forEach((x) => { x.classList.toggle('nop', !ST.py); x.classList.toggle('nom', !ST.mn); }); $('#stPy').classList.toggle('on', ST.py); $('#stMn').classList.toggle('on', ST.mn); $('#stPy').setAttribute('aria-pressed', ST.py); $('#stMn').setAttribute('aria-pressed', ST.mn); };
  ST.mn = false; show(); stBtn();
  $('#stPy').onclick = () => { ST.py = !ST.py; localStorage.ug_st_py = ST.py ? '1' : '0'; show(); }; $('#stMn').onclick = () => { ST.mn = !ST.mn; show(); };
  $('#stPlay').onclick = () => (ST.tok ? storyStop() : stPlay(ST.i, true));
  document.querySelectorAll('[data-stp]').forEach((b) => (b.onclick = () => stPlay(+b.dataset.stp, false)));
  document.querySelectorAll('[data-stw]').forEach((b) => { b.onclick = () => stPop(b); b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stPop(b); } }; });
  document.querySelectorAll('[data-sto]').forEach((b) => (b.onclick = () => stPick(+b.closest('[data-q]').dataset.q, +b.dataset.sto)));
}
async function stPlay(i, all) {
  storyStop(); const tok = (ST.tok = {}), id = ST.id; ST.all = all; stBtn();
  // iOS: дарсан агшинд нь тоглуулагчийг нээнэ
  player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='; player.play().catch(() => {});
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  try {
    const m = await exClips(id);
    for (let k = i; k < ST.d.l.length; k++) {
      if (ST.tok !== tok) return;
      if (all) ST.i = k;
      document.querySelectorAll('.stl').forEach((x) => x.classList.toggle('on', +x.dataset.i === k));
      if (all) document.querySelector(`.stl[data-i="${k}"]`).scrollIntoView({ block: 'center', behavior: 'smooth' });
      await new Promise((ok, no) => { player.onended = ok; player.onerror = () => no(new Error('server')); player.pause(); player.src = m.get(k + 1); player.play().catch((e) => { if (ST.tok === tok) no(e); }); });
      if (!all) break;
      await new Promise((r) => setTimeout(r, 350));
    }
    if (ST.tok === tok) { if (all) ST.i = 0; storyStop(); }
  } catch (e) { if (ST.tok === tok) { storyStop(); toast(e.name === 'NotAllowedError' ? 'Дуу эхэлсэнгүй. Дахин дарна уу.' : tmsg(e)); } } finally { if (!ST.tok || ST.tok === tok) player.onended = player.onerror = null; }
}
// ---------- Үгийн утга ----------
function stPop(el) {
  if (ST.tok) storyStop(); document.querySelectorAll('.stpop').forEach((x) => x.remove()); document.querySelectorAll('.stw.on').forEach((x) => x.classList.remove('on'));
  const w = el.dataset.stw, [p, m, id] = ST.d.g[w]; el.classList.add('on');
  document.body.insertAdjacentHTML('beforeend', `<div class="stpop" role="dialog" aria-label="${esc(w)}"><div class="row"><b class="zh">${esc(w)}</b><span class="p">${esc(p)}</span>${cfSay(w, p)}<button class="ibtn" id="stX" aria-label="Хаах">✕</button></div><p>${esc(m)}</p>${id ? `<a class="more" href="#/word/${id}">Жишээ, зурлагыг харах</a>` : ''}</div>`);
  $('#stX').onclick = () => { document.querySelectorAll('.stpop').forEach((x) => x.remove()); el.classList.remove('on'); };
}
// ---------- Асуулт ----------
async function stPick(q, k) {
  if (ST.ans[q] != null) return; ST.ans[q] = k; const x = ST.d.q[q], n = ST.d.q.length;
  document.querySelectorAll(`[data-q="${q}"] [data-sto]`).forEach((b) => { b.disabled = true; if (+b.dataset.sto === x.k) b.classList.add('ok'); else if (+b.dataset.sto === k) b.classList.add('bad'); });
  if (ST.sent || ST.ans.filter((a) => a != null).length < n) return; ST.sent = true;
  const ok = ST.d.q.filter((y, i) => y.k === ST.ans[i]).length, key = `${ST.lv}-${ST.n}`, d = stDone(); d[key] = Math.max(d[key] || 0, ok); try { localStorage[stKey()] = JSON.stringify(d); } catch { /* дүүрсэн бол алгасна */ }
  const L = ST.idx.get(ST.lv), nx = L ? L.find((y) => y.n === ST.n + 1) : null;
  $('#stE').innerHTML = `<div class="card hero done">${mascot(S.learner.avatar, 100, ok >= 2 ? 'happy' : 'sad')}<h1>${ok}/${n} зөв</h1><p class="small" id="stP">${ok === n ? 'Түүхийг бүрэн ойлгожээ!' : 'Түүхээ дахин нэг уншаад үзээрэй.'}</p></div>${nx ? `<a class="btn" href="#/story/${ST.lv}-${nx.n}" style="text-align:center;text-decoration:none">Дараагийн түүх: ${esc(nx.m)}</a>` : ''}<a class="btn ghost" href="#/story" style="text-align:center;text-decoration:none">Бүх түүх</a>`;
  $('#stE').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  try { const r = await saveQuiz({ learner_id: S.learner.id, quiz_type: 'story', level: ST.lv, score: ok, max_score: n, duration_s: Math.min(3600, Math.round((Date.now() - ST.t0) / 1000)) }); S.qs = null; const e = $('#stP'); if (e) e.innerHTML += `<br><b>+${r.points} оноо</b>`; } catch (e) { const el = $('#stP'); if (el) el.innerHTML += `<br>${esc(quizErr(e))}`; }
}
