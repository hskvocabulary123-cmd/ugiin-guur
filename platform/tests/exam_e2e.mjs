// Локал шалгалт: HSK загвар шалгалт. API-г дуурайлгана. worker/public/exam/ доторх асуулт, дуу шаардлагатай (репод байхгүй).
// DATA=platform/out node platform/tests/exam_e2e.mjs [зургийн хавтас]   (DARK=1, W=320, PART=1|2|3 сонголттой)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA, DARK, W, PART = '123' } = process.env, OUT = process.argv[2];
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
const posts = [], hist = []; let levels = ['1', '2', '3'];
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

await p.goto(B + '/#/'); await p.waitForSelector('a[href="#/exam"]'); await p.click('a[href="#/exam"]'); await p.waitForSelector('.exc');
check('4 levels, HSK 4 locked', (await p.locator('.exc').count()) === 4 && (await p.locator('[data-exgo$="-1"][data-m="LR"]').count()) === 3); await wide('hub'); await shot('01-hub');

let ovf = [];
// Хариулах туслах: right=false бол буруу
const answer = async (right) => { for (const [n, k, len] of await p.evaluate(() => exGroups()[EX.i].q.map((q) => [q.n, q.k, q.o.length]))) await p.click(`[data-ea="${n}:${right ? k : (k + 1) % len}"]`); };
const listenAll = async (right) => { for (let g = 0; g < 60; g++) { await p.waitForSelector('#exGo,#exNx'); if (await p.evaluate(() => EX.sec === 'R')) return; if (await p.locator('#exGo').count()) await p.click('#exGo'); await wideQ(); await answer(right(await p.evaluate(() => EX.i))); await p.click('#exNx'); } };
const wideQ = async () => { const r = await p.evaluate(() => { const a = document.querySelector('#app'); return a.scrollWidth > a.clientWidth ? EX.id + EX.sec + EX.i : ''; }); if (r) ovf.push(r); };
const readAll = async (right, pics = {}) => { const n = await p.evaluate(() => exGroups().length); for (let i = 0; i < n; i++) { await wideQ(); await answer(right(i)); if (pics[i]) await shot(pics[i]); if (i < n - 1) await p.click('#exNx'); } };
if (PART.includes('1')) {
// Сонсох: жинхэнэ тоглуулалт, 2 удаа, тоолуур, өөрөө дараагийнх руу
await p.click('[data-exgo="1-1"][data-m="LR"]'); await p.waitForSelector('#exGo'); await wide('listen intro'); await p.click('#exGo');
await p.waitForFunction(() => document.querySelector('#exAu.on')?.textContent.includes('1-р')); await p.waitForTimeout(900);
check('audio really plays', await p.evaluate(() => !player.paused && player.currentTime > 0)); await wide('listen'); await shot('02-listen');
await p.waitForFunction(() => document.querySelector('#exAu.on')?.textContent.includes('2-р'), null, { timeout: 15000 }); check('plays twice', true);
await p.click('.exb >> nth=0'); await p.waitForFunction(() => document.querySelector('#exAu')?.textContent.includes('Хариулна уу'), null, { timeout: 15000 });
check('picked option stays marked', (await p.locator('.exb.on').count()) === 1);
await p.waitForFunction(() => EX.i === 1, null, { timeout: 18000 }); check('moves on by itself', true);
// Апп далд орох → зогсоно → үргэлжилнэ
await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
check('hidden: paused', (await p.locator('#exRe').count()) === 1 && await p.evaluate(() => player.paused)); await p.evaluate(() => delete document.hidden);
await p.click('#exRe'); await p.waitForFunction(() => document.querySelector('#exAu.on')); check('resumes same clip', await p.evaluate(() => EX.i === 1));
// Гарах, дахин ачаалах, үргэлжлүүлэх
await p.click('#exQuit'); await p.click('#exOut'); await p.waitForSelector('#exCont'); await p.reload(); await p.waitForSelector('#exCont'); await p.click('#exCont'); await p.waitForSelector('#exGo');
check('resume keeps place and answer', await p.evaluate(() => EX.i === 1 && EX.ans[1] === 0)); await p.click('#exGo');
await listenAll(() => true); check('then reading', await p.evaluate(() => EX.sec === 'R')); await p.click('#exGo'); await p.waitForSelector('#exClk');
const t0 = await p.textContent('#exClk'); await p.waitForTimeout(1600); check('clock runs down from 20:00', t0 === '20:00' && (await p.textContent('#exClk')) < t0);
await readAll((i) => i % 5 !== 0, { 6: '03-read', 12: '04-read-bank' });
await p.click('#exLs'); await p.waitForSelector('.exgrid'); check('grid: all answered', (await p.locator('.exgrid .dn').count()) === 20); await shot('05-grid');
await p.click('[data-ej="2"]'); check('grid jumps', await p.evaluate(() => EX.i === 2)); await p.click('#exLs'); posts.length = 0; await p.click('#exEnd'); await p.waitForSelector('.done');
const res = posts.find((x) => x[0] === '/api/quiz/result')[1], miss = posts.find((x) => x[0] === '/api/cards/missed');
const first = await p.evaluate(() => exLoad().last['1-1'].ans[1] === 0 && EX.d.parts[0].g[0].q[0].k === 0);
check('score 36 (or 35: Q1 was picked blind)', res.quiz_type === 'exam' && res.level === '1-1' && res.max_score === 40 && res.score === (first ? 36 : 35), JSON.stringify(res));
check('missed words sent', miss && miss[1].ids.length > 0); check('says not an official score', (await p.textContent('.done')).includes('Албан ёсны HSK оноо биш'));
check('clean finish: run cleared, nav back', await p.evaluate(() => !exLoad().run && !document.querySelector('#nav').classList.contains('hide'))); await wide('result'); await shot('06-result');
await p.locator('.exw').last().scrollIntoViewIfNeeded(); await p.locator('.exw summary').last().click(); await wide('review'); await shot('07-review');
await p.click('#exHm'); await p.waitForSelector('#exHist li'); check('history + last result link', (await p.textContent('#exHist')).includes(res.score + '/40')); await p.click('a[href="#/exam/1-1/dun"]'); await p.waitForSelector('.done'); check('result reopens', (await p.textContent('.done h1')).includes(res.score + '/40'));
}
const hub = async () => { await p.goto(B + '/#/games'); await p.waitForSelector('a[href="#/exam"]'); await p.click('a[href="#/exam"]'); await p.waitForSelector('.exc'); };
// HSK 2, 3: бүх асуултын байрлал + цаг дуусахад өөрөө хаагдах
if (PART.includes('2')) for (const lv of ['2', '3']) {
  await hub(); await p.click(`[data-exgo="${lv}-1"][data-m="LR"]`); await listenAll(() => true); await p.click('#exGo'); await p.waitForSelector('#exClk');
  await readAll(() => true, lv === '3' ? { 22: '08-read-long' } : {}); posts.length = 0; await p.evaluate(() => { EX.left = 1; }); await p.waitForSelector('.done'); const r = posts.find((x) => x[0] === '/api/quiz/result')[1];
  check(`HSK ${lv}: time out closes, full marks`, r.score === r.max_score && r.max_score === (lv === '2' ? 50 : 60), JSON.stringify(r)); }
if (PART.includes('3')) {
levels = ['1', '2', '3', '4']; await p.reload(); await hub();
await p.click('[data-exgo="4-1"][data-m="R"]'); await p.waitForSelector('#exGo'); await p.click('#exGo'); await readAll(() => true, { 22: '09-hsk4' }); await p.click('#exNx'); posts.length = 0; await p.click('#exEnd'); await p.waitForSelector('.done');
check('HSK 4 reading only', JSON.stringify(posts[0][1]).includes('"level":"4-1R","score":32,"max_score":32'), JSON.stringify(posts[0]));
await hub(); await p.click('[data-exgo="4-1"][data-m="L"]'); for (let g = 0; g < 60; g++) { await p.waitForSelector('#exGo,#exNx,.done'); if (await p.locator('.done').count()) break; if (await p.locator('#exGo').count()) await p.click('#exGo'); await wideQ(); await answer(true); if (g === 16) await shot('10-hsk4-listen'); await p.click('#exNx'); }
check('HSK 4 listening only 32/32', (await p.textContent('.done h1')).includes('32/32'));
await p.goto(B + '/#/games'); await p.waitForSelector('a[href="#/exam"]'); check('entry on games page', true);
levels = []; await p.reload(); await p.goto(B + '/#/exam'); await p.waitForSelector('.lock, h1:has-text("загвар")'); check('locked without a book', !(await p.locator('[data-exgo]').count()));
}
check('no question overflows sideways', !ovf.length, ovf.join()); check('no page errors', !errs.length, errs.join('|')); console.log(ok, 'pass', bad, 'fail'); await br.close(); srv.close();
