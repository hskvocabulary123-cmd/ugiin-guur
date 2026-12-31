// Үгийн гүүр — флэш карт (3-р үе шат). app.js-ийн дараа ачаална.
'use strict';
const FC_TYPES = [
  ['mix', '🎲 Холимог'], ['A', 'Ханз → утга'], ['B', 'Утга → ханз'], ['C', 'Пиньинь → ханз'], ['D', '🔊 Сонсоод таах'], ['E', 'Өгүүлбэр нөхөх'],
];
const FC = { st: null, q: [], i: 0, pending: [], sent: 0, right: 0, wrong: 0, points: 0, newCount: 0, card: null, flipped: false, picked: null, busy: false };
S.cs = null; // сүүлийн cards/state

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fcLv = () => { const v = localStorage.ug_fc_lv, o = openLevels(); return o.includes(v) ? v : (o[0] || '1'); };
const fcType = () => localStorage.ug_fc_type || 'mix';

async function loadState() {
  S.cs = await api('/api/cards/state?learner_id=' + S.learner.id);
  S.cs.learner = S.learner.id;
  return S.cs;
}

// ---------- Нүүр хуудасны өнөөдрийн хэсэг ----------
function homeToday() {
  const c = S.cs && S.cs.learner === S.learner.id ? S.cs : null;
  const g = (c && c.goal) || S.learner.daily_goal || 10;
  const nw = c ? c.today.new_words : 0;
  const pct = Math.min(100, Math.round((nw / g) * 100));
  const done = c && c.due_count + Math.max(0, g - nw) === 0;
  return `<div class="today">
    <div class="td-top"><div class="ring" style="--p:${pct}"><b>${nw}</b><small>/ ${g}</small></div>
      <div class="td-t"><b>${c && nw >= g ? 'Өнөөдрийн зорилго биеллээ!' : 'Өнөөдрийн хичээл'}</b>
      <span>${c ? (c.due_count ? `Давтах ${c.due_count} үг хүлээж байна` : nw >= g ? 'Маргааш үргэлжлүүлээрэй' : `Шинэ ${g - nw} үг үлдлээ`) : 'Ачаалж байна…'}</span></div></div>
    <a class="td-go" href="#/cards">${done ? 'Нэмэлт үг давтах' : 'Эхлэх'}</a>
    <div class="td-st"><span><b>🔥 ${c ? c.streak : '–'}</b>өдөр дараалан</span><span><b>${c ? c.learned_total : '–'}</b>сурсан үг</span><span><b>${c ? c.points_total : '–'}</b>оноо</span></div></div>`;
}
async function refreshToday() {
  try { await loadState(); } catch { return; }
  const el = document.querySelector('.today');
  if (!el || route().parts[0]) return;
  const say = document.getElementById('mcSay'); if (say) say.textContent = mascotLine(0);
  const tmp = document.createElement('div'); tmp.innerHTML = homeToday();
  el.replaceWith(...tmp.children);
  planRefresh();
  const lv = document.getElementById('lvls'); if (lv) lv.innerHTML = levelTiles();
}

// ---------- Эхлэх дэлгэц ----------
async function viewCards() {
  if (!S.me) { location.hash = '#/'; return; }
  FC.card = null;
  const saving = FC.pending.length ? flush() : FC.saving;
  if (!hasApp() || !S.learner) { app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>Флэш карт</h1>${lockBanner()}`; return; }
  app().innerHTML = '<div class="empty">Ачаалж байна…</div>'; const here = stay();
  try { await saving; await loadState(); } catch (e) { if (here()) errBox(e); return; }
  if (!here()) return;
  const c = S.cs, g = c.goal, nw = c.today.new_words;
  const left = Math.max(0, g - nw);
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>🃏 Флэш карт</h1><p class="sub">${esc(S.learner.nickname)} · 🔥 ${c.streak} өдөр дараалан</p>
  <div class="stats">
    <div class="stat"><b>${nw}/${g}</b><span>🆕 Өнөөдөр шинэ</span></div>
    <div class="stat"><b>${c.due_count}</b><span>🔁 Давтах</span></div>
    <div class="stat"><b>${c.learned_total}</b><span>✅ Сурсан</span></div>
  </div>
  <div class="card"><b>Шинэ үгийн түвшин</b>
    <div class="chips">${LEVELS.filter((l) => lvOpen(l.id)).map((l) => `<button class="chip ${fcLv() === l.id ? 'on' : ''}" data-fclv="${l.id}">${l.name}</button>`).join('')}</div>
    <b style="display:block;margin-top:12px">Картын төрөл</b>
    <div class="chips" style="flex-wrap:wrap">${FC_TYPES.map(([k, n]) => `<button class="chip ${fcType() === k ? 'on' : ''}" data-fct="${k}">${n}</button>`).join('')}</div>
    <button class="btn" id="go">${c.due_count || left ? `▶ Эхлэх: ${[c.due_count ? `${Math.min(c.due_count, 30)} үг давтах` : '', left ? `${left} шинэ үг` : ''].filter(Boolean).join(', ')}` : '➕ 5 нэмэлт шинэ үг'}</button>
    ${c.due_count || left ? '<button class="btn ghost" id="go5">➕ Зөвхөн 5 шинэ үг</button>' : ''}
  </div>
  ${planRow()}
  ${favRow()}
  ${weekChart(c)}
  <p class="small">«Мэднэ» гэвэл үг улам урт хугацааны дараа дахин гарна (1 → 3 → 7 → … хоног). «Мэдэхгүй» гэвэл 10 минутын дараа дахин гарна. 7+ хоногийн зайтай болсон үгийг «сурсан» гэж тооцно.</p>`;
  document.querySelectorAll('[data-fclv]').forEach((b) => (b.onclick = () => { localStorage.ug_fc_lv = b.dataset.fclv; document.querySelectorAll('[data-fclv]').forEach((x) => x.classList.toggle('on', x === b)); }));
  document.querySelectorAll('[data-fct]').forEach((b) => (b.onclick = () => { localStorage.ug_fc_type = b.dataset.fct; document.querySelectorAll('[data-fct]').forEach((x) => x.classList.toggle('on', x === b)); }));
  $('#go').onclick = () => startSession(c.due_count || left ? left : 5, true);
  const g5 = $('#go5'); if (g5) g5.onclick = () => startSession(5, false);
}

function weekChart(c) {
  const days = [];
  for (let k = 6; k >= 0; k--) { const d = ubDateClient(Date.now() - k * 86400e3); const r = c.week.find((x) => x.date === d); days.push({ d, n: r ? r.reviews : 0 }); }
  const mx = Math.max(10, ...days.map((x) => x.n));
  const wd = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя'];
  return `<div class="card"><b>Сүүлийн 7 хоног</b><div class="week">${days.map((x) => `<div><i style="height:${Math.round((x.n / mx) * 70) + 2}px" title="${x.n}"></i><span>${wd[new Date(x.d + 'T00:00:00Z').getUTCDay()]}</span><small>${x.n || ''}</small></div>`).join('')}</div></div>`;
}
const ubDateClient = (ms) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);

// ---------- Хичээл эхлүүлэх ----------
async function startSession(newN, withDue) {
  app().innerHTML = '<div class="empty">Үгс бэлдэж байна…</div>'; const here = stay();
  const c = S.cs;
  const due = withDue ? c.due.slice(0, 30) : [];
  try {
    const need = new Set([fcLv(), ...due.map((id) => (lvOfId(id) || {}).id).filter((x) => x && lvOpen(x))]);
    for (const l of need) await loadLevel(l);
  } catch (e) { if (here()) errBox(e); return; }
  if (!here()) return;
  const seen = new Set(c.seen);
  const fresh = (S.byLevel[fcLv()] || []).filter((r) => !r.x && !seen.has(r.id)).slice(0, newN).map((r) => r.id);
  const items = [...due.map((id) => ({ id, isNew: false })), ...fresh.map((id) => ({ id, isNew: true }))].filter((x) => S.words.has(x.id));
  if (!items.length) { app().innerHTML = `<div class="empty">🎉 Энэ түвшний бүх үгийг үзсэн байна. Өөр түвшин сонгоно уу.<br><a class="more" href="#/cards">Буцах</a></div>`; return; }
  // давтах ба шинэ үгийг холино
  const r = items.filter((x) => !x.isNew), n = items.filter((x) => x.isNew), q = [];
  while (r.length || n.length) { if (r.length) q.push(r.shift()); if (r.length) q.push(r.shift()); if (n.length) q.push(n.shift()); }
  Object.assign(FC, { q: q.map((x) => ({ ...x, type: pickType(S.words.get(x.id)), again: false })), i: 0, right: 0, wrong: 0, points: 0, newCount: fresh.length, busy: false, fav: false });
  showCard();
}

const exampleWith = (w) => w.s.find((s) => s.z && s.z.includes(w.h) && s.zm);
function pickType(w, avoidMc) {
  let t = fcType();
  const ok = (x) => (x === 'D' ? 'speechSynthesis' in window : x === 'E' ? !!exampleWith(w) : true);
  if (t === 'mix') { const opts = ['A', 'A', 'B', 'C', 'D', 'E'].filter(ok); t = opts[Math.floor(Math.random() * opts.length)]; }
  if (!ok(t)) t = 'A';
  if (avoidMc && 'CDE'.includes(t)) t = 'A';
  return t;
}
// Буруу сонголт: утга, дуудлага, ханз нь зөв хариулттай (мөн бие биетэйгээ) давхцахгүй байх ёстой, эс бөгөөс хоёр хариулт зөв болчихно
function distractors(w, n = 3) {
  const lv = lvOfId(w.id), pool = shuffle((S.byLevel[lv ? lv.id : '1'] || []).map((r) => S.words.get(r.id)).filter((x) => x && x.id !== w.id));
  const out = [], keys = new Set(mnKeys(w)), len = [...w.h].length;
  const clash = (x) => [w, ...out].some((o) => o.h === x.h || o.p === x.p) || mnKeys(x).some((k) => keys.has(k));
  for (const same of [true, false]) for (const x of pool) {
    if (out.length === n) return out;
    if ((same && [...x.h].length !== len) || clash(x)) continue;
    out.push(x); mnKeys(x).forEach((k) => keys.add(k));
  }
  return out;
}
const meanings = (w, k = 2) => w.s.slice(0, k).map((s) => s.mn).filter(Boolean).join('; ');

function progressBar() {
  const t = FC.q.length, d = FC.i;
  return `<div class="row" style="margin-bottom:10px"><a class="back" ${FC.fav ? 'href="#/fav"' : 'href="#/cards" onclick="event.preventDefault();render()"'} style="flex:none;margin:0;font-size:22px;padding:4px 10px" aria-label="Гарах">✕</a>
    <div class="bar" style="margin:0"><i style="width:${Math.round((d / t) * 100)}%"></i></div><span class="small" style="flex:none">${d}/${t}</span></div>`;
}

function showCard() {
  if (FC.i >= FC.q.length) return finish();
  const it = FC.q[FC.i], w = S.words.get(it.id);
  FC.card = { it, w }; FC.flipped = false; FC.picked = null;
  const tag = `<span class="badge b${lvCls(w.lv)}" style="margin:0">${lvName(w.lv)}</span>${it.isNew ? ' <span class="pill on">Шинэ</span>' : ''}`;
  let front = '', opts = null;
  if (it.type === 'A') front = `<div class="fh zh${zLen(w.h)}">${esc(w.h)}</div><div class="fhp">${esc(w.p)}</div><button class="ibtn" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button>`;
  else if (it.type === 'B') front = `<div class="fm">${esc(meanings(w))}</div><div class="small">${esc(w.s.map((s) => POS[s.pos] || s.pos).filter((v, i, a) => a.indexOf(v) === i).join(', '))}</div>`;
  else if (it.type === 'C') { front = `<div class="fp">${esc(w.p)}</div><div class="small">Аль ханз вэ?</div>`; opts = shuffle([w, ...distractors(w)]); }
  else if (it.type === 'D') { front = `<button class="ibtn big" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button><div class="small">Сонсоод зөв ханзыг сонго</div>`; opts = shuffle([w, ...distractors(w)]); }
  else if (it.type === 'E') { const s = exampleWith(w); front = blankHtml(w, s); opts = shuffle([w, ...distractors(w)]); }
  FC.opts = opts;
  app().innerHTML = `${progressBar()}<div class="pyrow">${pyBtn()}</div><div class="card fc">${tag}<div class="front">${front}</div>
    ${opts ? `<div class="opts">${opts.map((o, k) => `<button class="opt zh" data-opt="${k}">${it.type === 'C' ? `<span class="pz${zLen(o.h)}"><span class="py" data-pyr="${esc(o.p)}">&nbsp;</span><span class="hz">${esc(o.h)}</span></span>` : pzH(o.h, o.p)}</button>`).join('')}</div>` : ''}
    <div id="back"></div></div><div id="acts">${opts ? '' : '<button class="btn" id="flip">Хариултыг харах</button>'}</div>`;
  prefetchAudio(w.id);
  if (FC.q[FC.i + 1]) prefetchAudio(FC.q[FC.i + 1].id);
  if (it.type === 'D') setTimeout(() => play(w.id, 0, w.h), 250);
  const f = $('#flip'); if (f) f.onclick = flip;
  document.querySelectorAll('[data-opt]').forEach((b) => (b.onclick = () => pick(+b.dataset.opt)));
}

function backHtml(w) {
  const s = w.s[0] || {};
  return `<div class="backside"><div class="bh"><span class="zh">${esc(w.h)}</span> <span class="p">${esc(w.p)}</span>
    <button class="ibtn" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button>${favBtn(w.id)}</div>
    ${w.s.slice(0, 3).map((x) => `<div><span class="pos"><span class="zh">${esc(x.pos)}</span> ${esc(POS[x.pos] || '')}</span> <b>${esc(x.mn)}</b></div>`).join('')}
    ${s.z ? `<div class="ex"><div class="row" style="align-items:flex-start"><div class="z zh">${esc(s.z)}</div><button class="ibtn" style="flex:none" data-say="${esc(s.z)}" data-aid="${w.id}" data-ao="${s.o}" aria-label="Сонсох">🔊</button></div><div class="zp">${esc(s.zp)}</div><div class="zm">${esc(s.zm)}</div></div>` : ''}</div>`;
}
function flip() {
  if (FC.flipped) return;
  FC.flipped = true;
  $('#back').innerHTML = backHtml(FC.card.w);
  if (FC.card.it.type === 'B') play(FC.card.w.id, 0, FC.card.w.h);
  $('#acts').innerHTML = `<div class="grades"><button class="g0" data-g="0">😕<br>Мэдэхгүй</button><button class="g1" data-g="1">🤔<br>Дахин давтах</button><button class="g2" data-g="2">😀<br>Мэднэ</button></div>`;
  document.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => grade(+b.dataset.g)));
}
function pick(k) {
  if (FC.picked !== null) return;
  FC.picked = k;
  const ok = FC.opts[k].id === FC.card.w.id;
  document.querySelectorAll('[data-opt]').forEach((b) => { const o = FC.opts[+b.dataset.opt]; if (o.id === FC.card.w.id) b.classList.add('ok'); else if (+b.dataset.opt === k) b.classList.add('bad'); b.disabled = true; });
  // «Pinyin → ханз» асуултад хариулсны дараа pinyin-ийг ил гаргана
  document.querySelectorAll('[data-pyr]').forEach((x) => { x.textContent = x.dataset.pyr; });
  FC.flipped = true;
  $('#back').innerHTML = `<div class="verdict ${ok ? 'ok' : 'bad'}">${mascot(S.learner.avatar, 64, ok ? 'happy' : 'sad')}${ok ? '✔ Зөв!' : '✘ Буруу'}</div>` + backHtml(FC.card.w);
  if (FC.card.it.type !== 'D') play(FC.card.w.id, 0, FC.card.w.h);
  $('#acts').innerHTML = `<button class="btn" id="nx">Дараах →</button>`;
  $('#nx').onclick = () => grade(ok ? 2 : 0);
}

function grade(g) {
  if (FC.busy) return;
  const { it } = FC.card;
  if (!it.again) {
    // Хадгалсан үгийн чөлөөт давталт: цаг нь болоогүй үгийн давтах хуваарийг урагшлуулахгүй, мэдэхгүй бол л өнөөдрийн давталтад оруулна
    if (!it.free) { FC.pending.push({ vocab_id: it.id, grade: g }); fcKeep(); FC.points += [2, 5, 10][g]; }
    else if (g === 0) api('/api/cards/missed', { learner_id: S.learner.id, ids: [it.id] }).catch(() => {});
    g === 0 ? FC.wrong++ : FC.right++;
  }
  // мэдэхгүй/дахин давтах үгийг энэ хичээлийн төгсгөлд нэг удаа дахин асууна
  if (g < 2 && !it.again) FC.q.push({ ...it, again: true, type: pickType(FC.card.w, true) });
  FC.i++;
  if (FC.pending.length >= 5) flush();
  showCard();
}
// keep: апп хаагдаж, дэвсгэрт шилжих үед ч хүсэлт дуусна
const fcKey = () => 'ug_fc_p_' + S.learner.id;
// Илгээж амжаагүй хариуг утсанд хадгална: интернэтгүй байхад апп хаагдсан ч дараа нь илгээгдэнэ
function fcKeep() { try { FC.pending.length ? (localStorage[fcKey()] = JSON.stringify(FC.pending)) : delete localStorage[fcKey()]; } catch { /* дүүрсэн */ } }
function fcRestore() {
  if (!S.learner || FC.pending.length) return;
  try { const a = JSON.parse(localStorage[fcKey()] || '[]'); if (Array.isArray(a) && a.length) { FC.pending = a.filter((x) => Number.isInteger(x.vocab_id)); flush(); } } catch { delete localStorage[fcKey()]; }
}
function flush(keep) { return (FC.saving = flushNow(keep)); }
async function flushNow(keep) {
  if (!FC.pending.length) return true;
  const batch = FC.pending.splice(0, 50); if (keep) fcKeep();
  try { const r = await api('/api/cards/review', { learner_id: S.learner.id, results: batch }, keep); FC.last = r; fcKeep(); return true; }
  catch (e) { FC.pending.unshift(...batch); fcKeep(); toast('Хадгалж чадсангүй: ' + tmsg(e)); return false; }
}

async function finish() {
  app().innerHTML = '<div class="empty">Хадгалж байна…</div>'; const here = stay();
  FC.busy = true;
  let ok = true;
  while (FC.pending.length && ok) ok = await flush();
  FC.busy = false; if (!here()) return;
  const tot = FC.right + FC.wrong, pct = tot ? FC.right / tot : 0;
  const stars = pct >= 0.9 ? 3 : pct >= 0.6 ? 2 : 1;
  const t = FC.last && FC.last.today, g = (S.cs && S.cs.goal) || 10;
  app().innerHTML = `<div class="card hero done">${mascot(S.learner.avatar, 120, 'happy')}<div style="font-size:44px">${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
    <h1>${pct >= 0.9 ? 'Гайхалтай!' : pct >= 0.6 ? 'Сайн байна!' : 'Сайн хичээлээ!'}</h1>
    <p class="sub">${tot} карт · ${FC.right} мэдсэн · ${FC.wrong} мэдээгүй · +${FC.points} оноо</p>
    ${t ? `<p>🔥 ${FC.last.streak} өдөр дараалан · Өнөөдөр шинэ үг ${t.new_words}/${g}${t.new_words >= g ? ' 🎉' : ''}</p>` : ''}
    ${ok ? '' : `<p class="msg e">Зарим хариу серверт хүрсэнгүй. Утсанд тань хадгалсан, холбогдмогц илгээнэ. <button class="btn sm" id="retry">Дахин хадгалах</button></p>`}
    ${FC.fav ? '<button class="btn" id="favmore">🔁 Хадгалсан үгсээ үргэлжлүүлэх</button><a class="btn ghost" href="#/fav" style="text-decoration:none">❤ Хадгалсан үгс</a>' : '<button class="btn" id="more5">➕ Дахиад 5 шинэ үг</button>'}<a class="btn ghost" href="#/" style="text-decoration:none">🏠 Нүүр</a></div>`;
  const fm = $('#favmore'); if (fm) fm.onclick = startFavCards;
  const m5 = $('#more5'); if (m5) m5.onclick = async () => { try { await loadState(); } catch {} startSession(5, false); };
  const rt = $('#retry'); if (rt) rt.onclick = finish;
}

// Компьютерийн гар: Space = харах, 1/2/3 = Мэдэхгүй/Дахин/Мэднэ, Enter = дараах
document.addEventListener('keydown', (e) => {
  if (route().parts[0] !== 'cards' || !FC.card || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === ' ' && $('#flip')) { e.preventDefault(); flip(); }
  else if (FC.flipped && ['1', '2', '3'].includes(e.key) && $('[data-g]')) grade(+e.key - 1);
  else if (e.key === 'Enter' && $('#nx')) $('#nx').click();
  else if (!FC.flipped && FC.opts && ['1', '2', '3', '4'].includes(e.key)) pick(+e.key - 1);
});
// Утсаа түгжих, өөр апп руу шилжих, хаахад хадгалаагүй хариу алдагдахгүй
document.addEventListener('visibilitychange', () => { if (document.hidden && S.me && S.learner && FC.pending.length) flush(true); });
window.addEventListener('hashchange', () => { if (FC.pending.length && route().parts[0] !== 'cards') flush(); });
