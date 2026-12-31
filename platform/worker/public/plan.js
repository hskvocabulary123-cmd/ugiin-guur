// Үгийн гүүр — шалгалтын төлөвлөгөө: түвшин + өдөр → өдөрт хэдэн шинэ үг. Төлөвлөгөө серверт (cards/state-ийн plan), тооцоо энд.
'use strict';
// 2027 оны албан ёсны HSK (1–6) өдөр: [шалгалт, цаасаар бүртгүүлэх сүүлийн өдөр, компьютероор]. Эх: admin.chinesetest.cn/gonewcontent.do?id=51618992
const HSK_DATES = [
  ['2027-01-09', '2026-12-13', '2026-12-30'], ['2027-03-14', '2027-02-15', '2027-03-04'], ['2027-04-10', '2027-03-14', '2027-03-31'],
  ['2027-05-16', '2027-04-19', '2027-05-06'], ['2027-06-26', '2027-05-30', '2027-06-16'], ['2027-07-18', '2027-06-21', '2027-07-08'],
  ['2027-08-21', '2027-07-25', '2027-08-11'], ['2027-09-12', '2027-08-16', '2027-09-02'], ['2027-10-16', '2027-09-19', '2027-10-06'],
  ['2027-11-07', '2027-10-11', '2027-10-28'], ['2027-12-11', '2027-11-14', '2027-12-01'],
];
const PLAN_LV = ['1', '2', '3', '4', '5', '6'], PLAN_MAX = 100;
const PL = { lv: null, from: null, date: null };
const dNum = (s) => Date.parse(s + 'T00:00:00Z') / 86400e3;
const dAdd = (s, n) => new Date((dNum(s) + n) * 86400e3).toISOString().slice(0, 10);
const dMn = (s, y) => { const [Y, m, d] = s.split('-').map(Number); return `${y || Y !== +ubDateClient(Date.now()).slice(0, 4) ? Y + ' оны ' : ''}${m}-р сарын ${d}`; };
const dWd = (s) => ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'][new Date(s + 'T00:00:00Z').getUTCDay()];

// p = { lv, from, date }: from-оос lv хүртэлх түвшний үзээгүй үгийг шалгалтын өмнөх давтлагын өдрүүдээс өмнө дуусгана
function planCalc(p, c = S.cs, today = ubDateClient(Date.now())) {
  const seen = new Map(PLAN_LV.map((l) => [l, 0])); for (const id of c.seen) { const l = lvOfId(id); if (l && seen.has(l.id)) seen.set(l.id, seen.get(l.id) + 1); }
  const rows = LEVELS.filter((l) => PLAN_LV.includes(l.id) && +l.id >= +p.from && +l.id <= +p.lv).map((l) => ({ id: l.id, n: l.n, left: Math.max(0, l.n - seen.get(l.id)) }));
  const total = rows.reduce((a, r) => a + r.n, 0), left = rows.reduce((a, r) => a + r.left, 0);
  // Давтлагын өдрийг төлөвлөгөө гаргасан өдрөөс (at) тооцно: хугацаа ойртоход хуваарь шилжихгүй
  const days = dNum(p.date) - dNum(today), span = dNum(p.date) - dNum(p.at || today), rev = span >= 60 ? 14 : span >= 21 ? 7 : span >= 8 ? 3 : span >= 3 ? 1 : 0, study = Math.max(1, days > rev ? days - rev : days);
  // Өнөөдөр үзсэн үгээ буцааж нэмж тооцно: өдрийн тоо хичээллэх явцад хэлбэлзэхгүй
  const nw = left ? c.today.new_words : 0, per = Math.ceil((left + nw) / study);
  let acc = 0; for (const r of rows) { acc += r.left; r.end = r.left ? dAdd(today, Math.min(study, Math.max(1, Math.ceil((acc + nw) / Math.max(1, per)))) - 1) : null; }
  return { rows, total, left, days, rev, study, per, need: Math.max(0, per - nw), revFrom: dAdd(p.date, -rev), shut: rows.filter((r) => r.left && !lvOpen(r.id)).map((r) => r.id) };
}
const planPace = (n) => (n > PLAN_MAX ? ['Багтахгүй', 'x'] : n > 40 ? ['Маш их', 'x'] : n > 20 ? ['Шаргуу', 'h'] : n > 10 ? ['Дунд', 'm'] : ['Хөнгөн', 'e']);
const planNow = () => (S.cs && S.cs.learner === S.learner.id && S.cs.plan) || null;
// Нүүр, «Карт» хуудсан дахь мөр
function planRow() {
  const p = planNow(); let t = 'Шалгалтын өдрөө сонгоод өдөрт хэдэн үг үзэхээ мэдээрэй';
  if (p) { const c = planCalc(p); t = c.days < 0 ? 'Шалгалтын өдөр өнгөрсөн. Шинэ төлөвлөгөө гаргаарай' : c.days === 0 ? `HSK ${p.lv} шалгалт өнөөдөр. Амжилт!` : `HSK ${p.lv} хүртэл ${c.days} өдөр · ${c.left ? `өдөрт ${c.per} шинэ үг` : 'шинэ үгээ дуусгасан'}`; }
  return `<a class="card favrow" id="planRow" href="#/plan"><span class="fr-h">📅</span><span class="fr-t"><b>Шалгалтын төлөвлөгөө</b><small>${t}</small></span><span class="arr">›</span></a>`;
}
function planRefresh() { const el = document.getElementById('planRow'); if (el) el.outerHTML = planRow(); }

async function viewPlan() {
  if (!hasApp() || !S.learner) { app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>📅 Шалгалтын төлөвлөгөө</h1>${lockBanner()}`; return; }
  app().innerHTML = '<div class="empty">Ачаалж байна…</div>'; const here = stay();
  try { await loadState(); } catch (e) { if (here()) errBox(e); return; }
  if (!here()) return;
  planNow() ? planShow() : planForm();
}

// ---------- Төлөвлөгөө гаргах ----------
function planForm() {
  const p = planNow(), today = ubDateClient(Date.now()), seen = new Set(S.cs.seen.map((id) => (lvOfId(id) || {}).id));
  const open = PLAN_LV.filter(lvOpen);
  if (!PL.lv) { PL.lv = p ? p.lv : open.find((l) => LEVELS.find((x) => x.id === l).n > S.cs.seen.filter((id) => (lvOfId(id) || {}).id === l).length) || open.at(-1) || '1'; PL.from = p ? p.from : PLAN_LV.find((l) => seen.has(l) || l === PL.lv); PL.date = p && p.date > today ? p.date : null; }
  if (+PL.from > +PL.lv) PL.from = PL.lv;
  const dates = HSK_DATES.filter((d) => d[0] > today), own = PL.date && !dates.some((d) => d[0] === PL.date);
  const tag = (n) => { const [t, c] = planPace(n); return `<em class="pl-t ${c}">${t}</em>`; };
  const c = PL.date ? planCalc(PL) : null;
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>📅 Шалгалтын төлөвлөгөө</h1>
  <div class="card"><b>1. Ямар түвшний шалгалт өгөх вэ?</b><div class="chips wrap">${PLAN_LV.map((l) => `<button class="chip ${PL.lv === l ? 'on' : ''}" data-plv="${l}">HSK ${l}</button>`).join('')}</div>
    ${PL.lv === '1' ? '' : `<b class="pl-q">2. Аль түвшний үгнээс эхлэх вэ?</b><p class="small">Доод түвшний үгийг сайн мэддэг бол алгасаж болно.</p><div class="chips wrap">${PLAN_LV.filter((l) => +l <= +PL.lv).map((l) => `<button class="chip ${PL.from === l ? 'on' : ''}" data-pfr="${l}">HSK ${l}</button>`).join('')}</div>`}</div>
  <div class="card"><b>${PL.lv === '1' ? 2 : 3}. Хэзээ өгөх вэ?</b><p class="small">Олон улсын HSK-ийн 2027 оны албан ёсны өдрүүд. Өөрийн төвд тухайн өдөр шалгалт авах эсэхийг заавал лавлаарай.</p>
    <div class="pl-ds">${dates.map(([d, a, b]) => { const n = planCalc({ lv: PL.lv, from: PL.from, date: d }); const late = b < today; return `<button class="pl-d ${PL.date === d ? 'on' : ''}" data-pd="${d}"><span><b>${dMn(d).replace('2027 оны ', '')}</b><small>${dWd(d)} · ${n.days} өдрийн дараа${late ? ' · бүртгэл хаагдсан' : ''}</small></span><span class="pl-n">${n.left ? `<b>${n.per} үг</b><small>өдөрт</small>` : '<b>✓</b>'}</span>${n.left ? tag(n.per) : ''}</button>`; }).join('')}</div>
    <label for="plD">Өөр өдөр</label><input type="date" id="plD" min="${dAdd(today, 1)}" max="${dAdd(today, 730)}" value="${own ? PL.date : ''}"></div>
  ${c ? `<div class="card hero pl-sum">${!c.left ? '<h1>Бүх үгийг үзсэн байна</h1><p>Шалгалт хүртэл давталт, загвар шалгалтаа хийгээрэй.</p>' : `<h1>Өдөрт ${c.per} шинэ үг</h1><p>${c.left} үг үлдсэн, ${c.study} өдөр шинэ үг үзнэ${c.rev ? `, сүүлийн ${c.rev} өдөр зөвхөн давтана` : ''}.</p>
    ${c.per > PLAN_MAX ? '<p class="msg e">Энэ хугацаанд багтахгүй. Хожуу өдөр эсвэл доод түвшин сонгоорой.</p>' : c.per > 40 ? '<p class="msg w">Өдөрт 40-өөс олон шинэ үг тогтоох хэцүү, давтах үг ч хурдан хуримтлагдана. Боломжтой бол хожуу өдөр сонгоорой.</p>' : ''}
    ${c.shut.length ? `<p class="msg w">HSK ${c.shut.join(', ')}-ийн үг танд нээгдээгүй байна. <a href="#/library">Номыг нь харах</a></p>` : ''}`}
    <button class="btn" id="plS" ${c.per > PLAN_MAX ? 'disabled' : ''}>Төлөвлөгөөгөө хадгалах</button></div>` : ''}
  ${p ? '<button class="btn ghost" id="plX">Болих</button>' : ''}`;
  const redo = (o) => { Object.assign(PL, o); const y = app().scrollTop; planForm(); app().scrollTop = y; };
  document.querySelectorAll('[data-plv]').forEach((b) => (b.onclick = () => redo({ lv: b.dataset.plv, from: PLAN_LV.find((l) => +l <= +b.dataset.plv && seen.has(l)) || (+b.dataset.plv > 1 && lvOpen('1') ? '1' : b.dataset.plv) })));
  document.querySelectorAll('[data-pfr]').forEach((b) => (b.onclick = () => redo({ from: b.dataset.pfr })));
  document.querySelectorAll('[data-pd]').forEach((b) => (b.onclick = () => { redo({ date: b.dataset.pd }); const s = $('.pl-sum'); if (s) s.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }));
  $('#plD').onchange = (e) => { const v = e.target.value; if (v > today && v <= dAdd(today, 730)) redo({ date: v }); else if (v) toast('Ирээдүйн өдөр сонгоно уу'); };
  if ($('#plX')) $('#plX').onclick = () => { PL.lv = null; planShow(); };
  if ($('#plS')) $('#plS').onclick = async (e) => { e.target.disabled = true; try { await planSave({ lv: PL.lv, from: PL.from, date: PL.date, at: today }); PL.lv = null; toast('Төлөвлөгөө хадгаллаа'); planShow(); app().scrollTop = 0; } catch (x) { toast(tmsg(x)); e.target.disabled = false; } };
}
// Хадгалахдаа өдрийн зорилгыг хамт тохируулна
async function planSave(p) {
  const c = planCalc(p), goal = c.left ? Math.max(5, Math.min(PLAN_MAX, c.per)) : S.cs.goal;
  await api('/api/plan', { learner_id: S.learner.id, plan: p, goal }); S.cs.plan = p; S.cs.goal = S.learner.daily_goal = goal;
}

// ---------- Миний төлөвлөгөө ----------
function planShow() {
  const p = planNow(), c = planCalc(p), today = ubDateClient(Date.now()), done = c.total - c.left, pc = Math.round((done / c.total) * 100), off = HSK_DATES.find((d) => d[0] === p.date);
  const cur = c.rows.find((r) => r.left && lvOpen(r.id)), nw = S.cs.today.new_words, exam = EXAMS.find((x) => x.lv === p.lv);
  const li = (d, t, s, cls = '') => `<li class="${cls}"><time>${d}</time><div><b>${t}</b>${s ? `<small>${s}</small>` : ''}</div></li>`;
  // Өдрийн зорилго шаардлагатай тооноос хоцорсон эсэх (5-аас доош зорилго байдаггүй)
  const slow = c.days > 0 && c.left && c.per > S.cs.goal && c.per <= PLAN_MAX;
  // Замын зураг: [огноо, мөр], огноогоор эрэмбэлнэ
  const road = [...c.rows.map((r) => (r.left ? [r.end, li(dMn(r.end), `HSK ${r.id}-ийн үгсийг дуусгана`, `${r.left} үг үлдсэн`)] : ['', li('✓', `HSK ${r.id}-ийн үгсийг үзсэн`, `${r.n} үг`, 'ok')])),
    ...(off ? [[off[1], 'Цаасаар өгөх бүртгэл хаагдана'], [off[2], 'Компьютероор өгөх бүртгэл хаагдана']].filter((x) => x[0] >= today).map((x) => [x[0], li(dMn(x[0]), x[1], 'Төв нь эрт хааж болох тул өмнө нь бүртгүүлээрэй')]) : []),
    ...(c.rev && c.revFrom >= today ? [[c.revFrom, li(dMn(c.revFrom), 'Зөвхөн давталт', `Сүүлийн ${c.rev} өдөр шинэ үг үзэхгүй${exam ? '. Загвар шалгалт өгөөрэй' : ''}`)]] : []),
    [p.date, li(dMn(p.date), `HSK ${p.lv} шалгалт`, '', 'end')]];
  app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>📅 HSK ${p.lv} шалгалт</h1><p class="sub">${dMn(p.date, true)}, ${dWd(p.date)}</p>
  ${c.days < 0 ? '<div class="card hero"><h1>Шалгалтын өдөр өнгөрсөн</h1><p>Дүн ямар гарсан бэ? Дараагийн түвшиндээ шинэ төлөвлөгөө гаргаарай.</p></div>' : `<div class="card hero pl-top"><div class="pl-big"><div><b>${c.days}</b><span>өдөр үлдсэн</span></div><div><b>${c.left ? c.per : '✓'}</b><span>${c.left ? 'шинэ үг өдөрт' : 'үгээ дуусгасан'}</span></div></div>
    <div class="bar"><i style="width:${pc}%"></i></div><p class="small">${done} / ${c.total} үг үзсэн (${pc}%)</p>
    ${c.left ? `<p>${c.need ? `Өнөөдөр ${nw ? 'дахиад ' : ''}<b>${c.need}</b> шинэ үг үзнэ.` : '🎉 Өнөөдрийн шинэ үгээ үзчихлээ.'}${S.cs.due_count ? ` Давтах ${S.cs.due_count} үг байна.` : ''}</p>` : `<p>Одоо давталт, загвар шалгалт хамгийн чухал.${S.cs.due_count ? ` Давтах ${S.cs.due_count} үг байна.` : ''}</p>`}
    <a class="btn" href="#/cards" id="plGo" style="text-align:center;text-decoration:none">Үгээ үзэх</a></div>`}
  ${slow ? `<div class="card pl-slow"><b>Хуваариас бага зэрэг хоцорчээ</b><p class="small">Шалгалтдаа амжихын тулд өдөрт ${S.cs.goal} биш ${c.per} шинэ үг үзэх хэрэгтэй.</p><button class="btn" id="plUp">Өдрийн зорилгоо ${c.per} болгох</button></div>` : ''}
  ${c.days >= 0 && c.per > PLAN_MAX ? '<div class="card pl-slow"><b>Үлдсэн хугацаанд багтахгүй боллоо</b><p class="small">Хожуу өдөр эсвэл доод түвшин сонгож төлөвлөгөөгөө өөрчлөөрэй.</p></div>' : ''}
  ${c.shut.length && c.days >= 0 ? `<div class="card pl-slow"><b>HSK ${c.shut.join(', ')}-ийн үг нээгдээгүй байна</b><p class="small">Эдгээр үгийг аппаар үзэхийн тулд <a href="#/library">номыг нь</a> авах хэрэгтэй.</p></div>` : ''}
  ${c.days >= 0 ? `<h2>Замын зураг</h2><div class="card"><ul class="pl-tl">
    ${road.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map((x) => x[1]).join('')}</ul></div>` : ''}
  ${exam && lvOpen(p.lv) ? `<a class="card favrow" href="#/exam"><span class="fr-h">📝</span><span class="fr-t"><b>HSK ${p.lv} загвар шалгалт</b><small>Одоо өгөөд сул талаа мэдэж аваарай</small></span><span class="arr">›</span></a>` : ''}
  <div class="row"><button class="btn ghost" id="plE">Өөрчлөх</button><button class="btn ghost" id="plDel">Устгах</button></div>
  <p class="small">«Үзсэн» гэдэг нь картаар нэг удаа ч болов үзсэн үг. Шалгалтын өдрүүдийн эх сурвалж: <a href="https://admin.chinesetest.cn/gonewcontent.do?id=51618992" target="_blank" rel="noopener">chinesetest.cn</a></p>`;
  const go = $('#plGo'); if (go) go.onclick = () => { if (cur) localStorage.ug_fc_lv = cur.id; };
  if ($('#plUp')) $('#plUp').onclick = async () => { try { await planSave(p); toast('Өдрийн зорилго шинэчлэгдлээ'); planShow(); } catch (x) { toast(tmsg(x)); } };
  $('#plE').onclick = () => { PL.lv = null; planForm(); app().scrollTop = 0; };
  $('#plDel').onclick = () => { const w = exSheet('<h2>Төлөвлөгөөг устгах уу?</h2><p class="small">Үзсэн үг, оноо, өдрийн зорилго хэвээр үлдэнэ.</p><button class="btn" id="plY">Устгах</button><button class="btn ghost" data-close>Болих</button>');
    w.querySelector('#plY').onclick = async () => { w.remove(); try { await api('/api/plan', { learner_id: S.learner.id, plan: null }); S.cs.plan = null; PL.lv = null; planForm(); app().scrollTop = 0; } catch (x) { toast(tmsg(x)); } }; };
}
