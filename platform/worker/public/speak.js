// Үгийн гүүр — дуудлага: үгээ бичээд жишээтэй ээлжлэн сонсох, өнгө аялгын муруйг загвар хэлбэртэй харьцуулах.
// Бичлэг зөвхөн төхөөрөмж дотор боловсруулагдана, сервер рүү явахгүй, хадгалагдахгүй. «Зөв, буруу» гэж дүгнэдэггүй.
'use strict';
const SPK = { ws: [], i: 0, rec: null, st: null, url: null, ctx: null, my: null, md: null, tok: null, lv: null, one: false };
const SP_N = 10, SP_MAX = 4500;
const SP_TONE = { 1: 'өндөр, тэгш', 2: 'доороос дээш өгсөнө', 3: 'намсаж буугаад эргэж өгсөнө', 4: 'дээрээс огцом бууна', 0: 'богино, сул' };
const spTone = (s) => { const d = s.normalize('NFD'); return d.includes('\u0304') ? 1 : d.includes('\u0301') ? 2 : d.includes('\u030c') ? 3 : d.includes('\u0300') ? 4 : 0; };
// ---------- Өнгө (pitch) тодорхойлох ----------
// x: моно дээж. Буцаах нь 10 мс тутмын өнгө, өөрийн дунджаас хэдэн хагас тонн зөрснөөр (дуугүй бол null)
function spPitch(x, sr) {
  const step = sr / 16000; if (step > 1.01) { const n = Math.floor(x.length / step), y = new Float32Array(n), k = Math.max(1, Math.floor(step)); for (let i = 0; i < n; i++) { const a = Math.floor(i * step); let s = 0; for (let j = 0; j < k; j++) s += x[a + j] || 0; y[i] = s / k; } x = y; sr = 16000; }
  const W = Math.round(sr * 0.032), lo = Math.floor(sr / 420), hi = Math.ceil(sr / 70), hop = Math.round(sr / 100), rms = [], f = [];
  for (let a = 0; a + W + hi < x.length; a += hop) { let e = 0; for (let i = a; i < a + W; i++) e += x[i] * x[i]; rms.push(Math.sqrt(e / W)); }
  const top = [...rms].sort((a, b) => b - a)[Math.floor(rms.length * 0.05)] || 0, gate = Math.max(0.004, top * 0.25);
  rms.forEach((r, k) => {
    if (r < gate) return f.push(null);
    const a = k * hop, c = new Float32Array(hi + 2); let best = 0;
    for (let l = lo; l <= hi; l++) { let s = 0, m = 0; for (let i = a; i < a + W; i++) { const p = x[i], q = x[i + l]; s += p * q; m += p * p + q * q; } c[l] = m ? (2 * s) / m : 0; if (c[l] > best) best = c[l]; }
    if (best < 0.6) return f.push(null);
    let l = lo + 1; while (l < hi && !(c[l] >= best * 0.9 && c[l] >= c[l - 1] && c[l] >= c[l + 1])) l++;
    const d = c[l - 1] - 2 * c[l] + c[l + 1]; f.push(sr / (l + (d ? (0.5 * (c[l - 1] - c[l + 1])) / d : 0)));
  });
  const v = f.filter(Boolean).sort((a, b) => a - b); if (v.length < 8) return null;
  const med = v[v.length >> 1]; let g = f.map((y) => { if (!y) return null; const s = 12 * Math.log2(y / med); return s > 10 ? s - 12 : s < -14 ? s + 12 : s; });
  g = g.map((y, i) => { if (y == null) return null; const n = g.slice(Math.max(0, i - 2), i + 3).filter((z) => z != null).sort((a, b) => a - b); return n.length < 3 ? null : n[n.length >> 1]; });
  // 0.35 сек-ээс урт завсраар таслаад хамгийн урт хэсгийг авна (хоёр удаа хэлсэн, чимээ орсон үед)
  let a = -1, last = -1, bA = 0, bB = -1; const end = () => { if (a >= 0 && last - a > bB - bA) { bA = a; bB = last; } };
  g.forEach((y, i) => { if (y == null) return; if (a < 0 || i - last > 35) { end(); a = i; } last = i; }); end();
  return bB - bA < 8 ? null : g.slice(bA, bB + 1);
}
// Аялгын загвар хэлбэр (сурах бичгийн 5 түвшний тэмдэглэгээ: 55, 35, 214, 51), үе бүрт ижил урттай. 3+3 бол эхнийх нь 2 болно, 3-р аялга дунд нь 21.
function spModelCurve(syl) {
  const t = syl.map(spTone), n = t.length, out = [];
  t.forEach((x, i) => {
    if (x === 3 && t[i + 1] === 3) x = 2;
    const k = { 1: [5, 5], 2: [3, 3.3, 5], 3: i === n - 1 ? [2.2, 1, 1, 3.6] : [2.2, 1.2, 1], 4: [5, 4, 1], 0: t[i - 1] === 3 ? [3.6, 3.6] : t[i - 1] === 4 ? [1.4, 1.2] : [2.6, 2.2] }[x], N = x ? 24 : 14;
    for (let j = 0; j < N; j++) { const q = (j / (N - 1)) * (k.length - 1), a = Math.min(k.length - 2, Math.floor(q)); out.push((k[a] + (k[a + 1] - k[a]) * (q - a) - 3) * 2.5); }
    if (i < n - 1) out.push(null, null, null);
  });
  return out;
}
function spCurve(sets) {
  const W = 320, H = 130, all = sets.flatMap((s) => s.p || []).filter((y) => y != null), mx = Math.max(4, ...all) + 1, mn = Math.min(-4, ...all) - 1;
  const path = (p) => { let d = '', up = true, gap = 0; p.forEach((y, i) => { if (y == null) { if (++gap > 2) up = true; return; } gap = 0; d += `${up ? 'M' : 'L'}${(8 + (i / (p.length - 1)) * (W - 16)).toFixed(1)} ${(H - 8 - ((y - mn) / (mx - mn)) * (H - 16)).toFixed(1)}`; up = false; }); return d; };
  return `<svg class="sp-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Өнгө аялгын муруй">${sets.map((s) => (s.p ? `<path class="${s.c}" d="${path(s.p)}"/>` : '')).join('')}</svg>`;
}
async function spDecode(buf) {
  const b = await new Promise((ok, no) => { const r = SPK.ctx.decodeAudioData(buf, ok, no); if (r && r.catch) r.catch(no); });
  return { x: b.getChannelData(0), sr: b.sampleRate };
}
// ---------- Бичлэг ----------
function speakStop() {
  SPK.tok = null; clearTimeout(SPK.tm); if (SPK.rec && SPK.rec.state !== 'inactive') { SPK.rec.onstop = null; try { SPK.rec.stop(); } catch { /* зогссон */ } } SPK.rec = null;
  if (SPK.st) { SPK.st.getTracks().forEach((t) => t.stop()); SPK.st = null; }
  if (SPK.url) { URL.revokeObjectURL(SPK.url); SPK.url = null; } SPK.my = null;
  if (SPK.on) { SPK.on = false; player.pause(); if ('speechSynthesis' in window) speechSynthesis.cancel(); }
}
const spMicErr = (e) => ({ NotAllowedError: 'Микрофоны зөвшөөрөл өгөөгүй байна. Дахин дарж «Зөвшөөрөх»-ийг сонгоно уу. Асуухгүй байвал утасныхаа тохиргооноос микрофоныг нээнэ үү.', NotFoundError: 'Микрофон олдсонгүй.', NotReadableError: 'Микрофоныг өөр апп ашиглаж байна.' }[e && e.name] || 'Бичлэг эхэлсэнгүй. Дахин оролдоно уу.');
async function spRec() {
  if (SPK.rec) { clearTimeout(SPK.tm); if (SPK.rec.state === 'recording') SPK.rec.stop(); return; }
  if (!navigator.mediaDevices || !window.MediaRecorder) return spMsg('Энэ хөтөч дуу бичиж чадахгүй. Аппыг Safari эсвэл Chrome-оор нээнэ үү.');
  if (SPK.tok) return; const tok = (SPK.tok = {}), b = $('#spMic'); player.pause(); if ('speechSynthesis' in window) speechSynthesis.cancel();
  SPK.ctx = SPK.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (SPK.ctx.state !== 'running') SPK.ctx.resume().catch(() => {});
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch (e) { if (SPK.tok === tok) { SPK.tok = null; spMsg(spMicErr(e)); } return; }
  if (SPK.tok !== tok) return st.getTracks().forEach((t) => t.stop());
  SPK.st = st; const parts = []; let rec;
  try { rec = SPK.rec = new MediaRecorder(st); rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); }; rec.onstop = () => spGot(new Blob(parts, { type: rec.mimeType || 'audio/mp4' }), tok); rec.start(); } catch (e) { speakStop(); return spMsg(spMicErr()); }
  b.classList.add('rec'); b.innerHTML = '⏹ <span>Дуусгах</span>'; spMsg('Бичиж байна. Үгээ хэлээрэй…'); SPK.tm = setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, SP_MAX);
}
async function spGot(blob, tok) {
  if (SPK.tok !== tok) return; SPK.st.getTracks().forEach((t) => t.stop()); SPK.st = null; SPK.rec = null;
  if (SPK.url) URL.revokeObjectURL(SPK.url); SPK.url = URL.createObjectURL(blob); SPK.my = null;
  const b = $('#spMic'); b.classList.remove('rec'); b.innerHTML = '🎤 <span>Дахин бичих</span>';
  let quiet = false; try { const d = await spDecode(await blob.arrayBuffer()); let m = 0; for (let i = 0; i < d.x.length; i += 8) m = Math.max(m, Math.abs(d.x[i])); quiet = m < 0.01; SPK.my = quiet ? null : spPitch(d.x, d.sr); } catch { /* муруйгүй ч сонсож болно */ }
  if (SPK.tok !== tok) return; SPK.tok = null; SPK.said = (SPK.said || new Set()).add(SPK.ws[SPK.i].id);
  $('#spAct').innerHTML = '<button class="btn ghost" id="spMe">▶ Миний хоолой</button><button class="btn ghost" id="spAb">⇄ Ээлжлэн сонсох</button>';
  $('#spMe').onclick = () => spPlay([SPK.url]); $('#spAb').onclick = () => spPlay(['model', SPK.url]);
  spDraw(); spMsg(quiet ? 'Дуу бараг сонсогдсонгүй. Утсаа ойртуулаад дахин бичээрэй.' : SPK.my ? 'Хэлбэрийг нь харьцуулаарай: хаана өгсөж, хаана бууж байна вэ? Яг давхцах албагүй, муруй ойролцоо гардаг.' : 'Өнгийг нь тодорхойлж чадсангүй. Чимээгүй газар арай тод хэлж үзээрэй. Хоолойгоо сонсож болно.');
}
const spMsg = (t) => { const e = $('#spMsg'); if (e) e.textContent = t; };
const spDraw = () => { const e = $('#spC'); if (!e) return; e.innerHTML = SPK.md || SPK.my ? `${spCurve([{ p: SPK.md, c: 'md' }, { p: SPK.my, c: 'my' }])}<div class="sp-lg"><span class="md">Байх ёстой хэлбэр</span>${SPK.my ? '<span class="my">Таных</span>' : ''}</div>` : ''; };
// Жишээ дуу: хэрэглэгчийн «Би» хэсэгт сонгосон хоолойгоор (төхөөрөмжийнх эсвэл аппын бичлэг)
const spClip = () => SPK.model && !(voiceMode() === 'device' && 'speechSynthesis' in window && zhVoice);
const spVoice = (h) => new Promise((ok) => { if (!('speechSynthesis' in window)) return ok(say(h)); const u = new SpeechSynthesisUtterance(h); u.lang = 'zh-CN'; u.rate = 0.85; if (zhVoice) u.voice = zhVoice; SPK.u = u; u.onend = u.onerror = ok; setTimeout(ok, 5000); speechSynthesis.speak(u); });
async function spPlay(us) {
  if (SPK.rec || SPK.tok) return; SPK.on = true; const w = SPK.ws[SPK.i], t = (SPK.pt = {});
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  try { for (const u of us) { if ( SPK.pt !== t || !SPK.on || SPK.ws[SPK.i] !== w) return; player.pause(); const r = u === 'model' ? pyRead(w.h, w.p) : null; if (u === 'model' && !(r && r.clip) && !spClip()) { await spVoice(r ? r.z : w.h); continue; } player.src = r && r.clip ? r.clip : u === 'model' ? SPK.model : u; player.currentTime = 0; await new Promise((ok, no) => { player.onended = ok; player.onerror = no; player.play().catch(no); }); await new Promise((r) => setTimeout(r, 250)); } } catch (e) { if (SPK.pt === t && e && e.name === 'NotAllowedError') toast('Дуу эхэлсэнгүй. Дахин дарна уу.'); } finally { if (SPK.pt === t) player.onended = player.onerror = null; }
}
// ---------- Дэлгэц ----------
async function viewSpeak(parts) {
  speakStop();
  if (!hasApp() || !S.learner) { app().innerHTML = `<a class="back" href="#/games">← Дасгал</a><h1>🎤 Дуудлага</h1>${lockBanner()}`; return; }
  const here = location.hash, id = +parts[1] || 0; app().innerHTML = '<div class="empty">Ачаалж байна…</div>';
  const open = LEVELS_SP().filter(lvOpen); if (!open.length) { app().innerHTML = '<a class="back" href="#/games">← Дасгал</a><h1>🎤 Дуудлага</h1><div class="empty">Энэ хэсэг HSK түвшний үгтэй. Номоо бүртгүүлэхэд нээгдэнэ.<br><a class="more" href="#/library">Ном үзэх</a></div>'; return; }
  if (!open.includes(SPK.lv)) SPK.lv = open.includes(fcLv()) ? fcLv() : open[0];
  try { await loadLevel(id ? lvOfId(id).id : SPK.lv); } catch (e) { if (location.hash !== here) return; app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button></div>`; $('#retry').onclick = () => viewSpeak(parts); return; }
  if (location.hash !== here) return;
  if (id && id <= 11000 && S.words.has(id)) { Object.assign(SPK, { one: true, ws: [S.words.get(id)], i: 0 }); return spShow(); }
  const said = SPK.said || new Set(), pool = S.byLevel[SPK.lv].filter((r) => !r.x && r.id <= 11000).map((r) => S.words.get(r.id)).filter((w) => w && [...w.h].length > 1 && [...w.h].length <= 4), fresh = pool.filter((w) => !said.has(w.id));
  Object.assign(SPK, { one: false, ws: shuffle([...(fresh.length >= SP_N ? fresh : pool)]).slice(0, SP_N), i: 0, open }); spShow();
}
const LEVELS_SP = () => ['1', '2', '3', '4', '5', '6', '7-9'];
function spShow() {
  speakStop(); const w = SPK.ws[SPK.i], syl = w.p.split('/')[0].split(/[\s'’\-]+/).flatMap((t) => (pySplit(t) || [[0, t.length]]).map(([a, b]) => t.slice(a, b))).filter(Boolean); SPK.md = spModelCurve(syl); SPK.model = null;
  app().innerHTML = `${SPK.one ? '<a class="back" href="javascript:history.back()">← Буцах</a>' : `<a class="back" href="#/games">← Дасгал</a><h1>🎤 Дуудлага</h1><div class="chips">${SPK.open.map((l) => `<button class="chip ${SPK.lv === l ? 'on' : ''}" data-spl="${l}">HSK ${l}</button>`).join('')}</div><p class="small">${SPK.i + 1} / ${SPK.ws.length}</p>`}
  <div class="card hero sp"><div class="h zh">${esc(w.h)}</div><div class="p">${esc(w.p)}</div><div class="small">${esc((w.s[0] || {}).mn || '')}</div>
    <div class="sp-t">${syl.map((s) => `<span><b>${esc(s)}</b>${spTone(s) ? spTone(s) + '-р аялга: ' : ''}${SP_TONE[spTone(s)]}</span>`).join('')}</div>
    <div id="spC" class="sp-c"></div><p id="spMsg" class="small" aria-live="polite">Эхлээд жишээг сонсоод, дараа нь микрофон дарж хэлээрэй.</p>
    <div class="row"><button class="btn ghost" id="spMo">🔊 Жишээ</button><button class="btn" id="spMic">🎤 <span>Бичих</span></button></div><div class="row" id="spAct"></div></div>
  ${SPK.one ? '<a class="btn ghost" href="#/speak" style="text-align:center;text-decoration:none">Өөр үгсээр дасгал хийх</a>' : `<button class="btn ghost" id="spNx">${SPK.i + 1 < SPK.ws.length ? 'Дараагийн үг' : 'Шинэ 10 үг'}</button>`}
  <p class="small sp-n">Бичлэг тань зөвхөн энэ утсан дээр боловсруулагдана, хаашаа ч илгээгдэхгүй, хадгалагдахгүй. Апп нь дуудлагыг тань үнэлж дүгнэхгүй, жишээтэй харьцуулж харуулна.</p>`;
  app().scrollTop = 0; $('#spMic').onclick = spRec; $('#spMo').onclick = () => spPlay(['model']);
  const nx = $('#spNx'); if (nx) nx.onclick = () => { if (SPK.i + 1 < SPK.ws.length) { SPK.i++; spShow(); } else viewSpeak(['speak']); };
  document.querySelectorAll('[data-spl]').forEach((b) => (b.onclick = () => { SPK.lv = b.dataset.spl; viewSpeak(['speak']); }));
  spModel(w); spDraw();
}
async function spModel(w) {
  if (SPK.model) return;
  try {
    const u = (await audioPack(w.id)).get(0); if (SPK.ws[SPK.i] === w) SPK.model = u;
  } catch { /* жишээ бичлэггүй бол төхөөрөмжийн хоолойгоор */ }
}
const spLink = (id) => (hasApp() && S.learner && id <= 11000 ? `<a class="btn ghost" href="#/speak/${id}" style="text-align:center;text-decoration:none">🎤 Дуудлагаа бичиж харьцуулах</a>` : '');
