// Локал шалгалт: олон дуудлагатай ганц ханзыг пиньиньгээр нь уншуулах (poly.js).
// DATA=platform/out node platform/tests/poly_e2e.mjs
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright'), { DATA } = process.env;
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.mp3': 'audio/mpeg' }; let noClip = false;
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), json = (o) => { s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  if (u.pathname === '/api/me') return json({ user: { id: 1, role: 'admin', phone: '99000000', name: 'Номин', device_limit: 2 }, learners: [{ id: 1, nickname: 'Номин', avatar: '🐴', daily_goal: 10 }], devices: [], access: { app: true, levels: ['1', '2', '3', '4', '5', '6', '7-9'], r79: [[5401, 11000]], books: [] }, data_version: 't' });
  if (u.pathname === '/api/favorites') return json({ ids: [] }); if (u.pathname === '/api/vocab-edits') return json({ edits: [] });
  if (u.pathname === '/api/cards/state') return json({ today: {}, goal: 10, streak: 0, week: [], points_total: 0, due: [], due_count: 0, seen: [], learned_total: 0 });
  const v = u.pathname.match(/^\/api\/vocab\/([\w-]+)$/); if (v) return json(JSON.parse(fs.readFileSync(`${DATA}/vocab-${v[1]}.json`, 'utf8')));
  if (u.pathname.startsWith('/api/')) return json({});
  const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
  if (!f.startsWith(PUB) || !fs.existsSync(f) || (noClip && f.endsWith('.mp3'))) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
}).listen(0);
const B = 'http://localhost:' + srv.address().port; let ok = 0, bad = 0; const check = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(x)); };
const br = await chromium.launch(), p = await (await br.newContext({ viewport: { width: 390, height: 844 } })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(8000);
await p.addInitScript(() => { // утасны хоолойг дуурайна
  window.LOG = []; const v = { lang: 'zh-CN', name: 'Tingting', localService: true };
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [v], cancel() {}, speak(u) { LOG.push('say:' + u.text); setTimeout(() => u.onend && u.onend(), 5); } } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!this.src.startsWith('data:')) LOG.push('play:' + this.src.replace(location.origin, '')); return pl.call(this); };
});
const log = async () => { await p.waitForTimeout(250); return p.evaluate(() => LOG.splice(0)); };
await p.goto(B + '/#/'); await p.waitForSelector('.nav a'); await p.evaluate(async () => { for (const l of ['1', '2', '3', '4', '5', '6', '7-9']) await loadLevel(l); });
const miss = await p.evaluate(() => { const o = []; for (const c of PY_CLIP) o.push('/py/' + c + '.mp3'); return Promise.all(o.map((u) => fetch(u).then((r) => (r.ok ? 0 : u)))); }); check('all clips exist', !miss.some(Boolean), miss);
// Дуудлага бүрийг пиньиньтэй нь тулгана
const T = [['了', 'le', 'clip:le5'], ['着', 'zhe', 'clip:zhe5'], ['着', 'zháo', 'clip:zhao2'], ['得', 'de', '的'], ['得', 'dé', '德'], ['得', 'děi', 'clip:dei3'], ['地', 'de', '的'], ['地', 'dì', '弟'], ['长', 'cháng', '常'], ['长', 'zhǎng', '掌'], ['还', 'hái', '孩'], ['还', 'huán', '环'], ['行', 'xíng', '形'], ['行', 'háng', '航'], ['率', 'lǜ', '律'], ['率', 'shuài', '帅'], ['重', 'chóng', '虫'], ['教', 'jiāo', '交'], ['书', 'shū', null], ['了解', 'liǎojiě', null]];
const got = await p.evaluate((T) => T.map(([h, y]) => { const r = pyRead(h, y); return r ? r.z || 'clip:' + r.clip.slice(4, -4) : null; }), T); T.forEach((t, i) => check(`${t[0]} ${t[1]} → ${t[2] || 'as is'}`, got[i] === t[2], got[i]));
// Толин дахь бүх олон дуудлагатай ханз: өөр пиньинь = өөр дуу
const same = await p.evaluate(() => { const m = {}, o = []; for (const w of S.words.values()) if (PY_HG.has(w.h)) (m[w.h] = m[w.h] || {})[pyKey(w.p)] = JSON.stringify(pyRead(w.h, w.p)); for (const h in m) { const v = Object.values(m[h]); if (new Set(v).size !== v.length) o.push(h); } return [Object.keys(m).length, o]; }); check(`homographs: every reading sounds different (${same[0]})`, same[0] > 40 && !same[1].length, same[1]);
const idOf = (h, y) => p.evaluate(([h, y]) => [...S.words.values()].find((w) => w.h === h && w.p === y).id, [h, y]);
const le = await idOf('了', 'le'), zh = await idOf('长', 'zhǎng'); await log();
await p.goto(B + `/#/word/${le}`); await p.waitForSelector('[data-say="了"]'); await p.click('[data-say="了"]'); let l = await log(); check('word page 了 plays le', l.join() === 'play:/py/le5.mp3', l);
await p.goto(B + `/#/word/${zh}`); await p.waitForSelector('[data-say="长"]'); await p.click('[data-say="长"]'); l = await log(); check('word page 长 zhǎng', l.join() === 'say:掌', l);
await p.locator('[data-ao]:not([data-ao="0"])').first().click(); l = await log(); check('example sentence is read whole', l.length === 1 && l[0].length > 7, l);
await p.evaluate((id) => play(id, 0, '了'), le); l = await log(); check('cards and games: play()', l.join() === 'play:/py/le5.mp3', l);
await p.evaluate(() => play(0, 0, '了', 'le')); l = await log(); check('class game: pinyin from server', l.join() === 'play:/py/le5.mp3', l);
await p.goto(B + `/#/speak/${le}`); await p.waitForSelector('#spMo'); await p.click('#spMo'); l = await log(); check('speaking practice: model', l.join() === 'play:/py/le5.mp3', l);
await p.evaluate(() => { document.querySelector('#app').innerHTML = cfSay('着', 'zhe') + cfSay('他着急了。'); }); await p.locator('[data-say]').first().click(); l = await log(); check('story / confusable words button', l.join() === 'play:/py/zhe5.mp3', l);
await p.locator('[data-say]').nth(1).click(); l = await log(); check('sentence button unchanged', l.join() === 'say:他着急了。', l);
noClip = true; await p.evaluate(() => sayPy('着', 'zháo')); await p.waitForTimeout(300); l = await log(); check('clip missing: device voice instead', l.at(-1) === 'say:着', l);
check('no js errors', !errs.length, errs); console.log(`${ok} PASS, ${bad} FAIL`); await br.close(); srv.close(); process.exit(bad ? 1 : 0);
