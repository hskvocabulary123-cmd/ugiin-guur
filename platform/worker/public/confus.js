// Үгийн гүүр — андуурдаг үгс: ялгаа, жишээ, дасгал. Өгөгдөл: /exam/<түвшин>-c1.json (эрхийг Worker шалгана).
// Бүлэг: { id:'757-1462', t:'товч ялгаа', w:[{h,i,p,e,z:[ханз,пиньинь],m}], q:[[ [өгүүлбэр（）,пиньинь], орчуулга, зөв, [сонголтууд] ]] }
'use strict';
const CF = { d: new Map(), lv: null, qs: [], i: 0, ok: 0, wrong: [], key: '' };
const CF_LV = ['1', '2', '3', '4', '5', '6'];
const cfKey = () => 'ug_confus_' + S.learner.id;
const cfDone = () => { try { return JSON.parse(localStorage[cfKey()] || '{}'); } catch { return {}; } };
async function cfLoad(lv) {
  if (!CF.d.has(lv)) CF.d.set(lv, (await api(`/exam/${lv}-c1.json?v=2`)).g.map((g) => ({ ...g, lv })));
  return CF.d.get(lv);
}
const cfAll = async () => (await Promise.all(CF_LV.filter(lvOpen).map(cfLoad))).flat();
const cfNorm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC');
const cfSay = (z, p) => `<button class="ibtn" data-say="${esc(z)}"${p ? ` data-sp="${esc(p)}"` : ''} aria-label="Сонсох">🔊</button>`;

async function viewConfus(parts, qs) {
  if (!hasApp() || !S.learner) { app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>🔍 Андуурдаг үгс</h1>${lockBanner()}`; return; }
  const open = CF_LV.filter(lvOpen);
  if (!open.length) { app().innerHTML = '<a class="back" href="#/games">← Дасгал</a><h1>🔍 Андуурдаг үгс</h1><div class="empty">Энэ хэсэг HSK 1–6 түвшний үгтэй. Номоо бүртгүүлэхэд нээгдэнэ.<br><a class="more" href="#/library">Ном үзэх</a></div>'; return; }
  app().innerHTML = '<div class="empty">Ачаалж байна…</div>';
  let all; try { all = await cfAll(); } catch (e) { app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button></div>`; $('#retry').onclick = () => viewConfus(parts, qs); return; }
  if (route().parts[0] !== 'confus') return;
  if (parts[1] === 'mix') return cfStart(shuffle(all.filter((g) => g.lv === CF.lv || !CF.lv).flatMap((g) => g.q.map((q) => ({ g, q })))).slice(0, 10), 'mix');
  const g = parts[1] && all.find((x) => x.id === parts[1]);
  if (g) return parts[2] === 'test' ? cfStart(shuffle(g.q.map((q) => ({ g, q }))), g.id) : cfGroup(g, all);
  if (!open.includes(CF.lv)) CF.lv = open.includes(fcLv()) ? fcLv() : open[0];
  const list = all.filter((x) => x.lv === CF.lv), done = cfDone(), n = list.filter((x) => done[x.id] === 100).length;
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>🔍 Андуурдаг үгс</h1><p class="sub">Монголоор адилхан орчуулагддаг ч хэрэглээ нь өөр үгс.</p>
  <div class="chips">${open.map((l) => `<button class="chip ${CF.lv === l ? 'on' : ''}" data-cfl="${l}">HSK ${l}</button>`).join('')}</div>
  <a class="card favrow big" href="#/confus/mix"><span class="fr-h">🎯</span><span class="fr-t"><b>Холимог дасгал</b><small>HSK ${CF.lv}-ийн хосуудаас 10 асуулт</small></span><span class="arr">›</span></a>
  <p class="small">Бүрэн зөв хийсэн: ${n} / ${list.length}</p>
  <input type="search" id="cfS" placeholder="Үг хайх: ханз, пиньинь, монгол" aria-label="Андуурдаг үг хайх" autocomplete="off" autocapitalize="off"><div id="cfL"></div>`;
  const row = (x) => `<a class="card cfr" href="#/confus/${x.id}"><span class="cf-w zh">${x.w.map((w) => esc(w.h)).join('<i>·</i>')}</span><small>${esc(x.t)}</small>${done[x.id] != null ? `<em class="${done[x.id] === 100 ? 'ok' : ''}">${done[x.id] === 100 ? '✓' : done[x.id] + '%'}</em>` : ''}</a>`;
  const show = () => { const k = cfNorm($('#cfS').value.trim()), r = k ? all.filter((x) => x.w.some((w) => cfNorm(w.h + ' ' + w.p + ' ' + w.p.replace(/[\s’']/g, '') + ' ' + w.e).includes(k)) || cfNorm(x.t).includes(k)) : list; $('#cfL').innerHTML = r.map(row).join('') || '<div class="empty">Ийм үг алга. Өөр үгээр хайж үзээрэй.</div>'; };
  $('#cfS').oninput = show; show();
  document.querySelectorAll('[data-cfl]').forEach((b) => (b.onclick = () => { CF.lv = b.dataset.cfl; viewConfus(['confus'], qs); }));
}
function cfGroup(g, all) {
  const list = all.filter((x) => x.lv === g.lv), nx = list[list.indexOf(g) + 1]; CF.lv = g.lv;
  app().innerHTML = `<a class="back" href="#/confus">← Буцах</a><h1 class="zh cf-h">${g.w.map((w) => esc(w.h)).join(' · ')}</h1><div class="card cf-t"><b>${esc(g.t)}</b></div>
  ${g.w.map((w) => `<div class="card cf-c"><div class="cf-top"><a class="zh" href="#/word/${w.i}">${esc(w.h)}</a><span class="p">${esc(w.p)}</span>${cfSay(w.h, w.p)}</div><p>${esc(w.e)}</p>
    <div class="cf-ex"><div><div class="zh">${esc(w.z[0]).replaceAll(esc(w.h), `<mark>${esc(w.h)}</mark>`)}</div><div class="expy">${esc(w.z[1])}</div><div class="small">${esc(w.m)}</div></div>${cfSay(w.z[0])}</div></div>`).join('')}
  <a class="btn" href="#/confus/${g.id}/test" style="text-align:center;text-decoration:none">Дасгал хийх (${g.q.length})</a>
  ${nx ? `<a class="btn ghost" href="#/confus/${nx.id}" style="text-align:center;text-decoration:none">Дараагийнх: <span class="zh">${nx.w.map((w) => esc(w.h)).join(' · ')}</span></a>` : ''}`;
}
// ---------- Дасгал ----------
function cfStart(qs, key) { Object.assign(CF, { qs, key, i: 0, ok: 0, wrong: [], t0: Date.now() }); cfAsk(); }
const cfFill = (z, h) => esc(z).replaceAll('（）', h ? `<mark>${esc(h)}</mark>` : '<u class="exgap">　　</u>'); // нэг өгүүлбэрт хоёр зай байж болно
function cfAsk() {
  const { g, q } = CF.qs[CF.i], [z, mn, k, o] = q;
  app().innerHTML = `<div class="row exhd"><a class="back" href="#/confus${CF.key === 'mix' ? '' : '/' + g.id}" aria-label="Гарах">✕</a><div class="bar"><i style="width:${(CF.i / CF.qs.length) * 100}%"></i></div><b class="exclk">${CF.i + 1}/${CF.qs.length}</b></div>
  <div class="card cf-q"><p class="small">Хоосон зайд аль нь тохирох вэ?</p><div class="zh" id="cfZ">${cfFill(z[0])}</div><div class="expy">${esc(z[1])}</div><p>${esc(mn)}</p>
  <div class="opts ${o.length === 3 ? 'one' : ''}">${o.map((x) => `<button class="opt zh" data-cfo="${x}">${esc(g.w[x].h)}</button>`).join('')}</div><div id="cfB" aria-live="polite"></div></div>`;
  app().scrollTop = 0;
  document.querySelectorAll('[data-cfo]').forEach((b) => (b.onclick = () => {
    const c = +b.dataset.cfo, ok = c === k; if (ok) CF.ok++; else CF.wrong.push(g.w[k].i, g.w[c].i);
    document.querySelectorAll('[data-cfo]').forEach((x) => { x.disabled = true; if (+x.dataset.cfo === k) x.classList.add('ok'); else if (x === b) x.classList.add('bad'); });
    $('#cfZ').innerHTML = cfFill(z[0], g.w[k].h);
    const full = z[0].replaceAll('（）', g.w[k].h);
    $('#cfB').innerHTML = `<div class="cf-fb ${ok ? 'ok' : ''}"><b>${ok ? 'Зөв!' : `Зөв хариулт: ${esc(g.w[k].h)}`}</b><p><span class="zh">${esc(g.w[k].h)}</span>: ${esc(g.w[k].e)}</p>${ok ? '' : `<p><span class="zh">${esc(g.w[c].h)}</span>: ${esc(g.w[c].e)}</p>`}</div><div class="row">${cfSay(full).replace('ibtn', 'btn ghost').replace('🔊', '🔊 Сонсох')}<button class="btn" id="cfN">${CF.i + 1 < CF.qs.length ? 'Дараах' : 'Дүн харах'}</button></div>`;
    $('#cfN').onclick = () => { CF.i++; CF.i < CF.qs.length ? cfAsk() : cfEnd(); }; $('#cfN').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }));
}
async function cfEnd() {
  const n = CF.qs.length, ok = CF.ok, pc = Math.round((ok / n) * 100), wrong = [...new Set(CF.wrong)], key = CF.key;
  if (key !== 'mix') { const d = cfDone(); d[key] = Math.max(d[key] || 0, pc); try { localStorage[cfKey()] = JSON.stringify(d); } catch { /* дүүрсэн бол алгасна */ } }
  const groups = [...new Set(CF.qs.filter((x) => wrong.some((i) => x.g.w.some((w) => w.i === i))).map((x) => x.g))];
  app().innerHTML = `<div class="card hero done">${mascot(S.learner.avatar, 110, pc >= 60 ? 'happy' : 'sad')}<h1>${ok}/${n} зөв</h1><p id="cfP" class="small">${ok === n ? 'Ялгааг нь сайн ойлгожээ!' : 'Тайлбараа дахин уншаад нэг оролдоорой.'}</p></div>
  ${groups.length && key === 'mix' ? `<h2>Дахин харах хосууд</h2>${groups.map((g) => `<a class="card cfr" href="#/confus/${g.id}"><span class="cf-w zh">${g.w.map((w) => esc(w.h)).join('<i>·</i>')}</span><small>${esc(g.t)}</small></a>`).join('')}` : ''}
  <button class="btn" id="cfA">🔁 Дахин хийх</button><a class="btn ghost" href="#/confus${key === 'mix' ? '' : '/' + key}" style="text-align:center;text-decoration:none">${key === 'mix' ? 'Бүх хос' : 'Тайлбар руу буцах'}</a>`;
  $('#cfA').onclick = () => viewConfus(['confus', key, 'test'], new URLSearchParams());
  try {
    const r = await saveQuiz({ learner_id: S.learner.id, quiz_type: 'confus', level: key === 'mix' ? CF.lv : null, score: ok, max_score: n, duration_s: Math.round((Date.now() - CF.t0) / 1000) }); S.qs = null;
    if (wrong.length) await api('/api/cards/missed', { learner_id: S.learner.id, ids: wrong });
    const e = $('#cfP'); if (e) e.innerHTML += `<br><b>+${r.points} оноо</b>${wrong.length ? '<br>🔁 Алдсан үгсийг карт давталтад нэмлээ.' : ''}`;
  } catch (e) { const el = $('#cfP'); if (el) el.innerHTML += `<br>${esc(quizErr(e))}`; }
}
// Үгийн хуудсан дахь холбоос
async function cfWord(id) {
  if (!hasApp()) return; let all; try { all = await cfAll(); } catch { return; }
  const r = route(), gs = all.filter((g) => g.w.some((w) => w.i === id)); if (r.parts[0] !== 'word' || +r.parts[1] !== id || !gs.length || document.querySelector('.cf-in')) return;
  app().insertAdjacentHTML('beforeend', `<div class="cf-in"><h2>🔍 Андуурч болох үгс</h2>${gs.map((g) => `<a class="card cfr" href="#/confus/${g.id}"><span class="cf-w zh">${g.w.map((w) => esc(w.h)).join('<i>·</i>')}</span><small>${esc(g.t)}</small></a>`).join('')}</div>`);
}
