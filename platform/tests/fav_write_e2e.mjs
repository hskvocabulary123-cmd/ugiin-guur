// Локал шалгалт: «Дуртай үгс», ханз бичих тоглоом, дасгал, аватар. API-г дуурайлгана (сервер, сан хэрэггүй).
// DATA = platform/out хавтас (vocab-*.json, репод байхгүй), HZ = задалсан hanzi-writer-data@2.0.1 (npm).
// DATA=… HZ=… node platform/tests/fav_write_e2e.mjs [зургийн хавтас]
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA, HZ, DARK } = process.env, OUT = process.argv[2];
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
let favs = [], avatar = null, daily = 10; const posts = [];
const seen = [1, 2, 3, 4, 5, 6], due = [1, 2];
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), json = (o, c = 200) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  let raw = ''; q.on('data', (d) => (raw += d)); q.on('end', () => {
    const b = raw ? JSON.parse(raw) : null; if (b) posts.push([u.pathname, b]);
    const t = { new_words: 3, reviews: 5, points: 20 }, ach = [{ id: 'write10', icon: '✍️', name: '10 удаа ханз бичсэн', got: false }];
    if (u.pathname === '/api/me') return json({ user: { id: 1, role: 'student', phone: '99000000', name: 'Номин', device_limit: 2 }, learners: [{ id: 1, nickname: 'Номин', avatar, daily_goal: daily }], devices: [], access: { app: true, levels: ['1', '2'], r79: [], books: ['b1'], entitlements: [] }, data_version: '1', edits_version: '0' });
    if (u.pathname === '/api/favorites') { if (b) { favs = b.on ? [b.vocab_id, ...favs] : favs.filter((x) => x !== b.vocab_id); return json({ ok: true }); } return json({ ids: favs }); }
    if (u.pathname === '/api/vocab-edits') return json({ edits: [] });
    if (u.pathname === '/api/cards/state') return json({ today: t, goal: daily, streak: 4, week: [], points_total: 320, due, due_count: due.length, seen, learned_total: 2 });
    if (u.pathname === '/api/cards/review') return json({ ok: true, today: t, streak: 4 });
    if (u.pathname === '/api/cards/missed') return json({ ok: true, added: b.ids.length });
    if (u.pathname === '/api/quiz/summary') return json({ by_type: {}, daily_today: null, points_total: 320, achievements: ach });
    if (u.pathname === '/api/quiz/result') return json({ ok: true, stars: b.score === b.max_score ? 3 : 1, points: b.score * 4, achievements: ach });
    if (u.pathname === '/api/leaderboard') return json({ week_start: '2026-12-28', top: ['🐴', '🐼', '🦊', '🐵'].map((a, i) => ({ rank: i + 1, nickname: 'Нэр' + i, avatar: a, points: 90 - i, me: !i })), prev: { week_start: '2026-12-21', top: ['🐰', '🐑', '🐯'].map((a, i) => ({ rank: i + 1, nickname: 'Ялагч' + i, avatar: a, points: 90 - i })) } });
    if (u.pathname === '/api/learners/1') { avatar = b.avatar ?? avatar; return json({ ok: true }); }
    const v = u.pathname.match(/^\/api\/vocab\/([\w-]+)$/); if (v) return json(JSON.parse(fs.readFileSync(`${DATA}/vocab-${v[1]}.json`, 'utf8')));
    const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!f.startsWith(PUB) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
}).listen(0);
const B = 'http://localhost:' + srv.address().port;
let ok = 0, bad = 0; const check = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
const br = await chromium.launch(), errs = [];
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: OUT ? 2 : 1, isMobile: true, hasTouch: true, colorScheme: DARK ? 'dark' : 'light' });
await ctx.route('https://cdn.jsdelivr.net/**', (r) => { const c = decodeURIComponent(r.request().url().split('/').pop()); const f = `${HZ}/${c}`; return fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404 }); });
const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
const shot = async (n) => { if (OUT) { await p.waitForTimeout(350); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const go = async (h, sel) => { await p.goto(B + '/#/' + h); await p.waitForSelector(sel); };
const wide = async (n) => check(n + ': no sideways overflow', await p.evaluate(() => document.querySelector('#app').scrollWidth <= document.querySelector('#app').clientWidth));
// Ханзны median-аар жинхэнэ хулганаар зурна; flip = буруу зурлага
async function drawStroke(ch, i, flip) {
  const d = JSON.parse(fs.readFileSync(`${HZ}/${ch}.json`)), bx = await p.locator('#wrP').boundingBox(), sc = (bx.width - 28) / 1024;
  let m = d.medians[i].map(([x, y]) => [bx.x + 14 + x * sc, bx.y + bx.height - 14 - (y + 124) * sc]);
  if (flip) m = [[bx.x + 5, bx.y + 5], [bx.x + 9, bx.y + 9], [bx.x + 14, bx.y + 6]];
  await p.mouse.move(...m[0]); await p.mouse.down(); for (const q of m.slice(1)) await p.mouse.move(...q, { steps: 4 }); await p.mouse.up();
  return d.medians.length;
}
async function drawChar(ch) { const n = await drawStroke(ch, 0); for (let i = 1; i < n; i++) { await p.waitForTimeout(60); await drawStroke(ch, i); } }
const cur = () => p.evaluate(() => ({ w: G.qs[G.i].w.h, ci: G.qs[G.i].ci }));

await go('', '.hm .mc'); await p.waitForFunction(() => document.querySelector('#mcSay').textContent.includes('2 үг давтах'));
check('default avatar is the foal', (await p.evaluate(() => avName(S.learner.avatar))) === 'Унага'); await wide('home'); await shot('01-home');
await p.click('[data-pet]'); check('tap: happy + new line', (await p.locator('.hm .mc').getAttribute('data-mood')) === 'happy' && (await p.textContent('#mcSay')).includes('4 өдөр'));
await p.click('.hm-b [data-avpick]'); await p.click('.avdlg [data-av="🐰"]'); await shot('02-avatar'); await p.click('#avOk'); await p.waitForSelector('.avdlg', { state: 'detached' });
check('avatar saved', avatar === '🐰');

await go('fav', '.hero'); check('empty state', (await p.textContent('#app')).includes('хадгалсан үг алга')); await shot('03-fav-empty');
await go('words?lv=1', '.word'); for (const id of [1, 5, 9]) await p.click(`[data-fav="${id}"]`);
await go('fav', '.favrow.big'); check('3 favourites: writing on, quizzes off', (await p.locator('.feat.off').count()) === 6 && (await p.locator('a[href="#/play/write?src=fav"]').count()) === 1);
await go('words?lv=1', '.word'); for (const id of [12, 20]) await p.click(`[data-fav="${id}"]`);
await p.click('[data-lv="fav"]'); await p.click('.favgo'); await p.waitForSelector('.favrow.big'); check('list button opens the section', (await p.locator('.feat.off').count()) === 0); await wide('fav'); await shot('04-fav');

await p.click('.favrow.big'); const set = new Set(); posts.length = 0;
for (let i = 0; i < 40; i++) { await p.waitForSelector('#flip,#nx,[data-opt],.done'); if (await p.locator('.done').count()) break;
  set.add(await p.evaluate(() => FC.card.it.id)); if (await p.locator('#flip').count()) { await p.click('#flip'); await p.click('[data-g="2"]'); } else { await p.evaluate(() => pick(FC.opts.findIndex((o) => o.id === FC.card.w.id))); if (i === 1) await shot('05-card'); await p.click('#nx'); } }
check('cards: exactly the favourites', [...set].sort((a, b) => a - b).join() === '1,5,9,12,20', [...set].join());
const rv = posts.filter((x) => x[0] === '/api/cards/review').flatMap((x) => x[1].results.map((r) => r.vocab_id)).sort((a, b) => a - b).join();
check('schedule: only due/new words recorded (5 is not due)', rv === '1,9,12,20', rv); await shot('06-cards-done');
for (const t of ['mc', 'match', 'listen', 'blank', 'timed', 'puzzle']) { await go(`play/${t}?src=fav`, '[data-qo],.match,.pieces,.empty .more');
  const r = await p.evaluate(() => ({ f: G.fav, ids: (G.rounds ? G.rounds.flat() : G.qs.map((q) => q.w)).map((w) => w.id), max: G.max })); check('fav game ' + t, r.f && r.ids.length && r.ids.every((i) => favs.includes(i)), JSON.stringify(r)); }
await go('play/match?src=fav', '.match'); for (let k = 0; k < 2; k++) { await p.waitForFunction((n) => G.i === n && document.querySelector('[data-ml]:not(.ok)'), k); for (const id of await p.evaluate(() => G.rounds[G.i].map((w) => w.id))) { await p.click(`[data-ml="${id}"]`); await p.click(`[data-mr="${id}"]`); } }
await p.waitForSelector('.done'); check('match result saved as fav 10/10', JSON.stringify(posts.at(-1)[1]).includes('"level":"fav","score":10,"max_score":10'), JSON.stringify(posts.at(-1)));
await go('play/mc', '[data-qo]'); check('level game still uses the level', await p.evaluate(() => !G.fav && G.lv === '1' && G.max === 10));
await p.evaluate(() => answer(G.qs[0].opts.findIndex((o) => !o.ok))); await shot('07-wrong'); await wide('answer');

await p.click('#nav a[data-r="home"]'); await p.waitForSelector('.hm'); await p.click('a[href="#/write"]'); await p.waitForSelector('.wrc'); await wide('write hub'); await shot('08-write');
await go('play/write?src=fav', '#wrSee'); await p.waitForTimeout(400); let first = true, words = 0;
while (await p.locator('#wrP').count()) { const c = await cur(), ch = [...c.w][c.ci];
  if (first) { await drawStroke(ch, 0, true); await p.waitForSelector('#wrM.bad'); await drawStroke(ch, 0); await shot('09-write-play'); check('page does not scroll while drawing', (await p.evaluate(() => document.getElementById('app').scrollTop)) === 0); const n = JSON.parse(fs.readFileSync(`${HZ}/${ch}.json`)).medians.length; for (let i = 1; i < n; i++) { await p.waitForTimeout(60); await drawStroke(ch, i); } first = false; }
  else { if (words === 1 && !c.ci) { await p.click('#wrSee'); await p.click('#wrGo'); await p.waitForTimeout(250); } await drawChar(ch); }
  await p.waitForFunction((o) => document.querySelector('#nx') || (document.querySelector('#wrP') && G.qs[G.i].ci !== o), c.ci, { timeout: 9000 });
  if (await p.locator('#nx').count()) { words++; if (words === 1) { await shot('10-write-ok'); await wide('write result'); } await p.click('#nx'); }
  await p.waitForTimeout(350); }
await p.waitForSelector('.done'); const res = posts.filter((x) => x[0] === '/api/quiz/result').at(-1)[1];
check('write game: 5 words, peeked word gives no point', res.quiz_type === 'write' && res.max_score === 5 && res.score === 4, JSON.stringify(res)); await shot('11-write-done');

await go('play/trace', '.wr-st'); await p.waitForTimeout(500); await shot('12-trace-see'); let c = await cur(), ch = [...c.w][0];
await p.click('#wrGo'); await p.waitForTimeout(300); await drawStroke(ch, 0); await shot('13-trace-follow'); const n = JSON.parse(fs.readFileSync(`${HZ}/${ch}.json`)).medians.length; for (let i = 1; i < n; i++) { await p.waitForTimeout(60); await drawStroke(ch, i); }
await p.waitForFunction(() => document.querySelectorAll('.wr-st .dn').length === 2); await p.waitForTimeout(300); await drawChar(ch);
await p.waitForFunction(() => document.querySelector('#nx') || G.qs[G.i].ci === 1); check('exercise: see, trace, from memory', true);
await p.click('#nav a[data-r="home"]'); await p.waitForSelector('.hm'); await p.waitForTimeout(1200); check('leaving mid-exercise is clean', (await p.locator('.hm').count()) === 1);
await go('games', '.lb'); await wide('games'); await p.locator('.podium').scrollIntoViewIfNeeded(); await shot('14-games');
await go('me', '[data-edit]'); await p.click('[data-edit]'); await p.locator('.avgrid').scrollIntoViewIfNeeded(); await wide('profile edit'); await shot('15-me');
await p.setViewportSize({ width: 320, height: 568 }); for (const [h, s] of [['', '.hm'], ['fav', '.favrow'], ['write', '.wrc'], ['play/write', '#wrP svg']]) { await go(h, s); await wide('320px ' + (h || 'home')); } await shot('16-small');
console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors', `${ok} PASS, ${bad} FAIL`);
await br.close(); srv.close(); process.exit(bad || errs.length ? 1 : 0);
