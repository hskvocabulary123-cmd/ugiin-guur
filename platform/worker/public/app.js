// Үгийн гүүр — сурах апп (2-р үе шат: Нүүр, Үгийн сан, Номын сан, Би).
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEV = localStorage.ug_dev || (localStorage.ug_dev = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));

const LEVELS = [
  { id: '1', name: 'HSK 1', n: 300, c: 'l1', from: 1, to: 300 },
  { id: '2', name: 'HSK 2', n: 200, c: 'l2', from: 301, to: 500 },
  { id: '3', name: 'HSK 3', n: 500, c: 'l3', from: 501, to: 1000 },
  { id: '4', name: 'HSK 4', n: 1000, c: 'l4', from: 1001, to: 2000 },
  { id: '5', name: 'HSK 5', n: 1600, c: 'l5', from: 2001, to: 3600 },
  { id: '6', name: 'HSK 6', n: 1800, c: 'l6', from: 3601, to: 5400 },
  { id: '7-9', name: 'HSK 7–9', n: 5600, c: 'l79', from: 5401, to: 11000 },
  { id: 'mine', name: 'Уул уурхай', n: 410, c: 'lmine', from: 20001, to: 20410, term: '⛏️' },
  { id: 'build', name: 'Барилга · Зам · Гүүр', n: 680, c: 'lbuild', from: 21001, to: 21680, term: '🏗️' },
  { id: 'biz', name: 'Бизнес', n: 516, c: 'lbiz', from: 22001, to: 22516, term: '💼' },
];
const lvOfId = (id) => LEVELS.find((l) => id >= l.from && id <= l.to);
const lvCls = (lv) => (lv === '7-9' ? '79' : lv);
const LVN = { mine: 'Уул уурхай', build: 'Барилга', biz: 'Бизнес' };
const lvName = (lv) => LVN[lv] || (lv === '7-9' ? 'HSK 7–9' : 'HSK ' + lv);

const POS = { 名: 'Нэр үг', 动: 'Үйл үг', 形: 'Тэмдэг нэр', 副: 'Дайвар үг', 代: 'Төлөөний үг', 介: 'Угтвар үг', 连: 'Холбоос үг', 助: 'Туслах үг',
  量: 'Тоолуур үг', 数: 'Тооны нэр', 叹: 'Аялга үг', 拟声: 'Авиа дуурайх үг', 前缀: 'Өмнөх залгавар', 后缀: 'Дагавар', 数量: 'Тоо-тоолуурын хэлц', 短语: 'Хэлц үг' };
const PRODUCTS = [
  { id: 'b1', name: 'HSK 1–4', sub: '1-р боть', c: 'var(--l1)' },
  { id: 'b2', name: 'HSK 5–6', sub: '2-р боть', c: 'var(--l5)' },
  { id: 'b3', name: 'HSK 7–9 (I)', sub: '3-р боть', c: 'var(--l6)' },
  { id: 'b4', name: 'HSK 7–9 (II)', sub: '4-р боть', c: 'var(--l79)' },
  { id: 'biz', name: 'Бизнесийн мэргэжлийн орчуулга', sub: 'Монгол·Хятад·Англи', c: '#2f7d5b' },
  { id: 'mine', name: 'Уул уурхайн мэргэжлийн толь', sub: 'Толь бичиг', c: '#8a6d3b' },
  { id: 'build', name: 'Барилга · Зам · Гүүрийн толь', sub: 'Толь бичиг', c: '#5f6f69' },
];
const SHOP = 'https://hskvocabulary123-cmd.github.io/ugiin-guur/';
// Профайл зураг байвал зураг, үгүй бол амьтны дүрс. x: {id, avatar, photo_v} эсвэл шилдгийн мөр {avatar, photo}
function avHtml(x, size = 28) {
  const src = x && (x.photo || (x.photo_v ? `/api/photo/${x.id}?v=${x.photo_v}` : null));
  return src ? `<img class="av-img" src="${esc(src)}" alt="" width="${size}" height="${size}" loading="lazy" style="width:${size}px;height:${size}px">`
    : avDrawn(x && x.avatar) ? avHead(x && x.avatar, size, size >= 44)
    : `<span class="av-emo" style="font-size:${Math.round(size * 0.8)}px">${esc(x.avatar)}</span>`;
}
// Сонгосон зургийг төвөөс нь дөрвөлжин тайрч 160×160 JPEG болгоно (≈10 KB)
async function photoDataUrl(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const s = Math.min(img.naturalWidth, img.naturalHeight), N = 160;
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
    g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, N, N);
    for (const q of [0.85, 0.7, 0.55]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 55000) return d; }
    throw new Error('photo');
  } finally { URL.revokeObjectURL(url); }
}

const T = { credentials: 'Утас эсвэл нууц үг буруу байна.', phone: 'Утасны дугаараа зөв оруулна уу (8 орон).', name: 'Нэрээ оруулна уу.',
  password: 'Нууц үг 8-аас дээш тэмдэгт байна.', phone_taken: 'Энэ дугаараар бүртгэл аль хэдийн байна. Нэвтэрнэ үү.',
  rate_limited: 'Хэт олон оролдлого. Түр хүлээгээд дахин оролдоно уу.', code_invalid: 'Код олдсонгүй. Дахин шалгана уу.',
  code_used: 'Энэ кодыг өөр хүн ашигласан байна.', code_other_phone: 'Энэ код өөр утасны дугаарт бүртгэлтэй. Кодоо анх оруулсан дугаараа бичнэ үү.',
  phone_exists: 'Энэ дугаар өмнө нь бүртгэлтэй. Өмнөх кодоороо нэвтрээд «Би» хэсэгт шинэ кодоо нэмнэ үү.', code_already_yours: 'Энэ код таны аккаунтад аль хэдийн идэвхжсэн.',
  learner_limit: 'Нэг аккаунтад нэг профайл байна.', nickname: 'Нэр оруулна уу.', favorites_limit: 'Хадгалсан үг 2000-аас хэтэрч болохгүй.',
  unauthorized: 'Дахин нэвтэрнэ үү.', no_access: 'Энэ хэсэг нээгдээгүй байна.', offline: 'Интернэт холболтоо шалгана уу.', server: 'Алдаа гарлаа. Дахин оролдоно уу.' };

// ---------- API ----------
async function api(path, body, keep) {
  let r, j; const ac = new AbortController(), tm = keep ? 0 : setTimeout(() => ac.abort(), 30000); // сүлжээ гацвал мөнхөд хүлээхгүй
  try {
    r = await fetch(path, { signal: ac.signal, ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: !!keep } : { credentials: 'same-origin' }) });
    j = await r.json().catch((e) => { if (r.ok) throw e; return {}; });
  } catch { throw new Error('offline'); } finally { clearTimeout(tm); }
  // Ашиглаж байх үед нэвтрэлт дууссан (өөр төхөөрөмжөөс орсон): шалтгааныг нь харуулж нэвтрэх хуудас руу
  if (r.status === 401 && j.error === 'unauthorized' && S.me && !path.startsWith('/api/me')) { S.me = null; S.signedOut = true; delete localStorage.ug_in; setTimeout(render, 0); }
  if (!r.ok) throw new Error(j.error || 'server');
  return j;
}
// Том файл (дуу) татах: idle мс турш өгөгдөл ирэхгүй бол зогсоно, удаан ч ирсээр байвал хүлээнэ
async function netBuf(url, pct, idle = 20000) {
  const ac = new AbortController(); let tm; const tick = () => { clearTimeout(tm); tm = setTimeout(() => ac.abort(), idle); };
  try {
    tick(); const r = await fetch(url, { credentials: 'same-origin', signal: ac.signal }); if (!r.ok) throw new Error('server');
    if (!r.body || !r.body.getReader) return await r.arrayBuffer();
    const all = +r.headers.get('content-length') || 0, rd = r.body.getReader(), ps = []; let n = 0;
    for (;;) { tick(); const { done, value } = await rd.read(); if (done) break; ps.push(value); n += value.length; if (pct && all) pct(Math.min(100, Math.round((n / all) * 100))); }
    return await new Blob(ps).arrayBuffer();
  } catch (e) { throw e.message === 'server' ? e : new Error('offline'); } finally { clearTimeout(tm); }
}
const tmsg = (e) => T[e && e.message] || T.server;
let toastT;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hide'), 2600); }

// ---------- State ----------
const S = { edits: null, me: null, learner: null, favs: new Set(), favsFor: null, words: new Map(), byLevel: {}, loading: {}, demo: false };
const isAdm = () => !!(S.me && S.me.user.role === 'admin');
const lvOpen = (id) => isAdm() || !!(S.me && (S.me.access.levels || []).includes(id));
const openLevels = () => LEVELS.filter((l) => lvOpen(l.id)).map((l) => l.id);
const accKey = () => (isAdm() ? 'adm' : ((S.me && S.me.access.levels) || []).join('.') + '_' + ((S.me && S.me.access.r79) || []).map((r) => r.join('-')).join('.'));
const hasApp = () => !!(S.me && (S.me.access.app || S.me.user.role === 'admin'));

async function loadMe() {
  // Зөвхөн сервер «нэвтрээгүй» гэвэл нэвтрэх хуудас руу. Серверийн түр алдаанд хэрэглэгчийг гаргахгүй.
  try { S.me = await api('/api/me'); } catch (e) { if (e.message !== 'unauthorized') throw e; S.me = null; }
  // Өмнө нь нэвтэрсэн төхөөрөмж гэнэт гарсан бол (өөр төхөөрөмжөөс нэвтэрсэн, хугацаа дууссан) шалтгааныг нь харуулна
  if (!S.me) { if (localStorage.ug_in === '1') { S.signedOut = true; delete localStorage.ug_in; } return; }
  localStorage.ug_in = '1'; S.signedOut = false;
  const ls = S.me.learners;
  const saved = +localStorage.ug_learner;
  S.learner = ls.find((l) => l.id === saved) || ls[0] || null;
  if (S.learner && S.favsFor !== S.learner.id) {
    try { S.favs = new Set((await api('/api/favorites?learner_id=' + S.learner.id)).ids); S.favsFor = S.learner.id; } catch { S.favs = new Set(); }
  }
}
function setLearner(id) { localStorage.ug_learner = id; S.favsFor = null; loadMe().then(render); }

// Үгийн сан: түвшин бүрийг хэрэгтэй үед татна (хөтөч 1 өдөр кэшлэнэ)
function addItems(fileLv, items) {
  const ids = [];
  for (const it of items) {
    const senses = it.s.map((s) => { const f = S.edits && S.edits.get(it.id + ':' + s.o); return f ? { ...s, ...f, sl: fileLv, ed: 1 } : { ...s, sl: fileLv }; });
    const w = S.words.get(it.id);
    if (w) {
      for (const s of senses) if (!w.s.some((o) => o.o === s.o)) w.s.push(s);
      w.s.sort((a, b) => a.o - b.o);
    } else {
      S.words.set(it.id, { id: it.id, h: it.h, k: it.k, p: it.p, q: it.q, lv: it.lv, g: it.g, s: senses, mnl: '' });
    }
    const ww = S.words.get(it.id);
    ww.mnl = ww.s.map((s) => s.mn || '').join(' | ').toLowerCase();
    ids.push({ id: it.id, x: it.x });
  }
  return ids;
}
// Админы засварууд (утга, тайлбар, жишээ) — үндсэн өгөгдөл дээр давхарлана
async function loadEdits() {
  if (S.edits) return;
  const v = (S.me && S.me.edits_version) || '0';
  try { const d = await api('/api/vocab-edits?v=' + encodeURIComponent(v) + (hasApp() ? '' : '&d=1')); S.edits = new Map(d.edits.map((x) => [x.id + ':' + x.o, x.f])); }
  catch { S.edits = new Map(); }
}
function loadLevel(lv) {
  if (S.byLevel[lv]) return Promise.resolve(S.byLevel[lv]);
  if (S.loading[lv]) return S.loading[lv];
  const url = lv === 'demo' ? '/api/demo' : '/api/vocab/' + lv + '?v=' + encodeURIComponent((S.me && S.me.data_version) || '0') + '&a=' + encodeURIComponent(accKey());
  S.loading[lv] = loadEdits().then(() => api(url)).then((d) => { S.byLevel[lv] = addItems(lv === 'demo' ? '1' : lv, d.items); delete S.loading[lv]; return S.byLevel[lv]; })
    .catch((e) => { delete S.loading[lv]; throw e; });
  return S.loading[lv];
}
const levelsAvail = () => (hasApp() ? openLevels() : ['demo']);

// ---------- Search ----------
const CJK = /[㐀-鿿]/;
const CYR = /[Ѐ-ӿ]/;
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ü/g, 'v').toLowerCase().replace(/[^a-z]/g, '');
const toned = (s) => s.toLowerCase().normalize('NFC').replace(/[\s'·-]/g, '');
function matcher(q) {
  q = q.trim();
  if (!q) return null;
  if (CJK.test(q)) return (w) => (w.h === q ? 3 : w.h.startsWith(q) ? 2 : w.h.includes(q) ? 1 : 0);
  if (CYR.test(q)) {
    const t = q.toLowerCase();
    return (w) => { const i = w.mnl.indexOf(t); if (i < 0) return 0; return i === 0 || /[\s|,;(]/.test(w.mnl[i - 1]) ? 2 : 1; };
  }
  const hasTone = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(q);
  if (hasTone) { const t = toned(q); return (w) => { const p = toned(w.p); return p === t ? 3 : p.startsWith(t) ? 2 : p.includes(t) ? 1 : 0; }; }
  const t = plain(q.replace(/[1-5]/g, ''));
  if (!t) return null;
  return (w) => { const p = w.q.replace(/[^a-z]/g, ''); return p === t ? 3 : p.startsWith(t) ? 2 : p.includes(t) ? 1 : 0; };
}

// ---------- Speech (түр: хөтчийн дуу хоолой; 4-р шатанд жинхэнэ аудио) ----------
let zhVoice;
// Хамгийн сайн хятад (мандарин) хоолойг сонгоно: Neural/Enhanced/Premium > zh-CN > бусад zh
function pickVoice() {
  const v = speechSynthesis.getVoices().filter((x) => /^zh/i.test(x.lang) && !/HK|yue|Cantonese|粤/i.test(x.lang + x.name));
  const score = (x) => (/zh[-_]CN/i.test(x.lang) ? 10 : /TW/i.test(x.lang) ? 2 : 5) + (/Natural|Neural|Online|Premium|Enhanced|Xiaoxiao|Google/i.test(x.name) ? 8 : 0) + (/Tingting|Lili|Lilian|Yaoyao|Huihui/i.test(x.name) ? 3 : 0);
  zhVoice = v.sort((a, b) => score(b) - score(a))[0];
}
// Дуудлага: 'device' = төхөөрөмжийн хоолой (анхдагч), 'app' = апп-ын бичлэг
const voiceMode = () => localStorage.ug_voice || 'device';
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text) {
  if (!('speechSynthesis' in window)) return toast('Энэ төхөөрөмж дуудлага тоглуулах боломжгүй.');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'zh-CN'; u.rate = 0.85; if (zhVoice) u.voice = zhVoice;
  if (!zhVoice && speechSynthesis.getVoices().length) toast('Төхөөрөмжид хятад дуу хоолой суугаагүй байж магадгүй.');
  speechSynthesis.speak(u);
}

// ---------- Жинхэнэ аудио: /audio/<id>.bin = [u16 n][(u16 утга, u32 урт)×n][MP3×n] ----------
const AUD = new Map();
function audioPack(id) {
  if (id > 11000) return Promise.reject(new Error('no_audio'));
  if (!AUD.has(id)) AUD.set(id, netBuf('/audio/' + id + '.bin?v=1', null, 8000)
    .then((buf) => {
      const dv = new DataView(buf), n = dv.getUint16(0, true), m = new Map();
      let off = 2 + 6 * n;
      for (let i = 0; i < n; i++) { const o = dv.getUint16(2 + 6 * i, true), len = dv.getUint32(4 + 6 * i, true); m.set(o, URL.createObjectURL(new Blob([buf.slice(off, off + len)], { type: 'audio/mpeg' }))); off += len; }
      return m;
    })
    .catch((e) => { AUD.delete(id); throw e; }));
  if (AUD.size > 300) { const k = AUD.keys().next().value; AUD.get(k).then((m) => m.forEach((u) => URL.revokeObjectURL(u))).catch(() => {}); AUD.delete(k); }
  return AUD.get(id);
}
const player = new Audio();
let unlocked = false;
// iPhone: эхний хүрэлтээр тоглуулагчийг «нээнэ», дараа нь автоматаар тоглуулж болно
document.addEventListener('pointerdown', () => {
  if (unlocked) return; unlocked = true;
  player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABAAZGF0YQAAAAA='; player.play().catch(() => {});
}, { capture: true });
async function play(id, o, text, p) {
  const w = o ? null : S.words.get(id), r = o || !text ? null : pyRead(text, p || (w && w.h === text ? w.p : '')); // олон дуудлагатай ганц ханз
  if (r && (voiceMode() === 'device' || PY_HG.has(text))) return pySay(r, text);
  if (voiceMode() === 'device' && text && 'speechSynthesis' in window && (zhVoice || speechSynthesis.getVoices().length === 0)) { say(text); return; }
  try {
    const m = await audioPack(id);
    const u = m.get(o); if (!u) throw new Error('no_clip');
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    player.pause(); player.src = u; player.currentTime = 0;
    await player.play();
  } catch (e) { if (text) say(text); }
}
const prefetchAudio = (id) => (voiceMode() === 'device' && zhVoice ? null : audioPack(id).catch(() => {}));

async function toggleFav(id) {
  if (!S.learner) return toast('Эхлээд нэвтэрнэ үү.');
  const on = !S.favs.has(id);
  on ? S.favs.add(id) : S.favs.delete(id);
  document.querySelectorAll(`[data-fav="${id}"]`).forEach((b) => { b.classList.toggle('fav', on); b.textContent = on ? '♥' : '♡'; });
  try { await api('/api/favorites', { learner_id: S.learner.id, vocab_id: id, on }); }
  catch (e) { on ? S.favs.delete(id) : S.favs.add(id); toast(tmsg(e)); render(); }
}

// ---------- Views ----------
const app = () => $('#app');
// Хүлээх хооронд хэрэглэгч өөр хуудас руу орсон бол false: шинэ хуудсыг нь дарж бичихгүй
const stay = () => { const h = location.hash, m = !!S.me; return () => location.hash === h && !!S.me === m; };
function errBox(e, again) {
  app().innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button> <a class="more" href="#/">Нүүр</a></div>`; $('#retry').onclick = again || render;
}
// Тоглоом, шалгалтын дүн. Интернэтгүй үед утсанд хадгалаад, холбогдмогц илгээнэ.
const unsent = () => { try { return JSON.parse(localStorage.ug_unsent || '[]'); } catch { return []; } };
const unsentSet = (a) => { try { a.length ? (localStorage.ug_unsent = JSON.stringify(a.slice(-20))) : delete localStorage.ug_unsent; } catch { /* дүүрсэн */ } };
async function saveQuiz(b) {
  try { const x = await api('/api/quiz/result', b); quizSync(); return x; }
  catch (e) { if (['offline', 'server', 'unauthorized'].includes(e.message)) { unsentSet([...unsent(), { b, d: ubDateClient(Date.now()), n: 0 }]); e.kept = true; } throw e; }
}
const quizErr = (e) => tmsg(e) + (e.kept ? ' Дүнг утсанд тань хадгаллаа, холбогдмогц өөрөө илгээнэ.' : '');
let syncing = false;
async function quizSync() {
  if (syncing || !S.me || !unsent().length) return; syncing = true;
  try { for (const x of unsent()) {
    const mine = S.me && S.me.learners.some((l) => l.id === x.b.learner_id), old = x.b.quiz_type === 'daily' && x.d !== ubDateClient(Date.now()); // өчигдрийн сорил өнөөдрийнхийг эзлэхгүй
    if (mine && !old) try { await api('/api/quiz/result', x.b); S.qs = null; } catch (e) { if (['offline', 'unauthorized'].includes(e.message) || (e.message === 'server' && ++x.n < 5)) { unsentSet(unsent().map((y, i) => (i ? y : x))); break; } }
    unsentSet(unsent().slice(1));
  } } finally { syncing = false; }
}
const route = () => { const h = location.hash.replace(/^#\/?/, ''); const [p, qs] = h.split('?'); return { parts: p.split('/').filter(Boolean), qs: new URLSearchParams(qs || '') }; };

function header() {
  const u = S.me.user, l = S.learner;
  const sel = S.me.learners.length > 1
    ? `<select id="lsel" aria-label="Профайл">${S.me.learners.map((x) => `<option value="${x.id}" ${l && x.id === l.id ? 'selected' : ''}>${esc(x.nickname)}</option>`).join('')}</select>` : '';
  return `<div class="top"><button type="button" class="avatar" data-avpick aria-label="Аватар солих">${avHtml(l, 48)}</button>
    <div class="who"><small class="small">Сайн байна уу,</small><b>${esc(l ? l.nickname : u.name)}!</b></div>${sel}</div>`;
}
function lockBanner() {
  if (hasApp()) return '';
  return `<div class="banner"><b>🔒 Апп одоогоор хаалттай</b>Үгийн гүүр номын аль нэгийг худалдаж авсны дараа ирэх <b style="display:inline">UG-XXXX-XXXX</b> кодыг
    <a href="#/me">«Би» хэсэгт</a> оруулахад тухайн номын түвшний үгс нээгдэнэ. Одоогоор 50 үгийн үзүүлэн үзэж болно. <a href="${SHOP}" target="_blank" rel="noopener">Ном худалдаж авах →</a></div>`;
}

// ---------- Утсанд суулгах ----------
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => { localStorage.ug_installed = '1'; document.querySelectorAll('.inst').forEach((x) => x.remove()); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const IS_AND = /android/i.test(navigator.userAgent);
const shareIc = '<svg class="inst-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M7 11H5v9h14v-9h-2"/></svg>';
// Нүүр хуудасны богино санал: дарахад алхмууд нээгдэнэ. Android (Chrome) дээр боломжтой бол шууд суулгана.
function installCard() {
  if (isStandalone() || localStorage.ug_installed) return '';
  return `<button type="button" class="inst" data-install><span class="inst-app zh">词</span><span class="inst-t"><b>Утсандаа суулгах</b><small>Нүүр дэлгэцээсээ нэг даралтаар ороорой</small></span><span class="inst-go">Суулгах</span></button>`;
}
function installSteps(os) {
  const st = (n, t) => `<div class="inst-step"><span class="inst-n">${n}</span><p>${t}</p></div>`;
  const en = (t) => ` <span class="inst-en">(${t})</span>`;
  if (os === 'ios') return st(1, 'Safari-ийн доод талын <b class="inst-ic">⋯</b> товчийг дараад ' + shareIc + ' <b>«Хуваалцах»</b>' + en('Share') + ' гэнэ. ⋯ байхгүй бол ' + shareIc + ' товчийг шууд дарна.')
    + st(2, 'Цэсийг доош гүйлгээд <b>«Нүүр дэлгэцэд нэмэх»</b>' + en('Add to Home Screen') + ' гэснийг дарна.')
    + st(3, 'Баруун дээд буланд <b>«Нэмэх»</b>' + en('Add') + ' дарна. Болоо!');
  return st(1, 'Chrome-ын баруун дээд буланд байгаа <b class="inst-ic">⋮</b> товчийг дарна.')
    + st(2, '<b>«Нүүр дэлгэцэд нэмэх»</b>' + en('Add to Home screen') + ' эсвэл <b>«Апп суулгах»</b>' + en('Install app') + ' гэснийг дарна.')
    + st(3, '<b>«Суулгах»</b>' + en('Install') + ' дарна. Болоо!')
    + '<p class="small" style="margin:0">Samsung Internet ашиглаж байвал: доод талын <b>☰</b> → «Хуудас нэмэх»' + en('Add page to') + ' → «Нүүр дэлгэц»' + en('Home screen') + '.</p>';
}
function installDlg() {
  if (window.UG_IAB) return window.UG_IAB_GUIDE();
  const pc = !IS_IOS && !IS_AND;
  const w = document.createElement('div'); w.className = 'sheet'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  w.innerHTML = `<div class="sheet-card"><h2>Утсандаа суулгах</h2>
    ${pc ? '<p class="small" style="margin:0">Апп-аа утсаараа нээгээд доорх алхмыг хийнэ.</p><div class="chips" style="padding:0"><button type="button" class="chip on" data-os="ios">iPhone</button><button type="button" class="chip" data-os="and">Android / Samsung</button></div>' : ''}
    <div class="inst-steps">${installSteps(IS_AND ? 'and' : 'ios')}</div>
    <button type="button" class="btn" data-close>Ойлголоо</button></div>`;
  w.addEventListener('click', (e) => {
    const o = e.target.closest('[data-os]');
    if (o) { w.querySelectorAll('[data-os]').forEach((x) => x.classList.toggle('on', x === o)); w.querySelector('.inst-steps').innerHTML = installSteps(o.dataset.os); }
    if (e.target === w || e.target.closest('[data-close]')) w.remove();
  });
  document.body.appendChild(w);
}
async function installApp() {
  if (!installEvt || window.UG_IAB) return installDlg();
  const ev = installEvt; installEvt = null; // prompt() нэг л удаа ажиллана
  try { await ev.prompt(); } catch { installDlg(); }
}

const lvCount = (l) => (l.id === '7-9' && !isAdm() && S.me && (S.me.access.r79 || []).length === 1 ? 2800 : l.n);
// Нээлттэй түвшний хавтан: хэдэн үгийг нь картаар үзсэнийг харуулна
function levelTiles() {
  const seen = S.cs && S.learner && S.cs.learner === S.learner.id ? S.cs.seen : null;
  const on = LEVELS.filter((l) => lvOpen(l.id) || (!hasApp() && l.id === '1'));
  return on.map((l) => {
    const n = lvCount(l), k = seen ? seen.filter((id) => id >= l.from && id <= l.to).length : 0;
    return `<a class="lv ${l.c}" href="#/words?lv=${l.id}"><b>${l.term ? l.term + ' ' : ''}${l.name}</b>
      <span>${k ? `${k.toLocaleString('en')} / ${n.toLocaleString('en')} үг үзсэн` : n.toLocaleString('en') + ' үг'}</span><i class="lvbar"><i style="width:${k ? Math.max(3, Math.round((k / n) * 100)) : 0}%"></i></i></a>`;
  }).join('');
}
function lockedRow() {
  const off = LEVELS.filter((l) => !lvOpen(l.id) && (hasApp() || l.id !== '1'));
  if (!off.length) return '';
  return `<a class="card locked" href="#/library"><div><b>🔒 Дараагийн түвшнээ нээх</b><div class="lockchips">${off.map((l) => `<span class="pill">${l.name}</span>`).join('')}</div></div><span class="arr">›</span></a>`;
}
// Өдрийн үг: сурч буй түвшнээс өдөр бүр нэг үг. 7–9 түвшний том файлыг зөвхөн үүний тулд татахгүй.
async function wordOfDay() {
  const box = $('#wod'); if (!box) return;
  const lv = hasApp() ? fcLv() : 'demo';
  if (lv === '7-9' && !S.byLevel[lv]) return;
  let list; try { list = await loadLevel(lv); } catch { return; }
  if (!box.isConnected) return;
  const ids = list.filter((r) => !r.x).map((r) => r.id); if (!ids.length) return;
  const day = Math.floor((Date.now() + 8 * 3600e3) / 864e5);
  const w = S.words.get(ids[(day * 37) % ids.length]), s = w.s[0];
  box.innerHTML = `<div class="card wod"><div class="wod-l"><small>Өдрийн үг</small><a href="#/word/${w.id}"><span class="zh wod-h">${esc(w.h)}</span><span class="wod-p">${esc(w.p)}</span></a></div>
    <button class="ibtn" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button>
    <div class="wod-m"><b>${esc(s.mn)}</b>${s.z ? `<div class="zh">${esc(s.z)}</div><div class="small">${esc(s.zm)}</div>` : ''}</div></div>`;
}
function viewHome() {
  const open = hasApp();
  return `${header()}${lockBanner()}
  ${open && S.learner ? homeMascot() + homeToday() : ''}
  ${installCard()}
  <div class="feats six">
    <a class="feat" href="#/cards"><div class="ico">🃏</div><b>Карт</b></a>
    <a class="feat" href="#/games"><div class="ico">🎮</div><b>Тоглоом</b></a>
    <a class="feat" href="#/write"><div class="ico">✍️</div><b>Ханз бичих</b></a>
    <a class="feat" href="#/fav"><div class="ico">❤️</div><b>Хадгалсан үгс</b></a>
    <a class="feat" href="#/play/listen"><div class="ico">🎧</div><b>Сонсгол</b></a>
    <a class="feat" href="#/progress"><div class="ico">📈</div><b>Ахиц</b></a>
  </div>
  ${stSlot()}
  ${prepRows()}
  <div id="wod"></div>
  <h2>Миний үгийн сан</h2>
  <div class="levels" id="lvls">${levelTiles()}</div>
  ${lockedRow()}${isAdm() ? '<a class="btn ghost" href="#/admin" style="text-align:center;text-decoration:none">⚙️ Админ самбар</a>' : ''}`;
}

const W = { lv: '1', q: '', shown: 50 };
// Үзсэн үгсийн түүх: зөвхөн энэ утсанд (localStorage), сервер, AI ашиглахгүй
const HIST_MAX = 300;
function histGet() { try { const a = JSON.parse(localStorage.ug_hist || '[]'); return Array.isArray(a) ? a.filter((x) => Number.isInteger(x)) : []; } catch (e) { return []; } }
function histAdd(id) { try { localStorage.ug_hist = JSON.stringify([id, ...histGet().filter((x) => x !== id)].slice(0, HIST_MAX)); } catch (e) { /* дүүрсэн бол алгасна */ } }
function wordRow(w, q, extraLv) {
  const s0 = w.s[0] || {};
  const mn = w.s.map((s) => s.mn).filter(Boolean).join('; ');
  const fav = S.favs.has(w.id);
  return `<div class="word"><a class="h zh" href="#/word/${w.id}" style="text-decoration:none;color:inherit">${esc(w.h)}</a>
    <a class="m" href="#/word/${w.id}" style="text-decoration:none;color:inherit"><div><span class="p">${esc(w.p)}</span>${w.lv === W.lv ? '' : `<span class="badge b${lvCls(w.lv)}">${lvName(w.lv)}</span>`}${extraLv ? `<span class="lvtag">+ ${lvName(extraLv)} утга</span>` : ''}</div>
    <div class="t">${esc(mn || s0.mn)}</div></a>
    <button class="ibtn" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button>
    ${S.learner ? `<button class="ibtn ${fav ? 'fav' : ''}" data-fav="${w.id}" aria-label="Үг хадгалах">${fav ? '♥' : '♡'}</button>` : ''}</div>`;
}

async function viewWords(qs) {
  // Буцаж ирсэн бол тэр үеийн түвшин, хайлт, нээсэн мөрийн тоог сэргээнэ
  if (NAV.back) { Object.assign(W, NAV.back.w); NAV.back = null; } else if (qs.has('lv')) W.lv = qs.get('lv');
  if (!hasApp() && W.lv !== 'fav' && W.lv !== 'hist') W.lv = 'demo';
  if (hasApp() && !['all', 'fav', 'hist'].includes(W.lv) && !lvOpen(W.lv)) W.lv = openLevels().length > 1 ? 'all' : openLevels()[0];
  const ol = LEVELS.filter((l) => lvOpen(l.id));
  const chips = (hasApp() ? [...(ol.length > 1 ? [['all', 'Бүгд']] : []), ...ol.map((l) => [l.id, l.name])] : [['demo', 'Үзүүлэн (50)']]).concat(S.learner ? [['fav', '❤ Хадгалсан']] : []).concat([['hist', '🕘 Үзсэн']]);
  app().innerHTML = `${hasApp() ? '' : lockBanner()}<div class="search">
    <input id="q" type="search" placeholder="Хайх: 你好 · nihao · nǐhǎo · сайн байна уу" value="${esc(W.q)}" autocomplete="off" enterkeyhint="search">
    <div class="chips">${chips.map(([k, n]) => `<button class="chip ${W.lv === k ? 'on' : ''}" data-lv="${k}">${n}</button>`).join('')}</div></div>
    <div id="res"><div class="empty">Ачаалж байна…</div></div>`;
  $('#q').oninput = debounce(() => { W.q = $('#q').value; W.shown = 50; fillWords(); }, 200);
  await fillWords();
}
function debounce(f, ms) { let t; return () => { clearTimeout(t); t = setTimeout(f, ms); }; }

let fillSeq = 0;
async function fillWords() {
  const seq = ++fillSeq, res = $('#res');
  if (!res) return;
  let want;
  if (W.lv === 'all' || W.lv === 'fav' || W.lv === 'hist') want = levelsAvail();
  else want = [W.lv];
  if (W.lv === 'hist' && !W.q) want = [...new Set(histGet().map((id) => (lvOfId(id) || {}).id).filter((x) => x && (lvOpen(x) || !hasApp())))].map((x) => (hasApp() ? x : 'demo'));
  if (W.lv === 'hist' && !hasApp()) want = ['demo'];
  if (W.lv === 'fav' && !W.q && hasApp()) want = [...new Set([...S.favs].map((id) => (lvOfId(id) || {}).id).filter((x) => x && lvOpen(x)))];
  const pending = want.filter((l) => !S.byLevel[l]);
  if (pending.length) {
    res.innerHTML = `<div class="empty">Үгийн сан ачаалж байна… (${want.length - pending.length}/${want.length})</div>`;
    try { for (const l of pending) { await loadLevel(l); if (seq !== fillSeq) return; res.innerHTML = `<div class="empty">Үгийн сан ачаалж байна… (${want.filter((x) => S.byLevel[x]).length}/${want.length})</div>`; } }
    catch (e) { if (seq === fillSeq) res.innerHTML = `<div class="empty">${esc(tmsg(e))}<br><button class="more" id="retry">Дахин оролдох</button></div>`; const r = $('#retry'); if (r) r.onclick = fillWords; return; }
  }
  if (seq !== fillSeq) return;
  // жагсаалт: [{id, extraLv}]
  let rows = [];
  const seen = new Set();
  for (const l of want) for (const { id, x } of S.byLevel[l] || []) {
    if (W.lv === 'all' || W.lv === 'fav' || W.lv === 'hist') { if (seen.has(id)) continue; seen.add(id); rows.push({ id, ex: null }); }
    else rows.push({ id, ex: x ? l : null });
  }
  if (W.lv === 'fav') { const order = [...S.favs]; rows = order.filter((id) => S.words.has(id)).map((id) => ({ id, ex: null })); }
  if (W.lv === 'hist') rows = histGet().filter((id) => S.words.has(id)).map((id) => ({ id, ex: null }));
  const m = matcher(W.q);
  if (m) {
    rows = rows.map((r) => ({ ...r, sc: m(S.words.get(r.id)) })).filter((r) => r.sc > 0);
    rows.sort((a, b) => b.sc - a.sc || a.id - b.id);
  }
  const total = rows.length;
  const head = `<div class="count">${W.q ? `«${esc(W.q)}» — ` : ''}${total.toLocaleString('en')} үг${W.lv === 'hist' && total ? ' · <button class="linkbtn" id="hclr">Түүх цэвэрлэх</button>' : ''}</div>${W.lv === 'fav' && total && hasApp() ? '<a class="btn favgo" href="#/fav">❤ Хадгалсан үгсээрээ карт, тоглоом тоглох</a>' : ''}`;
  if (!total) { res.innerHTML = head + `<div class="empty">${W.lv === 'fav' && !W.q ? 'Хадгалсан үг алга. Үгийн хажуугийн ♡ товчийг дараарай.' : W.lv === 'hist' && !W.q ? 'Одоохондоо үзсэн үг алга. Үг дээр дарж үзэхэд энд хадгалагдана.' : 'Үг олдсонгүй.'}</div>`; return; }
  res.innerHTML = head + rows.slice(0, W.shown).map((r) => wordRow(S.words.get(r.id), W.q, r.ex)).join('') +
    (total > W.shown ? `<button class="more" id="more">Дахиад харах (${(total - W.shown).toLocaleString('en')})</button>` : '');
  const mb = $('#more'); if (mb) mb.onclick = () => { W.shown += 100; fillWords(); };
  const hc = $('#hclr'); if (hc) hc.onclick = () => { if (confirm('Үзсэн үгсийн түүхийг цэвэрлэх үү?')) { localStorage.removeItem('ug_hist'); fillWords(); } };
}

async function viewWord(id) {
  id = +id;
  const l = lvOfId(id);
  if (!l) { app().innerHTML = '<div class="empty">Үг олдсонгүй.<br><a class="more" href="#/words">Үгийн сан руу</a></div>'; return; }
  if (!S.words.has(id)) {
    app().innerHTML = '<div class="empty">Ачаалж байна…</div>'; const here = stay();
    try { await loadLevel(lvOpen(l.id) ? l.id : 'demo'); } catch (e) { if (here()) errBox(e); return; }
    if (!here()) return;
  }
  const w = S.words.get(id);
  if (!w) { app().innerHTML = `${lockBanner()}<div class="empty">🔒 Энэ үг таны авсан номонд ороогүй байна (${esc(l.name)}).<br><a class="more" href="#/library">Ном үзэх →</a></div>`; return; }
  const fav = S.favs.has(id);
  histAdd(id);
  prefetchAudio(id);
  app().innerHTML = `<a class="back" href="#/words" data-back>← Буцах</a>
  <div class="card hero"><div class="h zh">${esc(w.h)}</div><div class="p">${esc(w.p)}</div>
    <div style="margin-top:6px"><span class="badge b${lvCls(w.lv)}" style="margin:0">${lvName(w.lv)}</span> <span class="small">${w.g ? esc(w.g) : '№' + w.id}</span></div>
    <div class="acts"><button class="ibtn" data-say="${esc(w.h)}" data-aid="${w.id}" data-ao="0" aria-label="Сонсох">🔊</button>
    ${S.learner ? `<button class="ibtn ${fav ? 'fav' : ''}" data-fav="${id}" aria-label="Үг хадгалах">${fav ? '♥' : '♡'}</button>` : ''}</div></div>
  ${spLink(id)}
  ${window.strokeBlock ? strokeBlock(w.h) : ''}
  <div class="card">${w.s.map((s) => `<div class="sense">
      ${s.pos ? `<span class="pos"><span class="zh">${esc(s.pos)}</span> · ${esc(POS[s.pos] || '')}</span>` : ''}${s.sl !== w.lv ? ` <span class="badge b${lvCls(s.sl)}">${lvName(s.sl)}</span>` : ''}
      <div class="mn">${esc(s.mn)}</div>${s.en ? `<div class="small" style="margin:2px 0 4px"><b class="en-tag">EN</b> ${esc(s.en)}</div>` : ''}${s.e ? `<div>${esc(s.e)}</div>` : ''}
      ${s.z ? `<div class="ex"><div class="row" style="align-items:flex-start"><div><div class="z zh">${esc(s.z)}</div><div class="zp">${esc(s.zp)}</div></div>
        <button class="ibtn" style="flex:none" data-say="${esc(s.z)}" data-aid="${w.id}" data-ao="${s.o}" aria-label="Жишээ сонсох">🔊</button></div><div class="zm">${esc(s.zm)}</div></div>` : ''}
      ${s.n ? `<div class="note">ℹ️ ${esc(s.n)}</div>` : ''}
      ${isAdm() ? `<div class="adm-ed" id="ed-${w.id}-${s.o}"><button class="btn sm ghost" data-edsense="${w.id}:${s.o}">✎ Засах</button>${s.ed ? ' <span class="pill">✎ засварласан</span>' : ''}</div>` : ''}</div>`).join('')}</div>
  `;
  if (window.mountStrokes) mountStrokes();
  cfWord(id);
}


let BOOKS = null;
const money = (n) => Number(n || 0).toLocaleString('en') + '₮';
async function loadBooks() {
  if (!BOOKS) BOOKS = await api('/books/books.json?v=3');
  return BOOKS;
}
function viewLibrary() {
  setTimeout(renderLibrary, 0);
  return `<h1>Номууд</h1><p class="sub">«Үгийн гүүр» хэвлэмэл номууд</p><div id="bkList"><div class="card small">Ачаалж байна…</div></div>`;
}
async function renderLibrary() {
  const el = $('#bkList'); if (!el) return;
  let d; try { d = await loadBooks(); } catch (e) { el.innerHTML = `<div class="empty">${esc(T.offline)}<br><button class="more" id="retry">Дахин оролдох</button></div>`; $('#retry').onclick = renderLibrary; return; }
  const own = new Set((S.me && S.me.access.books) || []);
  const shop = (d.shop || SHOP) + '#books';
  el.innerHTML = `<div class="card note-buy">📗 Ном бүр өөрийнхөө үгсийг нээнэ. Захиалсны дараа ирсэн кодоо <a href="#/me">«Би»</a> хэсэгт оруулна.
    <details class="bkd"><summary>Аль ном юуг нээх вэ?</summary><p>HSK 1–4: 1–4-р түвшин<br>HSK 5–6: 5–6-р түвшин<br>HSK 7–9 I, II: 7–9-ийн тухайн хагас<br>Бизнесийн ном: HSK 1–9 бүгд, бизнесийн нэр томьёо<br>Уул уурхай, барилгын толь: тухайн толийн нэр томьёо</p></details></div>
  ${d.books.map((b) => `<div class="card bk">
    <img class="bkc" src="/books/${esc(b.id)}.jpg" alt="${esc(b.title)} номын нүүр" loading="lazy">
    <div class="bki"><div class="bkv">${esc([b.vol, b.badge].filter(Boolean).join(' · '))}</div>
      <b class="bkt">${esc(b.title)}</b><div class="small">${esc(b.sub || '')}</div>
      <div class="bkp">${b.old ? `<s>${money(b.old)}</s> ` : ''}<b>${money(b.price)}</b>${b.saleTag ? ` <span class="pill">${esc(b.saleTag)}</span>` : ''}</div>
      ${own.has(b.id) ? '<span class="pill on">✓ Танд байгаа</span>' : ''}
    </div>
    <details class="bkd"><summary>Танилцуулга</summary><p>${esc(b.desc || '')}</p>${b.specs ? `<p class="small">📐 ${esc(b.specs)}</p>` : ''}</details>
    <a class="btn bkb${own.has(b.id) ? ' ghost' : ''}" href="${esc(shop)}" target="_blank" rel="noopener">🛒 ${own.has(b.id) ? 'Дахин нэгийг авах' : b.preorder ? 'Захиалах' : 'Худалдаж авах'}</a>
  </div>`).join('')}
  <p class="small">Худалдан авалт, төлбөр «Үгийн гүүр» вэб сайт дээр хийгдэнэ. HSK эсвэл бизнесийн ном авбал хүргэлт үнэгүй. Зөвхөн уул уурхай, барилгын толь авбал ${money(d.delivery)}.</p>`;
}

function viewAuth() {
  const c = localStorage.ug_code || '';
  const lp = localStorage.ug_phone || '';
  const both = c && lp; // дэлгүүрийн холбоосоор ирсэн: хоёулаа бөглөгдсөн
  return `<div class="welcome"><span class="wl-zh zh" aria-hidden="true">学</span><h1>Үгийн гүүр</h1><p>Номоо уншаад, утсаараа давтаарай.</p>
    <ul><li>Хятад дуудлага, зурлагын дараалал</li><li>Мартах үеийг тань мэдэж давтуулдаг карт</li><li>Тоглоом, өдрийн сорил, оноо</li></ul></div>
  ${S.signedOut ? `<div class="card" style="background:#fff8e1;border:1px solid #f0c36d"><b>ℹ️ Энэ төхөөрөмжөөс гарсан байна</b>
    <p class="small" style="margin:6px 0 0">Нэг аккаунтаар зэрэг <b>2 төхөөрөмж</b> ашиглаж болно. Өөр (3 дахь) төхөөрөмжөөс нэвтрэхэд хамгийн удаан ашиглаагүй төхөөрөмж автоматаар гардаг, эсвэл нэвтрэлтийн хугацаа дууссан байж болно.</p>
    <p class="small" style="margin:6px 0 0">Таны явц, оноо бүгд хадгалагдсан. Утасны дугаар, номын кодоороо дахин нэвтэрнэ үү.</p></div>` : ''}
  <div class="card"><b id="aT" style="font-size:18px">${both ? 'Бэлэн боллоо. «Нэвтрэх» дарна уу' : 'Нэвтрэх'}</b>${route().parts[0] === 'live' ? '<p class="small" style="margin:4px 0 0">🏆 Тэмцээнд орохын тулд эхлээд номын кодоороо нэвтэрнэ.</p>' + (isStandalone() ? '' : `<p class="small lhint">📱 <b>Утсандаа апп суулгасан уу?</b> Энд дахин нэвтрэх шаардлагагүй. Аппаа нээгээд 🎮 Тоглоом → «Кодоор орох» дарна.${/^\d{6}$/.test(route().parts[1] || '') ? ` Код: <b>${route().parts[1]}</b>` : ''}</p>`) : ''}
  <form id="fA"><label>Утасны дугаар</label><input id="ph" inputmode="numeric" autocomplete="tel" placeholder="99112233" maxlength="12" value="${esc(lp)}">
    <div id="cRow"><label>Номын код</label><input id="cd" class="mono" placeholder="UG-XXXX-XXXX" autocapitalize="characters" autocomplete="off" maxlength="14" value="${esc(c)}">
      <p class="small" style="margin:4px 0 0">Ном худалдаж авахад ирсэн код.</p>
      <div class="codewarn-big">🔐 <b>Кодоо заавал хадгалаарай.</b> Утас солиход дахин хэрэг болно. Бусдад бүү өгөөрэй.</div></div>
    <div id="pRow" class="hide"><label>Нууц үг</label><input id="pw" type="password" autocomplete="current-password"></div>
    <button class="btn" id="bA">Нэвтрэх</button><div id="mA" class="msg"></div></form>
  <p class="small" style="margin:10px 0 0"><a href="#" id="tP">Нууц үгээр нэвтрэх</a></p></div>
  <a class="btn ghost" href="#/words" style="text-align:center;text-decoration:none">Кодгүй юу? 50 үгийг үнэгүй үзэх</a>
  <p class="small" style="margin-top:16px">Апп нь «Үгийн гүүр»-ийн ном худалдаж авсан хүнд зориулагдсан. Код байхгүй бол <a href="${SHOP}" target="_blank" rel="noopener">дэлгүүрээс</a> ном аваарай. Нэвтэрснээр <a href="/privacy.html">нууцлалын бодлого, нөхцөл</a>-ийг зөвшөөрнө.</p>`;
}
// Кодоор нэвтэрсний дараа кодоо хадгалахыг тод сануулах цонх
function saveCodeDlg(phone, code) {
  const w = document.createElement('div'); w.className = 'savecode';
  w.innerHTML = `<div class="savecode-card"><div style="font-size:40px;line-height:1">🔐</div>
    <h2>Нэвтрэх кодоо хадгалаарай!</h2>
    <p>Дараа дахин нэвтрэхэд (утас солих, апп-аас гарах үед) яг энэ <b>утасны дугаар + код</b> хэрэг болно.</p>
    <div class="savecode-box"><span>Утас</span><b>${esc(phone)}</b><span>Код</span><b class="mono">${esc(code)}</b></div>
    <p class="small">📸 Одоо дэлгэцийн зураг (screenshot) аваарай, эсвэл тэмдэглэлдээ бичиж аваарай. Бусдад бүү өгөөрэй.</p>
    <button class="btn ghost" id="scCopy" type="button">Кодыг хуулах</button>
    <button class="btn" id="scOk" type="button">Хадгалсан ✓</button></div>`;
  document.body.appendChild(w);
  w.querySelector('#scCopy').onclick = () => { try { navigator.clipboard.writeText(code).then(() => toast('Хуулагдлаа')); } catch (_) {} };
  w.querySelector('#scOk').onclick = () => w.remove();
}
function bindAuth() {
  let pw = false;
  $('#tP').onclick = (e) => { e.preventDefault(); pw = !pw; $('#cRow').className = pw ? 'hide' : ''; $('#pRow').className = pw ? '' : 'hide';
    $('#tP').textContent = pw ? 'Номын кодоор нэвтрэх' : 'Нууц үгээр нэвтрэх'; $('#mA').textContent = ''; };
  $('#cd').oninput = (e) => { e.target.value = e.target.value.toUpperCase(); };
  $('#fA').onsubmit = async (e) => {
    e.preventDefault(); const bt = $('#bA').textContent; $('#bA').disabled = true; $('#bA').textContent = 'Нэвтэрч байна…';
    try {
      const r = pw ? await api('/api/auth/login', { phone: $('#ph').value, password: $('#pw').value, device_id: DEV })
        : await api('/api/auth/code', { phone: $('#ph').value, code: $('#cd').value, device_id: DEV });
      const usedCode = pw ? '' : $('#cd').value.trim().toUpperCase(), usedPhone = $('#ph').value.trim();
      if (!pw) delete localStorage.ug_code;
      localStorage.ug_phone = usedPhone;
      if (r.devices_signed_out) toast('Нэг аккаунтаар 2 төхөөрөмж орно. Хамгийн удаан ашиглаагүй төхөөрөмжөөс гаргалаа.');
      await loadMe(); if (route().parts[0] !== 'live') location.hash = '#/'; render(); // тэмцээний холбоосоор ирсэн бол тэндээ үлдэнэ
      if (usedCode) saveCodeDlg(usedPhone, usedCode);
    } catch (x) { const m = $('#mA'); m.textContent = tmsg(x); m.className = 'msg e'; $('#bA').disabled = false; $('#bA').textContent = bt; }
  };
}

// Серверийн UTC цагийг Улаанбаатарын цагаар: «12/29 21:05»
function ubStamp(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s || ''); if (!m) return s || '';
  return new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) + 8 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
}
function viewMe() {
  const d = S.me, a = d.access;
  return `<h1>${esc(d.user.name)} ${d.user.role === 'admin' ? '<span class="pill on">Админ</span>' : ''}</h1><p class="sub">${esc(d.user.phone)}</p>
  <div class="card"><b>Нээгдсэн түвшин</b><div style="margin-top:6px">${d.user.role === 'admin' ? '<span class="pill on">✓ Админ: HSK 1–9 бүгд нээлттэй</span>' : a.app ? LEVELS.filter((l) => lvOpen(l.id)).map((l) => `<span class="pill on">✓ ${l.name}${l.id === '7-9' && a.r79 && a.r79.length === 1 ? (a.r79[0][0] === 5401 ? ' (3-р боть)' : ' (4-р боть)') : ''}</span>`).join('') : '<span class="pill">🔒 Апп хаалттай</span>'}</div>
    <b style="display:block;margin-top:12px">Миний ном</b><div style="margin-top:6px">${a.books.length ? a.books.map((b) => `<span class="pill on">${esc((PRODUCTS.find((p) => p.id === b) || { name: b }).name)}</span>`).join('') : '<small class="small">Идэвхтэй ном алга</small>'}</div></div>
  <div class="card"><b>Номын код оруулах</b><p class="small" style="margin:4px 0 0">Ном худалдаж авсны дараа ирсэн UG-XXXX-XXXX код</p>
    <form id="fC"><input id="code" placeholder="UG-XXXX-XXXX" autocapitalize="characters" maxlength="14" style="margin-top:10px"><button class="btn">Идэвхжүүлэх</button><div id="mC" class="msg"></div></form></div>
  <div class="card"><b>Миний профайл</b>
    <ul class="list">${d.learners.map((l) => `<li>${avHtml(l, 36)}<div class="grow"><b>${esc(l.nickname)}</b>
      <div class="small">Өдрийн зорилго: ${l.daily_goal} үг</div></div>
      ${d.learners.length < 2 ? '' : S.learner && S.learner.id === l.id ? '<span class="pill on">Идэвхтэй</span>' : `<button class="btn sm ghost" data-use="${l.id}">Сонгох</button>`}
      <button class="btn sm ghost" data-edit="${l.id}">Засах</button></li>`).join('')}</ul>
    <div id="edit"></div>
    </div>
  <div class="card"><b>Төхөөрөмж</b> <small class="small">(${d.devices.length}/${d.user.device_limit})</small>
    <ul class="list">${d.devices.map((x) => `<li><div class="grow">${x.current ? '<b>Энэ төхөөрөмж</b>' : 'Өөр төхөөрөмж'}<div class="small">${esc(ubStamp(x.last_seen))}</div></div></li>`).join('')}</ul>
    <p class="small">Нэг аккаунтаар ${d.user.device_limit} төхөөрөмж зэрэг ашиглана. Шинэ төхөөрөмжөөр нэвтрэхэд хамгийн удаан ашиглаагүйгээс нь гаргана.</p></div>
  <div class="card"><b>Дуудлага</b>
    <div class="chips"><button class="chip ${voiceMode() === 'device' ? 'on' : ''}" data-voice="device">📱 Утасны хоолой</button><button class="chip ${voiceMode() === 'app' ? 'on' : ''}" data-voice="app">🤖 Апп-ын бичлэг</button></div>
    <p class="small">Утасны хоолой: ${zhVoice ? esc(zhVoice.name) : 'хятад хоолой олдсонгүй, апп-ын бичлэг ашиглана'}. <button class="btn sm ghost" type="button" data-say="你好，我们一起学习中文吧。">🔊 Турших</button></p></div>
  ${isAdm() ? `<div class="card"><b>Нууц үг солих</b>
    <form id="fP"><label>Одоогийн нууц үг</label><input id="pOld" type="password" autocomplete="current-password">
    <label>Шинэ нууц үг <small>(8+ тэмдэгт)</small></label><input id="pNew" type="password" autocomplete="new-password" minlength="8">
    <button class="btn ghost">Солих</button><div id="mP" class="msg"></div></form></div>` : `<div class="card small">🔑 Та <b>${esc(d.user.phone)}</b> дугаар, номын кодоороо нэвтэрнэ${[...new Set(a.entitlements.filter((e) => e.source === 'code' && e.ref).map((e) => e.ref))].map((c) => ` <b class="mono" style="user-select:all">${esc(c)}</b>`).join(',')}. Кодоо хадгалж аваарай. Нэг аккаунтаар 2 төхөөрөмж орно.</div>`}
  ${isAdm() ? '<a class="btn" href="#/admin" style="text-align:center;text-decoration:none">⚙️ Админ самбар</a>' : ''}
  ${installCard()}<button class="btn ghost" type="button" data-applink>🔗 Өөр төхөөрөмж дээр нээх холбоос хуулах</button><p class="small">Холбоост таны код, дугаар багтсан тул зөвхөн өөртөө ашиглаарай.</p><p class="small"><a href="/privacy.html">Нууцлалын бодлого</a></p>
  <button class="btn ghost" id="bO">Гарах</button>`;
}
function bindMe() {
  $('#fC').onsubmit = async (e) => {
    e.preventDefault(); const m = $('#mC');
    try { const r = await api('/api/activate', { code: $('#code').value });
      await loadMe(); S.byLevel = {}; render();
      toast('Амжилттай! Нээгдсэн: ' + r.products.map((p) => (PRODUCTS.find((x) => x.id === p) || { name: p }).name).join(', '));
    } catch (x) { m.textContent = tmsg(x); m.className = 'msg e'; }
  };
  const fL = $('#fL');
  if (fL) fL.onsubmit = async (e) => { e.preventDefault(); try { await api('/api/learners', { nickname: $('#nick').value }); await loadMe(); render(); } catch (x) { $('#mL').textContent = tmsg(x); $('#mL').className = 'msg e'; } };
  document.querySelectorAll('[data-use]').forEach((b) => (b.onclick = () => setLearner(+b.dataset.use)));
  document.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => {
    const l = S.me.learners.find((x) => x.id === +b.dataset.edit);
    $('#edit').innerHTML = `<form id="fE" class="card" style="background:#f6faf8;box-shadow:none"><label>Нэр</label><input id="eN" value="${esc(l.nickname)}" maxlength="30">
      <label>Профайл зураг</label><div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px">${avHtml(l, 56)}
        <label class="btn sm ghost" style="margin:0;cursor:pointer">📷 Зураг сонгох<input type="file" id="ePh" accept="image/*" hidden></label>
        ${l.photo_v ? '<button type="button" class="btn sm ghost" id="ePhDel">Зураг устгах</button>' : ''}</div>
      <p class="small" style="margin:4px 0 0">Зураг «Шилдэг» жагсаалтад бусдад харагдана. Нүүрээ харуулахыг хүсэхгүй бол аватар сонгоорой.</p>
      <label>Аватар <small>(зураггүй үед)</small></label>${avGrid(l.avatar)}
      <label>Өдрийн зорилго (шинэ үг)</label><select id="eG">${[...new Set([5, 10, 15, 20, 30, 50, l.daily_goal])].sort((a, b) => a - b).map((n) => `<option ${n === l.daily_goal ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <button class="btn">Хадгалах</button></form>`;
    let av = l.avatar || UG_AV[0];
    document.querySelectorAll('[data-av]').forEach((x) => (x.onclick = () => { av = x.dataset.av; document.querySelectorAll('[data-av]').forEach((y) => y.classList.toggle('on', y === x)); }));
    $('#ePh').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { const img = await photoDataUrl(f); await api('/api/learners/' + l.id + '/photo', { img }); await loadMe(); render(); toast('Зураг хадгаллаа'); }
      catch (x) { toast(x && x.message === 'photo' ? 'Энэ зургийг уншиж чадсангүй. Өөр зураг сонгоно уу.' : tmsg(x)); }
    };
    if ($('#ePhDel')) $('#ePhDel').onclick = async () => {
      try { await api('/api/learners/' + l.id + '/photo', { img: null }); await loadMe(); render(); toast('Зураг устгалаа'); } catch (x) { toast(tmsg(x)); }
    };
    $('#fE').onsubmit = async (e) => { e.preventDefault();
      try { await api('/api/learners/' + l.id, { nickname: $('#eN').value, daily_goal: +$('#eG').value, avatar: av }); await loadMe(); render(); toast('Хадгаллаа'); }
      catch (x) { toast(tmsg(x)); } };
  }));
  document.querySelectorAll('[data-voice]').forEach((b) => (b.onclick = () => { localStorage.ug_voice = b.dataset.voice; document.querySelectorAll('[data-voice]').forEach((x) => x.classList.toggle('on', x === b)); }));
  if ($('#fP')) $('#fP').onsubmit = async (e) => {
    e.preventDefault(); const m = $('#mP');
    try { await api('/api/auth/password', { old_password: $('#pOld').value, new_password: $('#pNew').value }); m.textContent = 'Нууц үг солигдлоо. Бусад төхөөрөмжөөс гаргалаа.'; m.className = 'msg ok'; $('#pOld').value = $('#pNew').value = ''; }
    catch (x) { m.textContent = x.message === 'credentials' ? 'Одоогийн нууц үг буруу байна.' : tmsg(x); m.className = 'msg e'; }
  };
  $('#bO').onclick = async () => { try { await api('/api/auth/logout', {}); } catch {} delete localStorage.ug_in; S.signedOut = false; S.me = null; S.favs = new Set(); S.favsFor = null; S.byLevel = {}; S.edits = null; S.words.clear(); S.cs = null; PL.lv = null; W.q = ''; location.hash = '#/'; render(); };
}

// ---------- Router ----------
// Дэлгүүрээс ирсэн код: ...#/?code=UG-XXXX-XXXX → хадгалаад нэвтэрмэгц автоматаар идэвхжүүлнэ
async function pendingCode() {
  const c = localStorage.ug_code; if (!c || !S.me || S.codeBusy) return;
  S.codeBusy = true;
  try {
    const r = await api('/api/activate', { code: c });
    delete localStorage.ug_code; await loadMe(); S.byLevel = {};
    toast('🎉 Код идэвхжлээ! Нээгдсэн: ' + r.products.map((p) => (PRODUCTS.find((x) => x.id === p) || { name: p }).name).join(', '));
    S.codeBusy = false; return render();
  } catch (x) {
    if (x.message !== 'offline' && x.message !== 'rate_limited') delete localStorage.ug_code;
    if (x.message !== 'code_already_yours') toast(tmsg(x));
  }
  S.codeBusy = false;
}
async function render() {
  const { parts, qs } = route();
  const qc = qs.get('code');
  if (qc && /^UG-?[0-9A-Z]{4}-?[0-9A-Z]{4}$/i.test(qc.trim())) {
    const qp = (qs.get('ph') || '').replace(/\D/g, '').slice(-8);
    localStorage.ug_code = qc.trim().toUpperCase();
    if (qp.length === 8 && !S.me) localStorage.ug_phone = qp;
    // Messenger дотор нэвтрээгүй байхад хаягт нь үлдээнэ: ⋯ цэсээр Safari-д нээхэд код хамт явна
    if (!(window.UG_IAB && !S.me)) history.replaceState(history.state, '', location.pathname + '#/' + parts.join('/'));
  }
  if (S.me && localStorage.ug_code && !S.codeBusy) { pendingCode(); }
  const r = parts[0] || 'home';
  const nav = $('#nav');
  if (r !== 'live') liveStop();
  if (r !== 'play') stopTimer();
  examStop(); storyStop(); speakStop();
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === ({ word: 'words', cards: 'games', fav: 'games', write: 'games', play: 'games', exam: 'games', plan: 'games', confus: 'games', story: 'games', speak: 'games', live: 'games', progress: 'games' }[r] || r)));
  if (!S.me) {
    nav.classList.toggle('hide', r !== 'words' && r !== 'word');
    if (r === 'words') { app().innerHTML = '<a class="back" href="#/">← Нэвтрэх</a><div id="w"></div>'; await viewWords(qs); $('#app').insertAdjacentHTML('afterbegin', '<a class="back" href="#/">← Нэвтрэх</a>'); return; }
    if (r === 'word') return viewWord(parts[1]);
    app().innerHTML = viewAuth(); bindAuth(); return;
  }
  nav.classList.remove('hide');
  if (r === 'words') return viewWords(qs);
  if (r === 'word') return viewWord(parts[1]);
  if (r === 'cards') return qs.get('src') === 'fav' ? startFavCards() : viewCards();
  if (r === 'fav') return viewFav();
  if (r === 'write') return viewWrite();
  if (r === 'games') return viewGames();
  if (r === 'play') return startGame(GAMES.some((g) => g.id === parts[1]) || parts[1] === 'daily' ? parts[1] : 'mc', qs.get('src') === 'fav');
  if (r === 'live') return viewLive(parts);
  if (r === 'exam') return viewExam(parts);
  if (r === 'plan') return viewPlan();
  if (r === 'confus') return viewConfus(parts, qs);
  if (r === 'story') return viewStory(parts);
  if (r === 'speak') return viewSpeak(parts);
  if (r === 'progress') return viewProgress();
  if (r === 'library') { app().innerHTML = viewLibrary(); return; }
  if (r === 'admin') return isAdm() ? viewAdmin(parts, qs) : (location.hash = '#/');
  if (r === 'me') { app().innerHTML = viewMe(); bindMe(); return; }
  app().innerHTML = viewHome();
  if (hasApp() && S.learner) { refreshToday(); stDayFill(); }
  wordOfDay();
  const ls = $('#lsel'); if (ls) ls.onchange = () => setLearner(+ls.value);
}

// Апп-ын холбоост хавсаргах өөрийн код (iab.js → UG_HANDOFF)
window.addEventListener('online', () => { if (S.me && S.learner) { quizSync(); if (FC.pending.length) flush(); } });
window.UG_MYCODE = () => { const e = S.me && S.me.access.entitlements.find((x) => x.source === 'code' && x.ref); return e ? e.ref : ''; };
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-install]')) return installApp();
  const bk = e.target.closest('[data-back]'); if (bk && NAV.pos.size) { e.preventDefault(); return history.back(); }
  if (e.target.closest('[data-avpick]')) return avatarDlg();
  const pet = e.target.closest('[data-pet]'); if (pet) return petMascot(pet);
  if (e.target.closest('[data-applink]')) { const u = window.UG_HANDOFF(); try { navigator.clipboard.writeText(u).then(() => toast('Холбоос хуулагдлаа. Зөвхөн өөртөө ашиглаарай.'), () => toast(T.server)); } catch { toast(T.server); } return; }
  const s = e.target.closest('[data-say]'); if (s) { e.preventDefault(); return s.dataset.aid ? play(+s.dataset.aid, +s.dataset.ao || 0, s.dataset.say) : sayPy(s.dataset.say, s.dataset.sp); }
  const f = e.target.closest('[data-fav]'); if (f) { e.preventDefault(); return toggleFav(+f.dataset.fav); }
  const c = e.target.closest('[data-lv]'); if (c) { W.lv = c.dataset.lv; W.shown = 50; document.querySelectorAll('[data-lv]').forEach((x) => x.classList.toggle('on', x === c)); fillWords(); }
});
// Буцах (товч, утасны шудрах хөдөлгөөн) үед өмнөх хуудсаа орхисон байрлалд нь нээнэ; шинэ холбоос дээрээс нь эхэлнэ.
// Түүхийн бичлэг бүр history.state.k түлхүүртэй: түлхүүртэй бичлэгт ирвэл буцсан, түлхүүргүй бол шинээр орсон гэсэн үг.
const NAV_MAX = 60;
const NAV = { key: null, back: null, pos: new Map() };
try { NAV.pos = new Map(JSON.parse(sessionStorage.ug_nav || '[]')); } catch { /* эвдэрсэн бол хоосноос эхэлнэ */ }
function navKey() {
  let k = history.state && history.state.k;
  if (!k) { k = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); history.replaceState({ ...history.state, k }, ''); }
  return k;
}
function navSave() {
  NAV.pos.delete(NAV.key); NAV.pos.set(NAV.key, { top: app().scrollTop, w: { ...W } });
  while (NAV.pos.size > NAV_MAX) NAV.pos.delete(NAV.pos.keys().next().value);
  try { sessionStorage.ug_nav = JSON.stringify([...NAV.pos]); } catch { /* санах ой дүүрсэн бол зөвхөн энэ нээлтэд ажиллана */ }
}
NAV.key = navKey();
// Хажуу тийш гүйдэг мөрөнд сонгосон товчийг харагдуулна
new MutationObserver(() => document.querySelectorAll('#app .chips').forEach((c) => { if (c.dataset.seen || !c.clientWidth) return; c.dataset.seen = 1; const b = c.querySelector('.chip.on'); if (b) { const d = b.getBoundingClientRect().right - c.getBoundingClientRect().right + 24; if (d > 0) c.scrollLeft += d; } })).observe(app(), { childList: true, subtree: true });
window.addEventListener('hashchange', async () => {
  navSave();
  const key = NAV.key = navKey(), back = NAV.back = NAV.pos.get(key) || null;
  app().scrollTop = 0; window.scrollTo(0, 0);
  await render();
  // Ачаалах хооронд өөр хуудас руу орсон эсвэл өөрөө гүйлгэсэн бол хөндөхгүй
  if (NAV.key === key) { NAV.back = null; if (back && !app().scrollTop) app().scrollTop = back.top; }
});
(async () => {
  try { await loadMe(); } catch (e) {
    const msg = e.message === 'offline' ? T.offline : 'Апп түр засвартай байна. Таны мэдээлэл хадгалагдсан, хэсэг хугацааны дараа дахин оролдоно уу.';
    app().innerHTML = `<div class="empty">${esc(msg)}<br><br><button class="btn" id="retry">Дахин оролдох</button></div>`;
    $('#retry').onclick = () => location.reload();
    return;
  }
  // /api/me скриптүүдээс түрүүлж ирвэл cards.js, games.js, live.js ачаалагдаж дуустал хүлээнэ
  if (document.readyState === 'loading') await new Promise((r) => document.addEventListener('DOMContentLoaded', r, { once: true }));
  fcRestore(); quizSync();
  render();
})();
