// Локал шалгалт: богино түүх. API-г дуурайлгана. worker/public/exam/ доторх асуулт, дуу шаардлагатай (репод байхгүй).
// DATA=platform/out node platform/tests/story_e2e.mjs [зургийн хавтас]   (DARK=1, W=320 сонголттой)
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
await go('', '#stDay .stday'); const day = () => p.locator('#stDay .stday'), href = () => day().getAttribute('href');
check('home: today story = first unread of own level', (await href()) === '#/story/1-1' && (await day().textContent()).includes('Өнөөдрийн түүх')); await wide('home'); await day().scrollIntoViewIfNeeded(); await shot('00-home');
await go('games', 'a[href="#/story"]'); await p.click('a[href="#/story"]'); await p.waitForSelector('a[href="#/story/1-1"]'); check('hub: 10 stories at level 1', (await p.locator('a.favrow:not(.stday)[href^="#/story/1-"]').count()) === 10); await wide('hub'); await shot('01-hub');
await p.click('a[href="#/story/1-1"]'); await p.waitForSelector('.stl'); check('read: 8 lines, pinyin on, translation off', (await p.locator('.stl').count()) === 8 && await p.locator('.stl .expy').first().isVisible() && !(await p.locator('.stl .stm').first().isVisible())); await wide('read'); await shot('02-read');
await p.locator('.stw', { hasText: '电影' }).first().click(); await p.waitForSelector('.stpop'); check('tap word: meaning', (await p.textContent('.stpop')).includes('Кино')); await shot('03-word'); await p.click('#stX'); check('popup closes', (await p.locator('.stpop').count()) === 0);
await p.click('#stMn'); check('translation shown', await p.locator('.stl .stm').first().isVisible()); await p.click('#stPy'); check('pinyin hidden', !(await p.locator('.stl .expy').first().isVisible())); await shot('04-mn');
await p.click('#stPlay'); await p.waitForFunction(() => document.querySelector('.stl.on')?.dataset.i === '1', null, { timeout: 15000 }); check('plays on to line 2', (await p.textContent('#stPlay')).includes('Зогсоох') && await p.evaluate(() => !player.paused)); await shot('05-play');
await p.click('#stPlay'); check('stops, offers to continue', await p.evaluate(() => player.paused) && (await p.textContent('#stPlay')).includes('Үргэлжлүүлж'));
await p.click('[data-stp="1"]'); await p.waitForFunction(() => !document.querySelector('.stl.on') , null, { timeout: 15000 }); check('single line ends by itself', await p.evaluate(() => ST.tok === null));
const pick = async (q, right) => { const k = await p.evaluate((q) => ST.d.q[q].k, q); await p.click(`[data-q="${q}"] [data-sto="${right ? k : (k + 1) % 3}"]`); };
await pick(0, true); await pick(1, false); await pick(2, true); await p.waitForFunction(() => document.querySelector('#stP')?.textContent.includes('оноо')); const r = posts.find((x) => x[0] === '/api/quiz/result')[1]; check('result 2/3 saved', r.quiz_type === 'story' && r.score === 2 && r.max_score === 3 && r.level === '1', JSON.stringify(r)); await wide('end'); await shot('06-end');
await p.click('#stPlay'); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = '#/games'; }); await p.waitForTimeout(500); check('leaving stops audio', await p.evaluate(() => player.paused && ST.tok === null));
await go('story', '.st-ok'); check('list shows result', (await p.textContent('.st-ok')).includes('2/3'));
check('today story: read, same story until tomorrow', (await href()) === '#/story/1-1' && (await day().textContent()).includes('✓ 2/3') && (await day().textContent()).includes('Маргааш'));
const re = async (f) => { await p.evaluate(f); await p.goto(B + '/#/'); await p.reload(); await p.waitForSelector('#stDay .stday'); };
await re(() => { const c = JSON.parse(localStorage.ug_st_day_1); c.day = '2026-01-01'; localStorage.ug_st_day_1 = JSON.stringify(c); }); check('next day: next unread story', (await href()) === '#/story/1-2');
await re(() => { localStorage.ug_fc_lv = '3'; }); check('level changed: story of new level', (await href()) === '#/story/3-1');
await re(() => { const d = {}; for (let i = 1; i < 11; i++) d['3-' + i] = 3; localStorage.ug_story_1 = JSON.stringify(d); localStorage.removeItem('ug_st_day_1'); }); check('level finished: goes to next level', (await href()) === '#/story/4-1');
await re(() => { const d = {}; for (const l of [1, 2, 3, 4, 5, 6]) for (let i = 1; i < 11; i++) d[l + '-' + i] = 3; localStorage.ug_story_1 = JSON.stringify(d); localStorage.removeItem('ug_st_day_1'); }); check('all read: offers to read again', /3-\d+$/.test(await href()) && (await day().textContent()).includes('дахин унших'));
await re(() => { localStorage.ug_st_day_1 = '{bad'; localStorage.ug_story_1 = '{"1-1":2}'; localStorage.ug_fc_lv = '1'; }); check('broken storage: still works', (await href()) === '#/story/1-2'); await go('story', '.st-ok');
const out = await p.evaluate(async () => { const o = [], x = document.querySelector('#app'); let n = 0, w = 0; for (const lv of ['1', '2', '3', '4', '5', '6']) for (const s of ST.idx.get(lv)) { const d = await api(`/exam/${lv}-s${s.n}.json`); stRead(d, lv, s.n); document.querySelector('#stMn').click(); n++; if (x.scrollWidth > x.clientWidth) o.push(lv + s.n); const m = await exClips(ST.id); if (m.size !== d.l.length) o.push('audio ' + lv + s.n); for (const [k, g] of Object.entries(d.g)) { w++; if (!g[1] || !g[0]) o.push('gloss ' + k); } for (const q of d.q) if (!(q.k in q.o)) o.push('q'); } return { n, w, o }; }).catch((e) => ({ o: [e.message] })); check('all stories fit, audio per line, every word explained', !out.o.length, out.o.join()); console.log(out.n, 'stories', out.w, 'words');
levels = []; await p.goto(B + '/#/'); await p.reload(); await go('story', '#app h1'); check('locked without a book', (await p.locator('.stl').count()) === 0 && (await p.locator('#stDay').count()) === 0); levels = ['mine']; await p.reload(); await p.waitForSelector('.empty'); check('terms book only: explains', (await p.textContent('#app')).includes('HSK 1–6'));
check('no page errors', !errs.length, errs.join('|')); console.log(ok, 'pass', bad, 'fail'); await br.close(); srv.close();
