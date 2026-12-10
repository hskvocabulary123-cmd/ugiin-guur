// 7-р шат: Админ самбар (зөвхөн role=admin). Бүх шалгалт серверт: /api/admin/* нь админ биш бол 401.
const PROD_NAME = (id) => (PRODUCTS.find((p) => p.id === id) || { name: id }).name;
const ubTime = (t) => { if (!t) return ''; const d = new Date(t.replace(' ', 'T') + 'Z'); return isNaN(d) ? t : new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 16).replace('T', ' '); };
const fmtN = (n) => Number(n || 0).toLocaleString('en');
const A = { codes: [] };

function adminTabs(cur) {
  const t = [['', '📊 Тойм'], ['users', '👥 Хэрэглэгч'], ['codes', '🎟 Код'], ['edits', '✎ Засвар']];
  return `<h1>Админ самбар</h1><div class="chips adm-tabs">${t.map(([k, n]) => `<a class="chip ${cur === k ? 'on' : ''}" href="#/admin${k ? '/' + k : ''}">${n}</a>`).join('')}</div><div id="adm"><div class="card small">Ачаалж байна…</div></div>`;
}
async function viewAdmin(parts, qs) {
  const tab = parts[1] || '';
  app().innerHTML = adminTabs(tab === 'u' ? 'users' : tab);
  const el = $('#adm');
  try {
    if (tab === '') await admHome(el);
    else if (tab === 'users') await admUsers(el, qs.get('q') || '');
    else if (tab === 'u') await admUser(el, +parts[2]);
    else if (tab === 'codes') await admCodes(el);
    else if (tab === 'edits') await admEdits(el);
    else el.innerHTML = '<div class="empty">Олдсонгүй.</div>';
  } catch (e) { el.innerHTML = `<div class="card msg e">${esc(tmsg(e))}</div>`; }
}

async function admHome(el) {
  const d = await api('/api/admin/stats');
  const max = Math.max(1, ...d.week.map((x) => (x.nw || 0) + (x.rv || 0)));
  el.innerHTML = `<div class="stats">
      <div class="stat"><b>${fmtN(d.users.n)}</b><span>👥 Хэрэглэгч</span></div>
      <div class="stat"><b>${fmtN(d.app_users)}</b><span>🔓 Апп нээлттэй</span></div>
      <div class="stat"><b>${fmtN(d.users.n7)}</b><span>🆕 7 хоногт</span></div>
      <div class="stat"><b>${fmtN(d.active_today.learners)}</b><span>🔥 Өнөөдөр идэвхтэй</span></div>
      <div class="stat"><b>${fmtN((d.active_today.nw || 0) + (d.active_today.rv || 0))}</b><span>🃏 Өнөөдөр карт</span></div>
      <div class="stat"><b>${fmtN(d.quizzes_7d)}</b><span>🎮 7 хоногт тест</span></div></div>
    <div class="card"><b>Сүүлийн 7 хоногийн идэвх</b> <small class="small">(шинэ үг + давталт)</small>
      <div class="adm-bars">${d.week.length ? d.week.map((x) => `<div title="${esc(x.date)}"><i style="height:${Math.round(((x.nw || 0) + (x.rv || 0)) / max * 100)}%"></i><small>${esc(x.date.slice(5))}</small><small>${x.learners}👤</small></div>`).join('') : '<p class="small">Одоогоор идэвх алга.</p>'}</div></div>
    <div class="card"><b>Эрх (ном тус бүрээр)</b><ul class="list">${d.by_product.length ? d.by_product.map((p) => `<li><div class="grow">${esc(PROD_NAME(p.product_id))}</div><b>${p.n}</b></li>`).join('') : '<li class="small">Алга</li>'}</ul></div>
    <div class="card"><b>Код, захиалга</b><ul class="list">
      <li><div class="grow">Үүсгэсэн код</div><b>${fmtN(d.codes.n)}</b></li>
      <li><div class="grow">Ашигласан код</div><b>${fmtN(d.codes.used)}</b></li>
      <li><div class="grow">Сайтаас ирсэн төлөгдсөн захиалга</div><b>${fmtN(d.orders.paid)}</b></li>
      <li><div class="grow">Төлөгдсөн дүн</div><b>${fmtN(d.orders.sum)}₮</b></li>
      <li><div class="grow">Үгийн засвар</div><b>${fmtN(d.edits)}</b></li></ul>
      <p class="small">Сайтын QPay захиалга апп руу автоматаар ирэх холболт одоогоор асаагүй. Гараар зарсан номд «🎟 Код» хэсгээс код үүсгэж өгнө.</p></div>
    <div class="card"><b>Сүүлд бүртгүүлсэн</b><ul class="list">${d.recent.map(userLi).join('')}</ul>
      <a class="btn ghost sm" href="#/admin/users">Бүгдийг харах →</a></div>`;
}
const userLi = (u) => `<li><a class="grow" href="#/admin/u/${u.id}" style="text-decoration:none;color:inherit"><b>${esc(u.phone)}</b> · ${esc(u.name || '')}
  <div class="small">${ubTime(u.created_at)}${u.role === 'admin' ? ' · админ' : ''}${u.disabled_at ? ' · 🚫 хаалттай' : ''}</div></a>${u.ents ? `<span class="pill on">${u.ents} эрх</span>` : '<span class="pill">эрхгүй</span>'}</li>`;

async function admUsers(el, q) {
  el.innerHTML = `<form id="fq" class="row card"><input id="q" value="${esc(q)}" placeholder="Утас, нэр эсвэл код"><button class="btn sm">Хайх</button></form><div id="ul" class="card small">Ачаалж байна…</div>`;
  $('#fq').onsubmit = (e) => { e.preventDefault(); location.hash = '#/admin/users?q=' + encodeURIComponent($('#q').value.trim()); };
  const d = await api('/api/admin/users?q=' + encodeURIComponent(q));
  $('#ul').className = 'card';
  $('#ul').innerHTML = d.users.length ? `<ul class="list">${d.users.map(userLi).join('')}</ul>` : '<p class="small">Олдсонгүй.</p>';
}

async function admUser(el, uid) {
  const [d, p] = await Promise.all([api('/api/admin/users/' + uid), api('/api/admin/users/' + uid + '/progress')]);
  const u = d.user, me = S.me.user.id === u.id;
  el.innerHTML = `<a class="back" href="#/admin/users">← Хэрэглэгчид</a>
  <div class="card"><b style="font-size:20px">${esc(u.phone)}</b> · ${esc(u.name || '')} ${u.role === 'admin' ? '<span class="pill on">Админ</span>' : ''} ${u.disabled_at ? '<span class="pill">🚫 Хаалттай</span>' : ''}
    <div class="small">Бүртгүүлсэн: ${ubTime(u.created_at)} · №${u.id}</div>
    <div style="margin-top:6px">${d.access.app ? (d.access.levels || []).map((x) => `<span class="pill on">✓ HSK ${esc(x)}</span>`).join('') + (d.access.r79 && d.access.r79.length === 1 ? `<span class="small"> (7–9: №${d.access.r79[0].join('–')})</span>` : '') : '<span class="pill">🔒 Апп хаалттай</span>'}</div></div>
  <div class="card"><b>Эрхүүд</b><ul class="list">${d.entitlements.length ? d.entitlements.map((e) => {
      const off = e.revoked_at || (e.expires_at && e.expires_at < new Date().toISOString().replace('T', ' ').slice(0, 19));
      return `<li><div class="grow"><b>${esc(PROD_NAME(e.product_id))}</b>${off ? ' <span class="pill">идэвхгүй</span>' : ''}
        <div class="small">${esc(e.source)}${e.ref ? ' · ' + esc(e.ref) : ''} · ${ubTime(e.starts_at)}${e.expires_at ? ' → ' + esc(e.expires_at.slice(0, 10)) : ' · хугацаагүй'}${e.note ? ' · ' + esc(e.note) : ''}</div></div>
        ${e.revoked_at ? `<button class="btn sm ghost" data-ent="${e.id}/restore">Сэргээх</button>` : `<button class="btn sm ghost" data-ent="${e.id}/revoke">Хасах</button>`}</li>`;
    }).join('') : '<li class="small">Эрх алга</li>'}</ul>
    <form id="fG"><div class="row"><select id="gP">${PRODUCTS.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
      <input id="gE" type="date" title="Дуусах огноо (хоосон бол хугацаагүй)"></div>
      <input id="gN" placeholder="Тэмдэглэл (жишээ нь: дансаар төлсөн, 12/09)" maxlength="200" style="margin-top:8px">
      <button class="btn sm">➕ Эрх өгөх</button><div id="mG" class="msg"></div></form>
    <p class="small">Ном бүр өөрийн түвшнийг л нээнэ: HSK 1–4 → 1–4-р түвшин, HSK 5–6 → 5–6, 3-р боть → 7–9 (№5401–8200), 4-р боть → 7–9 (№8201–11000). Бизнесийн ном HSK 1–9 бүгдийг нээнэ. Уул уурхай, барилгын толь HSK үг нээхгүй.</p></div>
  <div class="card"><b>Хүүхдүүдийн ахиц</b><ul class="list">${p.learners.map((l) => `<li>${avHtml(l, 32)}<div class="grow"><b>${esc(l.nickname)}</b>${l.photo_v ? ` <button class="btn sm ghost" data-phdel2="${l.id}">Зураг устгах</button>` : ''}
      <div class="small">Оноо ${fmtN(l.points)} · үзсэн үг ${fmtN(l.seen)} · сурсан ${fmtN(l.learned)} · давтах ${fmtN(l.due)} · тест ${fmtN(l.quizzes)}${l.last_day ? ' · сүүлд ' + esc(l.last_day) : ''}</div></div></li>`).join('') || '<li class="small">Профайл алга</li>'}</ul></div>
  <div class="card"><b>Төхөөрөмж</b> <small class="small">(${d.devices.length}/${u.device_limit})</small>
    <ul class="list">${d.devices.map((x) => `<li><div class="grow small">${esc(x.label || 'Төхөөрөмж')} · сүүлд ${ubTime(x.last_seen)}</div></li>`).join('') || '<li class="small">Алга</li>'}</ul>
    ${me ? '' : '<button class="btn sm ghost" id="bDev">Бүх төхөөрөмжөөс гаргах</button>'}</div>
  ${me ? '' : `<div class="card"><b>Нууц үг</b><p class="small">Хэрэглэгч нууц үгээ мартсан бол түр нууц үг үүсгээд түүнд дамжуулна. Бүх төхөөрөмжөөс гарна.</p>
    <button class="btn sm ghost" id="bPw">🔑 Түр нууц үг үүсгэх</button><div id="mPw" class="msg"></div></div>
  <div class="card"><b>Аккаунт</b><p class="small">${u.disabled_at ? 'Хаалттай: нэвтэрч чадахгүй.' : 'Хаавал нэвтэрч чадахгүй болно (эрх нь хадгалагдана).'}</p>
    <button class="btn sm ghost" id="bDis">${u.disabled_at ? '✅ Нээх' : '🚫 Хаах'}</button></div>`}`;
  const again = () => admUser(el, uid);
  el.querySelectorAll('[data-ent]').forEach((b) => b.onclick = async () => {
    b.disabled = true;
    try { await api('/api/admin/entitlements/' + b.dataset.ent, {}); toast('Хадгаллаа'); again(); } catch (e) { toast(tmsg(e)); b.disabled = false; }
  });
  $('#fG').onsubmit = async (e) => {
    e.preventDefault(); const m = $('#mG');
    try { await api('/api/admin/entitlements', { user_id: uid, product_id: $('#gP').value, expires_at: $('#gE').value || null, note: $('#gN').value });
      toast('Эрх өглөө ✓'); again(); } catch (x) { m.className = 'msg e'; m.textContent = tmsg(x); }
  };
  const twoStep = (btn, label, fn) => { let armed = false; btn.onclick = async () => {
    if (!armed) { armed = true; btn.textContent = label; btn.classList.add('warn'); setTimeout(() => { if (armed) { armed = false; again(); } }, 5000); return; }
    armed = false; btn.disabled = true; try { await fn(); } catch (x) { toast(tmsg(x)); btn.disabled = false; } }; };
  el.querySelectorAll('[data-phdel2]').forEach((b) => twoStep(b, 'Тийм, устгах уу?', async () => { await api(`/api/admin/learners/${b.dataset.phdel2}/photo/delete`, {}); toast('Зураг устгалаа'); again(); }));
  if (!me) {
    twoStep($('#bDev'), 'Тийм, гаргах уу?', async () => { await api(`/api/admin/users/${uid}/devices/clear`, {}); toast('Гаргалаа'); again(); });
    twoStep($('#bDis'), u.disabled_at ? 'Тийм, нээх үү?' : 'Тийм, хаах уу?', async () => { await api(`/api/admin/users/${uid}/update`, { disabled: !u.disabled_at }); toast('Хадгаллаа'); again(); });
    twoStep($('#bPw'), 'Тийм, шинэ нууц үг үүсгэх үү?', async () => {
      const abc = 'abcdefghjkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint8Array(10));
      const pw = [...r].map((x) => abc[x % abc.length]).join('');
      await api(`/api/admin/users/${uid}/password`, { password: pw });
      const m = $('#mPw'); m.className = 'msg ok';
      m.innerHTML = `Түр нууц үг: <b style="font-size:18px;user-select:all">${pw}</b><br><small>Хэрэглэгчид дамжуулаад «Би» → «Нууц үг солих»-оор солиулаарай. Дахин харагдахгүй.</small>`;
      $('#bPw').textContent = '🔑 Түр нууц үг үүсгэх'; $('#bPw').disabled = false; $('#bPw').classList.remove('warn');
    });
  }
  if (u.role !== 'admin' && !me) {
    el.insertAdjacentHTML('beforeend', `<div class="card"><b>Хэрэглэгчийг устгах</b><p class="small">Бүртгэл, ахиц, эрх, ашигласан код нь бүр мөсөн устна. Буцаах боломжгүй.</p>
      <button class="btn sm ghost" id="uDel" style="color:#b3261e">🗑 Устгах</button><div id="mD" class="msg"></div></div>`);
    $('#uDel').onclick = async () => {
      if (!confirm(`${u.phone} · ${u.name || ''} хэрэглэгчийг бүр мөсөн устгах уу?`)) return;
      try { await api('/api/admin/users/' + u.id + '/delete', {}); toast('Устгалаа'); location.hash = '#/admin/users'; }
      catch (x) { $('#mD').textContent = tmsg(x); $('#mD').className = 'msg e'; }
    };
  }
}

async function admCodes(el) {
  const d = await api('/api/admin/codes');
  el.innerHTML = `<div class="card"><b>Шинэ код үүсгэх</b>
    <p class="small">Дансаар, гараар зарсан номд. Худалдан авагч «Би» хэсэгт кодоо оруулахад эрх нээгдэнэ. Код нэг удаа ашиглагдана.</p>
    <form id="fK"><div class="chips" style="flex-wrap:wrap">${PRODUCTS.map((p) => `<label class="chip"><input type="checkbox" value="${p.id}" style="width:auto;margin:0 4px 0 0">${esc(p.name)}</label>`).join('')}</div>
      <div class="row" style="margin-top:8px"><label style="flex:none;margin:0">Тоо</label><input id="kN" type="number" min="1" max="50" value="1"><button class="btn sm">Үүсгэх</button></div>
      <div id="mK" class="msg"></div></form><div id="kOut"></div></div>
  <div class="card"><b>Кодууд</b> <small class="small">(сүүлийн ${d.codes.length})</small>
    <input id="kq" placeholder="🔍 Код, утас эсвэл нэрээр хайх" style="margin:8px 0"><div class="chips"><button class="chip on" data-kf="all">Бүгд</button><button class="chip" data-kf="free">Ашиглаагүй</button><button class="chip" data-kf="used">Ашигласан</button></div>
    <ul class="list" id="kl"></ul></div>`;
  let kf = 'all';
  const norm = (x) => String(x || '').toUpperCase().replace(/[^0-9A-ZА-ЯӨҮЁ]/g, '');
  const hit = (c, q) => !q || [c.code, c.used_phone, c.used_name, c.order_phone, c.order_name].some((v) => norm(v).includes(q));
  const draw = (f) => { if (f) kf = f; f = kf; const q = norm($('#kq').value).replace(/^UG(?=[0-9A-Z]{1,8}$)/, '');
    $('#kl').innerHTML = d.codes.filter((c) => (f === 'all' || (f === 'used') === !!c.used_by) && hit(c, q)).map((c) => `<li><div class="grow"><b class="mono" style="user-select:all">${esc(c.code)}</b>
      <div class="small">${c.product_ids.split(',').map(PROD_NAME).map(esc).join(', ')} · ${esc(c.source)} · ${ubTime(c.created_at)}</div>
      ${c.order_phone ? `<div class="small">🛒 Захиалга: ${esc(c.order_phone)}${c.order_name ? ' · ' + esc(c.order_name) : ''}</div>` : ''}
      ${c.used_by ? `<div class="small">✓ <a href="#/admin/u/${c.used_by}">${esc(c.used_phone || '№' + c.used_by)}${c.used_name ? ' · ' + esc(c.used_name) : ''}</a> · ${ubTime(c.used_at)}</div>` : ''}</div>
      ${c.used_by ? '<span class="pill on">Ашигласан</span>' : `<span class="pill">Шинэ</span><button class="btn sm ghost" data-kdel="${esc(c.code)}" title="Устгах">🗑</button>`}</li>`).join('') || '<li class="small">Алга</li>';
    el.querySelectorAll('[data-kdel]').forEach((b) => b.onclick = async () => {
      if (!confirm(b.dataset.kdel + ' кодыг устгах уу?')) return;
      try { await api('/api/admin/codes/' + b.dataset.kdel + '/delete', {}); d.codes = d.codes.filter((c) => c.code !== b.dataset.kdel); draw(); toast('Устгалаа'); } catch (x) { toast(tmsg(x)); }
    }); };
  $('#kq').oninput = () => draw();
  draw('all');
  el.querySelectorAll('[data-kf]').forEach((b) => b.onclick = () => { el.querySelectorAll('[data-kf]').forEach((x) => x.classList.toggle('on', x === b)); draw(b.dataset.kf); });
  $('#fK').onsubmit = async (e) => {
    e.preventDefault(); const m = $('#mK');
    const ids = [...el.querySelectorAll('#fK input[type=checkbox]:checked')].map((x) => x.value);
    if (!ids.length) { m.className = 'msg e'; m.textContent = 'Дор хаяж нэг ном сонгоно уу.'; return; }
    try {
      const r = await api('/api/admin/codes', { product_ids: ids, count: Math.min(50, Math.max(1, +$('#kN').value || 1)), source: 'admin' });
      m.className = 'msg ok'; m.textContent = `${r.codes.length} код үүслээ (${ids.map(PROD_NAME).join(', ')}).`;
      const msgs = r.codes.map((c) => `«Үгийн гүүр» апп: ${location.origin}/#/?code=${c}\nУтасны дугаар, ${c} кодоороо нэвтэрнэ үү.\n🔐 Кодоо сайн хадгалаарай! Код анх оруулсан утасны дугаарт түгжигдэх тул бусдад бүү өгөөрэй.`);
      $('#kOut').innerHTML = `<p class="small" style="margin:8px 0 0">Доорх мессежийг хуулж Messenger/SMS-ээр илгээнэ. Хүн холбоосыг дарахад код автоматаар бөглөгдөнө.</p>
        <textarea readonly rows="${Math.min(10, r.codes.length * 3 + 1)}" style="width:100%;margin-top:8px">${esc(msgs.join('\n\n'))}</textarea>
        <button class="btn sm ghost" id="kCopy">📋 Хуулах</button>`;
      $('#kCopy').onclick = () => navigator.clipboard.writeText(msgs.join('\n\n')).then(() => toast('Хууллаа'), () => toast('Гараар хуулна уу'));
      const fresh = await api('/api/admin/codes'); d.codes = fresh.codes; draw('all');
    } catch (x) { m.className = 'msg e'; m.textContent = tmsg(x); }
  };
}

async function admEdits(el) {
  const d = await api('/api/admin/vocab/edits');
  el.innerHTML = `<div class="card"><p class="small">Үгийн утга, тайлбар, жишээг засахдаа <a href="#/words">Үгс</a> хэсгээс үгээ нээгээд утга бүрийн доорх «✎ Засах» товчийг дарна. Засвар бүх хэрэглэгчид шууд харагдана.</p></div>
  <div class="card"><b>Засварууд</b> <small class="small">(${d.edits.length})</small><ul class="list">${d.edits.map((x) => `<li><a class="grow" href="#/word/${x.vocab_id}" style="text-decoration:none;color:inherit">
      <b class="zh">${esc(x.h || '')}</b> ${esc(x.p || '')} <small class="small">· утга ${x.o} · ${ubTime(x.updated_at)}</small>
      <div class="small">${Object.entries(x.fields).map(([k, v]) => `${esc(EDF[k] || k)}: ${esc(String(v ?? '—').slice(0, 60))}`).join(' · ')}</div></a>
      <button class="btn sm ghost" data-rev="${x.vocab_id}:${x.o}">↩ Буцаах</button></li>`).join('') || '<li class="small">Засвар алга</li>'}</ul></div>`;
  el.querySelectorAll('[data-rev]').forEach((b) => b.onclick = async () => {
    const [id, o] = b.dataset.rev.split(':').map(Number);
    b.disabled = true;
    try { await api('/api/admin/vocab/revert', { vocab_id: id, o }); await editsChanged(); toast('Анхны хувилбар руу буцлаа'); admEdits(el); } catch (x) { toast(tmsg(x)); b.disabled = false; }
  });
}

// ---- Үгийн утга засах (үгийн хуудсан дээр) ----
const EDF = { mn: 'Монгол утга', e: 'Тайлбар', n: 'Тэмдэглэл', z: 'Жишээ (хятад)', zp: 'Жишээ pinyin', zm: 'Жишээ орчуулга' };
async function editsChanged() { await loadMe(); S.edits = null; S.byLevel = {}; S.words.clear(); }
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-edsense]'); if (!b || !isAdm()) return;
  ev.preventDefault();
  const [id, o] = b.dataset.edsense.split(':').map(Number);
  const w = S.words.get(id), s = w && w.s.find((x) => x.o === o); if (!s) return;
  const box = $(`#ed-${id}-${o}`);
  box.innerHTML = `<form class="adm-form">${Object.entries(EDF).map(([k, n]) => `<label>${n}</label><textarea data-k="${k}" rows="${k === 'e' ? 3 : 2}" ${k === 'z' || k === 'zp' ? 'class="zh"' : ''}>${esc(s[k] || '')}</textarea>`).join('')}
    <div class="row"><button class="btn sm" data-act="save">💾 Хадгалах</button><button class="btn sm ghost" type="button" data-act="cancel">Болих</button>
    ${s.ed ? '<button class="btn sm ghost" type="button" data-act="rev">↩ Анхны</button>' : ''}</div><div class="msg"></div></form>`;
  const f = box.querySelector('form'), msg = f.querySelector('.msg');
  f.querySelector('[data-act=cancel]').onclick = () => render();
  const rv = f.querySelector('[data-act=rev]');
  if (rv) rv.onclick = async () => { try { await api('/api/admin/vocab/revert', { vocab_id: id, o }); await editsChanged(); toast('Анхны хувилбар руу буцлаа'); render(); } catch (x) { msg.className = 'msg e'; msg.textContent = tmsg(x); } };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const body = { vocab_id: id, o };
    f.querySelectorAll('textarea').forEach((t) => { const v = t.value.trim(), k = t.dataset.k; if (v !== (s[k] || '')) body[k] = v || null; });
    if (Object.keys(body).length === 2) { msg.className = 'msg'; msg.textContent = 'Өөрчлөлт алга.'; return; }
    if (body.mn === null) { msg.className = 'msg e'; msg.textContent = 'Монгол утга хоосон байж болохгүй.'; return; }
    try { await api('/api/admin/vocab/edit', body); await editsChanged(); toast('Хадгаллаа ✓'); render(); }
    catch (x) { msg.className = 'msg e'; msg.textContent = tmsg(x); }
  };
});
