// Локал шалгалт: шалгалтын төлөвлөгөө. API-г дуурайлгана, огноог 2026-12-31 дээр тогтооно.
// node platform/tests/plan_e2e.mjs [зургийн хавтас]   (DARK=1, W=320 сонголттой)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DARK, W } = process.env, OUT = process.argv[2];
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
let plan = null, goal = 10, nw = 0, seen = Array.from({ length: 60 }, (_, i) => i + 1), levels = ['1', '2', '3', '4']; const posts = [];
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), json = (o, c = 200) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  let raw = ''; q.on('data', (d) => (raw += d)); q.on('end', () => {
    const b = raw ? JSON.parse(raw) : null; if (b) posts.push([u.pathname, b]);
    if (u.pathname === '/api/me') return json({ user: { id: 1, role: 'student', phone: '99000000', name: 'Номин', device_limit: 2 }, learners: [{ id: 1, nickname: 'Номин', avatar: '🐴', daily_goal: goal }], devices: [], access: { app: true, levels, r79: [], books: ['b1'], entitlements: [] }, data_version: '1', edits_version: '0' });
    if (u.pathname === '/api/favorites') return json({ ids: [] });
    if (u.pathname === '/api/vocab-edits') return json({ edits: [] });
    if (u.pathname === '/api/cards/state') return json({ plan, today: { new_words: nw, reviews: 5, points: 20 }, goal, streak: 4, week: [], points_total: 320, due: [1, 2], due_count: 2, seen, learned_total: 2 });
    if (u.pathname === '/api/plan') { plan = b.plan; if (plan) goal = b.goal; return json({ ok: true }); }
    const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname);
    if (!f.startsWith(PUB) || !fs.existsSync(f)) { s.writeHead(404); return s.end('{}'); }
    s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
}).listen(0);
const B = 'http://localhost:' + srv.address().port;
let ok = 0, bad = 0; const check = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
const br = await chromium.launch(), errs = [];
const ctx = await br.newContext({ viewport: { width: +(W || 390), height: W === '320' ? 640 : 844 }, deviceScaleFactor: OUT ? 2 : 1, isMobile: true, hasTouch: true, colorScheme: DARK ? 'dark' : 'light' });
const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(new Date('2026-12-31T04:00:00Z'));
const shot = async (n) => { if (OUT) { await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
const wide = async (n) => check(n + ': no sideways overflow', await p.evaluate(() => { const a = document.querySelector('#app'); return a.scrollWidth <= a.clientWidth; }));
const txt = (s) => p.textContent(s), open = async (sel) => { await p.goto(B + '/#/games'); await p.reload(); await p.goto(B + '/#/plan'); await p.waitForSelector(sel); };

await p.goto(B + '/#/'); await p.waitForSelector('#planRow'); check('home row invites', (await txt('#planRow')).includes('Шалгалтын өдрөө')); await p.click('#planRow'); await p.waitForSelector('.pl-ds');
check('11 official dates, 9 Jan closed for registration', (await p.locator('.pl-d').count()) === 11 && (await txt('[data-pd="2027-01-09"]')).includes('бүртгэл хаагдсан') && !(await txt('[data-pd="2027-03-14"]')).includes('хаагдсан'));
check('defaults to HSK 1 (not finished)', (await txt('[data-plv].on')) === 'HSK 1'); await p.click('[data-plv="3"]'); check('from starts at the level in progress', (await txt('[data-pfr].on')) === 'HSK 1');
// 940 үг, 03-14 хүртэл 73 өдөр, 14 өдөр давталт → 59 өдөр → 16
check('HSK 3 by 14 Mar: 16 a day', (await txt('[data-pd="2027-03-14"]')).includes('16 үг')); check('9 Jan: does not fit', (await txt('[data-pd="2027-01-09"] .pl-t')) === 'Багтахгүй', await txt('[data-pd="2027-01-09"]'));
await p.click('[data-pd="2027-01-09"]'); check('cannot save an impossible plan', await p.isDisabled('#plS')); await p.click('[data-pd="2027-03-14"]'); check('summary', (await txt('.pl-sum')).includes('940 үг үлдсэн, 59 өдөр')); await wide('form'); await p.evaluate(() => (document.querySelector('#app').scrollTop = 0)); await shot('01-form'); await p.evaluate(() => document.querySelector('.pl-sum').scrollIntoView()); await shot('02-sum');
await p.click('[data-pfr="3"]'); check('skip lower levels: 500 words', (await txt('.pl-sum')).includes('500 үг')); await p.click('[data-pfr="1"]');
await p.click('[data-plv="5"]'); check('locked level says so', (await txt('.pl-sum')).includes('нээгдээгүй')); await p.click('[data-plv="3"]');
await p.click('#plS'); await p.waitForSelector('.pl-tl'); check('saved with daily goal', JSON.stringify(posts.at(-1)) === JSON.stringify(['/api/plan', { learner_id: 1, plan: { lv: '3', from: '1', date: '2027-03-14', at: '2026-12-31' }, goal: 16 }]), JSON.stringify(posts.at(-1)));
const tl = await txt('.pl-tl'); check('roadmap', tl.includes('HSK 1-ийн үгсийг дуусгана') && tl.includes('1-р сарын 15') || tl.includes('1-р сарын 14'), tl); check('registration deadlines in roadmap', tl.includes('2-р сарын 15') && tl.includes('3-р сарын 4')); check('review starts 28 Feb', tl.includes('2-р сарын 28'), tl); check('roadmap in date order', tl.indexOf('2-р сарын 15') < tl.indexOf('2-р сарын 27') && tl.indexOf('2-р сарын 28') < tl.indexOf('3-р сарын 4')); await wide('plan'); await shot('03-plan'); await p.evaluate(() => document.querySelector('.pl-tl').scrollIntoView()); await shot('04-road');
await p.click('#plGo'); check('cards open at HSK 1', (await p.evaluate(() => localStorage.ug_fc_lv)) === '1');
// Өнөөдөр 6 үг үзсэн: өдрийн тоо өөрчлөгдөхгүй, үлдсэн нь 10
nw = 6; seen = Array.from({ length: 66 }, (_, i) => i + 1); await open('.pl-tl'); check('per day steady while studying, 10 left today', (await txt('.pl-top')).includes('16шинэ') && (await txt('.pl-top')).includes('дахиад 10'), await txt('.pl-top')); check('not behind', !(await p.locator('#plUp').count()));
// 20 хоног алгассан
nw = 0; await p.clock.setFixedTime(new Date('2027-01-20T04:00:00Z')); await open('#plUp'); check('behind: offers a new goal', (await txt('.pl-slow')).includes('24')); await shot('05-behind'); await p.click('#plUp'); await p.waitForSelector('#plUp', { state: 'detached' }); check('goal updated', goal === 24, goal);
await p.goto(B + '/#/'); await p.waitForFunction(() => document.querySelector('#planRow')?.textContent.includes('өдөрт 24')); check('home row shows the plan', true); await shot('06-home');
await p.goto(B + '/#/me'); await p.click('[data-edit]'); check('profile keeps the custom goal', (await p.inputValue('#eG')) === '24');
seen = Array.from({ length: 1000 }, (_, i) => i + 1); await open('.pl-tl'); check('all words seen', (await txt('.pl-top')).includes('үгээ дуусгасан')); await p.clock.setFixedTime(new Date('2027-03-20T04:00:00Z')); await open('#plE'); check('exam passed', (await txt('#app')).includes('өдөр өнгөрсөн'));
await p.click('#plDel'); await p.click('#plY'); await p.waitForSelector('.pl-ds'); check('deleted', plan === null); await p.fill('#plD', '2027-05-01'); await p.waitForSelector('.pl-sum'); check('own date works', (await p.inputValue('#plD')) === '2027-05-01');
check('no page errors', !errs.length, errs.join('|')); console.log(ok, 'pass', bad, 'fail'); await br.close(); srv.close();
