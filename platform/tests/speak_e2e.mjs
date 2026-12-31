// Локал шалгалт: дуудлага. API-г дуурайлгана. MIC = хуурамч микрофоны wav, CLIP = жишээ дууны .bin.
// DATA=platform/out node platform/tests/speak_e2e.mjs [зургийн хавтас]   (DARK=1, W=320 сонголттой)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA, DARK, W, MIC, CLIP } = process.env, OUT = process.argv[2];
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
const posts = [], hist = []; let levels = ['1', '2', '3', '4', '5'];
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), json = (o, c = 200) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  let raw = ''; q.on('data', (d) => (raw += d)); q.on('end', () => {
    const b = raw ? JSON.parse(raw) : null; if (b) posts.push([u.pathname, b]);
    const t = { new_words: 3, reviews: 5, points: 20 };
    if (u.pathname === '/api/me') return json({ user: { id: 1, role: 'student', phone: '99000000', name: 'Номин', device_limit: 2 }, learners: [{ id: 1, nickname: 'Номин', avatar: '🐴', daily_goal: 10 }], devices: [], access: { app: levels.length > 0, levels, r79: [], books: ['b1'], entitlements: [] }, data_version: '1', edits_version: '0' });
    if (u.pathname === '/api/favorites') return json({ ids: [] });
    if (u.pathname === '/api/vocab-edits') return json({ edits: [] });
    if (u.pathname === '/api/cards/state') return json({ today: t, goal: 10, streak: 4, week: [], points_total: 320, due: [], due_count: 0, seen: [], learned_total: 2 });
    if (u.pathname === '/api/cards/missed') return json({ ok: true, added: b.ids.length });
    if (u.pathname === '/api/quiz/summary') return json({ by_type: {}, daily_today: null, points_total: 320, achievements: [] });
    if (u.pathname === '/api/quiz/result') { hist.unshift({ ...b, at: '2026-12-31 08:00:00' }); return json({ ok: true, stars: 1, points: b.score * 2, achievements: [] }); }
    if (u.pathname === '/api/exam/history') return json({ items: hist });
    if (u.pathname === '/api/leaderboard') return json({ week_start: '2026-12-28', top: [], prev: null });
    const v = u.pathname.match(/^\/api\/vocab\/([\w-]+)$/); if (v) return json(JSON.parse(fs.readFileSync(`${DATA}/vocab-${v[1]}.json`, 'utf8')));
    if (/^\/audio\/\d+\.bin$/.test(u.pathname)) { s.writeHead(200, { 'content-type': 'application/octet-stream' }); return s.end(fs.readFileSync(CLIP)); }
    const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!f.startsWith(PUB) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
}).listen(0);
const B = 'http://localhost:' + srv.address().port;
let ok = 0, bad = 0; const check = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
const br = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${MIC}`] }), errs = [];
const ctx = await br.newContext({ viewport: { width: +(W || 390), height: W === '320' ? 640 : 844 }, deviceScaleFactor: OUT ? 2 : 1, isMobile: true, hasTouch: true, colorScheme: DARK ? 'dark' : 'light' });
const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
const shot = async (n, full) => { if (OUT) { await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const wide = async (n) => check(n + ': no sideways overflow', await p.evaluate(() => { const a = document.querySelector('#app'); return a.scrollWidth <= a.clientWidth; }));
const bn = (t) => p.locator('.btn', { hasText: t }).first();


p.setDefaultTimeout(8000); const go = async (u, sel) => { await p.goto(B + '/#/' + u); await p.waitForSelector(sel); };
await go('games', 'a[href="#/speak"]'); await p.click('a[href="#/speak"]'); await p.waitForSelector('#spMic'); check('session of 10 multi-syllable words', await p.evaluate(() => SPK.ws.length === 10 && SPK.ws.every((w) => [...w.h].length > 1))); await wide('session');
await go('word/37', 'a[href="#/speak/37"]'); await p.click('a[href="#/speak/37"]'); await p.waitForFunction(() => document.querySelector('.sp .h')?.textContent === '电影');
check('tone hints 4 + 3, model curve', (await p.textContent('.sp-t')).includes('4-р аялга') && (await p.textContent('.sp-t')).includes('3-р аялга') && (await p.locator('.sp-svg .md').count()) === 1); await shot('01-word');
await p.evaluate(() => { window.gum = navigator.mediaDevices.getUserMedia; navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; }); await p.click('#spMic'); await p.waitForTimeout(500); check('mic refused: explains how to allow', (await p.textContent('#spMsg')).includes('зөвшөөрөл')); await shot('02-refused');
await p.evaluate(() => { navigator.mediaDevices.getUserMedia = window.gum; }); await ctx.grantPermissions(['microphone'], { origin: B });
await p.click('#spMic'); await p.waitForSelector('#spMic.rec'); await shot('03-rec'); await p.waitForTimeout(1900); await p.click('#spMic'); await p.waitForSelector('#spMe');
const c = await p.evaluate(() => { const y = SPK.my.filter((v) => v != null), n = y.length, m = (a, b) => { const z = y.slice(Math.floor(a * n), Math.ceil(b * n)); return z.reduce((s, v) => s + v, 0) / z.length; }; return [m(0, 0.2), m(0.6, 0.8)]; });
check('own curve drawn, falls like 电影', (await p.locator('.sp-svg .my').count()) === 1 && c[0] - c[1] > 4, c.join()); check('mic released after recording', await p.evaluate(() => SPK.st === null)); await wide('result'); await shot('04-result');
await p.click('#spMe'); await p.waitForFunction(() => !player.paused && player.src === SPK.url); check('own recording plays', true);
await p.waitForFunction(() => player.paused || player.ended, null, { timeout: 8000 }); await p.click('#spAb'); await p.waitForFunction(() => player.src === SPK.url && !player.paused, null, { timeout: 9000 }); check('model then own voice', true);
await p.click('#spMic'); await p.waitForSelector('#spMic.rec'); await p.evaluate(() => { location.hash = '#/games'; }); await p.waitForTimeout(300); check('leaving stops the mic', await p.evaluate(() => SPK.st === null && SPK.rec === null));
await go('speak/37', '#spMic'); await p.click('#spMic'); await p.waitForSelector('#spMic.rec'); await p.waitForSelector('#spMe', { timeout: 7000 }); check('stops by itself after 4.5 s', true);
const out = await p.evaluate(() => { const o = [], x = document.querySelector('#app'); let n = 0; for (const lv of ['1', '3']) for (const r of S.byLevel[lv] || []) { const w = S.words.get(r.id); if (r.id > 11000) continue; Object.assign(SPK, { one: true, ws: [w], i: 0 }); const s = w.p.split('/')[0].split(/[\s'’\-]+/).filter(Boolean); n++; if (n % 10 === 0) { spShow(); if (x.scrollWidth > x.clientWidth) o.push(w.h); } const k = s.flatMap((t) => pySplit(t) || ['?']).length; if (s.some((t) => !pySplit(t))) o.push('split ' + w.p); if (![...w.h].some((ch) => /[儿（(…]/.test(ch)) && k !== [...w.h].length) o.push(w.h + ' ' + w.p); } return { n, o }; }); console.log(out.n, 'words'); check('syllables match characters', out.o.length === 0, out.o.join('; '));
check('no voice data sent', !posts.some((x) => JSON.stringify(x[1]).length > 2000));
check('no page errors', !errs.length, errs.join('|')); console.log(ok, 'pass', bad, 'fail'); await br.close(); srv.close();
