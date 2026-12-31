// Локал шалгалт: андуурдаг үгс. API-г дуурайлгана. worker/public/exam/ доторх асуулт, дуу шаардлагатай (репод байхгүй).
// DATA=platform/out node platform/tests/confus_e2e.mjs [зургийн хавтас]   (DARK=1, W=320 сонголттой)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA, DARK, W } = process.env, OUT = process.argv[2];
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
const posts = [], hist = []; let levels = ['1', '2', '3', '4', '5', '6'];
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
    const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!f.startsWith(PUB) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
}).listen(0);
const B = 'http://localhost:' + srv.address().port;
let ok = 0, bad = 0; const check = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
const br = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] }), errs = [];
const ctx = await br.newContext({ viewport: { width: +(W || 390), height: W === '320' ? 640 : 844 }, deviceScaleFactor: OUT ? 2 : 1, isMobile: true, hasTouch: true, colorScheme: DARK ? 'dark' : 'light' });
const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
const shot = async (n, full) => { if (OUT) { await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const wide = async (n) => check(n + ': no sideways overflow', await p.evaluate(() => { const a = document.querySelector('#app'); return a.scrollWidth <= a.clientWidth; }));
const bn = (t) => p.locator('.btn', { hasText: t }).first();


p.setDefaultTimeout(8000); const go = async (u, sel) => { await p.goto(B + '/#/' + u); await p.waitForSelector(sel); };
await go('games', 'a[href="#/confus"]'); await p.click('a[href="#/confus"]'); await p.waitForSelector('.cfr'); check('hub at level 1', (await p.locator('.cfr').count()) === 13); await wide('hub'); await shot('01-hub');
await p.fill('#cfS', 'huifu'); check('search: pinyin without tones, any level', (await p.textContent('#cfL')).includes('恢复')); await p.fill('#cfS', 'zzz'); check('search: nothing found', (await p.locator('#cfL .empty').count()) === 1); await p.fill('#cfS', '恢复'); await wide('search'); await shot('01b-search'); await p.fill('#cfS', ''); await p.click('[data-cfl="4"]'); await p.waitForSelector('a[href="#/confus/757-1462"]'); await p.click('a[href="#/confus/757-1462"]'); await p.waitForSelector('.cf-c');
check('group: 2 words, explained, linked', (await p.locator('.cf-c').count()) === 2 && (await p.textContent('.cf-t')).includes('理解') && (await p.locator('.cf-ex mark').count()) === 2); await wide('group'); await shot('02-group');
await p.click('a[href$="/test"]'); await p.waitForSelector('[data-cfo]'); await shot('03-q');
const pick = async (right) => { const [k, o] = await p.evaluate(() => CF.qs[CF.i].q.slice(2)); await p.click(`[data-cfo="${right ? k : o.find((x) => x !== k)}"]`); };
await pick(false); check('wrong: both words explained, blank filled', (await p.locator('.cf-fb p').count()) === 2 && (await p.locator('#cfZ mark').count()) === 1); await wide('feedback'); await shot('04-wrong'); await p.click('#cfN');
for (let i = 1; i < 4; i++) { await pick(true); if (i === 1) await shot('05-right'); await p.click('#cfN'); } await p.waitForFunction(() => document.querySelector('#cfP')?.textContent.includes('оноо'));
const r = posts.find((x) => x[0] === '/api/quiz/result')[1], m = posts.find((x) => x[0] === '/api/cards/missed')[1]; check('result 3/4 saved, both words to review', r.quiz_type === 'confus' && r.score === 3 && r.max_score === 4 && m.ids.sort().join() === '1462,757', JSON.stringify([r, m])); await shot('06-done');
await p.click('#cfA'); await p.waitForSelector('[data-cfo]'); for (let i = 0; i < 4; i++) { await pick(true); await p.click('#cfN'); } await p.waitForSelector('.done'); await p.click('a.ghost'); await p.waitForSelector('.cf-c'); await p.click('.back'); await p.waitForSelector('.cfr'); check('tick after full marks', (await p.locator('.cfr em.ok').count()) === 1);
await p.click('a[href="#/confus/mix"]'); for (let i = 0; i < 10; i++) { await p.waitForSelector('[data-cfo]:not([disabled])'); await pick(i > 1); await p.click('#cfN'); } await p.waitForSelector('.done'); check('mix 8/10 lists pairs to revisit', (await p.textContent('.done h1')).includes('8/10') && (await p.locator('.cfr').count()) >= 1);
await go('word/757', '.cf-in'); check('word page links to its pairs', (await p.locator('.cf-in .cfr').count()) === 1);
// Бүх бүлэг, бүх асуулт: байрлал, өгөгдөл
const all = await p.evaluate(async () => { const a = await cfAll(), out = []; for (const g of a) { cfGroup(g, a); const x = document.querySelector('#app'); if (x.scrollWidth > x.clientWidth) out.push(g.id); for (const q of g.q) { CF.qs = [{ g, q }]; CF.i = 0; CF.key = g.id; cfAsk(); if (x.scrollWidth > x.clientWidth) out.push(q[0][0]); if (!q[3].includes(q[2]) || !q[0][0].includes('（）')) out.push('bad ' + q[0][0]); } } return { n: a.length, q: a.reduce((s, g) => s + g.q.length, 0), out }; }); check('every group and question fits', !all.out.length, all.out.join()); console.log(all.n, 'groups', all.q, 'questions');
levels = ['mine']; await p.goto(B + '/#/'); await p.reload(); await go('confus', '.empty'); check('no HSK level: explains', (await p.textContent('#app')).includes('HSK 1–6'));
check('no page errors', !errs.length, errs.join('|')); console.log(ok, 'pass', bad, 'fail'); await br.close(); srv.close();
