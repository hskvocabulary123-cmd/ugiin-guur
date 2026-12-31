// Үгийн гүүр — «Хадгалсан үгс» хэсэг: зөвхөн ♥ дарсан үгсээр карт, тоглоом. Мөн нүүрний аватар, аватар сонгох цонх.
'use strict';
// Одоо нээлттэй түвшинд байгаа хадгалсан үгс
const favIds = () => [...S.favs].filter((id) => { const l = lvOfId(id); return l && lvOpen(l.id); });
const favWords = () => favIds().map((id) => S.words.get(id)).filter(Boolean);
async function loadFavs() { for (const l of new Set(favIds().map((id) => lvOfId(id).id))) await loadLevel(l); }
const favMin = (type) => (type === 'write' || type === 'trace' ? 1 : 4);
const favBtn = (id) => (S.learner ? `<button type="button" class="ibtn ${S.favs.has(id) ? 'fav' : ''}" data-fav="${id}" aria-label="Үг хадгалах">${S.favs.has(id) ? '♥' : '♡'}</button>` : '');
function favRow() {
  const n = favIds().length;
  return `<a class="card favrow" href="#/fav"><span class="fr-h">❤️</span><span class="fr-t"><b>Хадгалсан үгс</b><small>${n ? `${n.toLocaleString('en')} үгээрээ карт, тоглоом тоглох` : 'Үгийн ♡ товчийг дарж цуглуулаарай'}</small></span><span class="arr">›</span></a>`;
}

async function viewFav() {
  if (!hasApp() || !S.learner) { app().innerHTML = `<h1>Хадгалсан үгс</h1>${lockBanner()}`; return; }
  stopTimer(); if (FC.pending.length) flush();
  app().innerHTML = '<div class="empty">Ачаалж байна…</div>';
  try { await loadFavs(); } catch (e) { app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button></div>`; $('#retry').onclick = viewFav; return; }
  if (route().parts[0] !== 'fav') return;
  const ws = favWords(), n = ws.length;
  if (!n) {
    app().innerHTML = `<h1>❤️ Хадгалсан үгс</h1><div class="card hero">${mascot(S.learner.avatar, 130)}<p style="font-size:18px;margin:12px 0 0">Одоохондоо хадгалсан үг алга.</p>
      <p class="sub">Үгийн сан, картын хариулт дээрх <b>♡</b> товчийг дарахад үг энд цугларна.</p><a class="btn" href="#/words" style="text-decoration:none">Үг сонгох</a></div>`;
    return;
  }
  app().innerHTML = `<h1>❤️ Хадгалсан үгс</h1><p class="sub">${n.toLocaleString('en')} үг. Доорх бүгд зөвхөн эдгээр үгээр ажиллана.</p>
  <a class="card favrow big" href="#/cards?src=fav"><span class="fr-h">🃏</span><span class="fr-t"><b>Флэш карт</b><small>${n > FAV_N ? `Нэг удаад ${FAV_N} үг` : n + ' үг'}</small></span><span class="arr">›</span></a>
  <div class="feats">${GAMES.map((g) => (n < favMin(g.id)
    ? `<div class="feat off"><div class="ico">${g.ico}</div><b>${g.name}</b><small>${favMin(g.id)}-өөс дээш хадгалсан үг хэрэгтэй</small></div>`
    : `<a class="feat" href="#/play/${g.id}?src=fav"><div class="ico">${g.ico}</div><b>${g.name}</b><small>${g.desc}</small></a>`)).join('')}</div>
  <h2>Миний үгс</h2>${ws.slice(0, 30).map((w) => wordRow(w)).join('')}
  ${n > 30 ? `<a class="btn ghost" href="#/words?lv=fav" style="text-align:center;text-decoration:none">Бүгдийг харах (${n.toLocaleString('en')})</a>` : ''}`;
}

// ---------- Хадгалсан үгсийн карт ----------
const FAV_N = 20;
const favDone = new Set(); // энэ нээлтэд давтсан үгс дараагийн ээлжид сүүлд гарна
async function startFavCards() {
  if (!hasApp() || !S.learner) { location.hash = '#/fav'; return; }
  app().innerHTML = '<div class="empty">Үгс бэлдэж байна…</div>';
  try { if (FC.pending.length) await flush(); await loadState(); await loadFavs(); } catch (e) { app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><a class="more" href="#/fav">Буцах</a></div>`; return; }
  if (route().parts[0] !== 'cards') return;
  const due = new Set(S.cs.due), seen = new Set(S.cs.seen);
  let ws = shuffle(favWords());
  if (!ws.length) { location.hash = '#/fav'; return; }
  if (ws.every((w) => favDone.has(w.id))) favDone.clear();
  // Эхлээд давтаагүй нь, тэдний дотор давтах цаг болсон ба шинэ үг түрүүнд
  const rank = (w) => (favDone.has(w.id) ? 2 : 0) + (due.has(w.id) || !seen.has(w.id) ? 0 : 1);
  ws = ws.sort((a, b) => rank(a) - rank(b)).slice(0, FAV_N);
  ws.forEach((w) => favDone.add(w.id));
  Object.assign(FC, { q: ws.map((w) => ({ id: w.id, isNew: !seen.has(w.id), free: seen.has(w.id) && !due.has(w.id), type: pickType(w), again: false })), i: 0, pending: [], right: 0, wrong: 0, points: 0, newCount: 0, busy: false, fav: true });
  showCard();
}

// ---------- Нүүрний аватар ----------
let petN = 0;
function mascotLine(k) {
  const c = S.cs && S.cs.learner === S.learner.id ? S.cs : null, fv = favIds().length, a = [];
  if (c) {
    if (c.today.new_words >= c.goal) a.push('Өнөөдрийн зорилго биеллээ. Мундаг байна!');
    if (c.due_count) a.push(`${c.due_count} үг давтах цаг болжээ. Хамт давтъя!`);
    if (c.streak >= 2) a.push(`${c.streak} өдөр дараалан хичээллэж байна. Тасалж болохгүй шүү!`);
  }
  a.push('Өнөөдөр хэдэн шинэ үг сурах уу?');
  if (fv >= 4) a.push(`Хадгалсан ${fv} үгээрээ тоглох уу?`);
  a.push('Ханзыг гараар бичвэл удаан тогтдог шүү.', '加油! (Jiāyóu!) Хичээгээрэй!');
  return a[k % a.length];
}
function homeMascot() {
  petN = 0;
  return `<div class="hm"><button type="button" class="hm-m" data-pet aria-label="Аватартай тоглох">${mascot(S.learner.avatar, 104)}</button>
    <div class="hm-b"><span id="mcSay" aria-live="polite">${esc(mascotLine(0))}</span><button type="button" class="linkbtn" data-avpick>Аватар солих</button></div></div>`;
}
function petMascot(b) { mascotMood(b.querySelector('.mc'), 'happy', 1900); const s = $('#mcSay'); if (s) s.textContent = mascotLine(++petN); }

// ---------- Аватар сонгох ----------
const avGrid = (cur) => `<div class="avgrid">${UG_AV.map((a) => `<button type="button" class="${a === (cur || UG_AV[0]) ? 'on' : ''}" data-av="${a}">${avHead(a, 52)}<small>${avName(a)}</small></button>`).join('')}</div>`;
function avatarDlg() {
  const l = S.learner; if (!l) return;
  let av = avDrawn(l.avatar) ? l.avatar || UG_AV[0] : UG_AV[0];
  const w = document.createElement('div'); w.className = 'sheet'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  w.innerHTML = `<div class="sheet-card avdlg"><h2>Аватараа сонго</h2><div class="av-prev">${mascot(av, 130)}</div>${avGrid(av)}
    ${l.photo_v ? '<p class="small" style="margin:0">Профайлд таны зураг харагдана. Аватар нүүр хуудас, тоглоомд гарна.</p>' : ''}
    <div class="row"><button type="button" class="btn ghost" data-close>Болих</button><button type="button" class="btn" id="avOk">Сонгох</button></div></div>`;
  w.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-av]');
    if (b) { av = b.dataset.av; w.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('on', x === b)); w.querySelector('.av-prev').innerHTML = mascot(av, 130, 'happy'); mascotMood(w.querySelector('.av-prev .mc'), 'happy', 1900); return; }
    if (e.target === w || e.target.closest('[data-close]')) return w.remove();
    if (e.target.closest('#avOk')) {
      const ok = w.querySelector('#avOk'); ok.disabled = true;
      try { await api('/api/learners/' + l.id, { avatar: av }); l.avatar = av; w.remove(); render(); toast('Аватар солигдлоо'); } catch (x) { ok.disabled = false; toast(tmsg(x)); }
    }
  });
  document.body.appendChild(w);
}
