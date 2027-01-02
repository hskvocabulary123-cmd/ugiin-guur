// Локал шалгалт: HSK жишиг шалгалт. API-г дуурайлгана. worker/public/exam/ доторх асуулт, дуу шаардлагатай (репод байхгүй).
// DATA=platform/out node platform/tests/exam_e2e.mjs [зургийн хавтас]   (DARK=1, W=320, PART=1|2|3|4|5|6 сонголттой; 6 = хуруугаар зурах)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA, DARK, W, PART = '123456' } = process.env, OUT = process.argv[2];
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
check('6 levels, HSK 4-6 locked', (await p.locator('.exc').count()) === 6 && (await p.locator('[data-exgo$="-1"][data-m^="LR"]').count()) === 3); await wide('hub'); await shot('01-hub');

let ovf = [];
// Хариулах туслах: right=false бол буруу
const answer = async (right) => { for (const [n, k, len] of await p.evaluate(() => exGroups()[EX.i].q.map((q) => [q.n, q.k, q.o.length]))) await p.click(`[data-ea="${n}:${right ? k : (k + 1) % len}"]`); };
// Бичих: ханзыг зөв, өгүүлбэр, эхийг загвараар нь бөглөнө
const writeAll = async (pics = {}, right = () => true) => { await p.evaluate(() => (localStorage.ug_ink = 'key')); await p.waitForSelector('#exGo'); await wideQ(); await p.click('#exGo'); await p.waitForSelector('#exNx'); const n = await p.evaluate(() => exGroups().length);
  for (let i = 0; i < n; i++) { const q = await p.evaluate(() => { const q = exGroups()[EX.i].q[0]; return { n: q.n, ty: q.ty, a: q.a || q.s }; }); if (q.ty) await p.fill(`[data-ew="${q.n}"]`, right(i) ? q.a : '人'); else await answer(right(i)); await wideQ(); if (pics[i]) await shot(pics[i]); await p.click('#exNx'); } await p.click('#exEnd'); await p.waitForSelector('.done'); };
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
await p.evaluate(() => { exResult(EX.d || ST.d, 'LR', {}, {}); }); await p.waitForSelector('.expt b.weak'); check('weak section score stays beside its name', await p.evaluate(() => [...document.querySelectorAll('.expt')].every((x) => { const b = x.querySelector('b').getBoundingClientRect(), n = x.querySelector('span').getBoundingClientRect(); return b.height < 40 && b.top < n.bottom && b.left >= n.right; }))); await p.locator('.expt').first().scrollIntoViewIfNeeded(); await shot('06-weak');
}
const hub = async () => { await p.goto(B + '/#/games'); await p.waitForSelector('a[href="#/exam"]'); await p.click('a[href="#/exam"]'); await p.waitForSelector('.exc'); };
// HSK 2, 3: бүх асуултын байрлал + цаг дуусахад өөрөө хаагдах
if (PART.includes('2')) for (const lv of ['2', '3']) {
  await hub(); await p.click(`[data-exgo="${lv}-1"][data-m="LRW"]`); await listenAll(() => true); await p.click('#exGo'); await p.waitForSelector('#exClk');
  await readAll(() => true, lv === '3' ? { 22: '08-read-long' } : {}); posts.length = 0; await p.evaluate(() => { EX.left = 1; }); await p.waitForFunction(() => EX.sec === 'W'); await writeAll(lv === '2' ? { 0: '11-w2-comp', 6: '12-w2-char' } : { 5: '13-w3-sen' }); if (lv === '3') { await wide('result with writing'); await shot('14-w3-result'); } const r = posts.find((x) => x[0] === '/api/quiz/result')[1];
  check(`HSK ${lv}: time out closes, full marks`, r.score === r.max_score && r.max_score === (lv === '2' ? 60 : 65), JSON.stringify(r)); }
if (PART.includes('3')) {
levels = ['1', '2', '3', '4']; await p.reload(); await hub();
await p.click('[data-exgo="4-1"][data-m="R"]'); await p.waitForSelector('#exGo'); await p.click('#exGo'); await readAll(() => true, { 22: '09-hsk4' }); await p.click('#exNx'); posts.length = 0; await p.click('#exEnd'); await p.waitForSelector('.done');
check('HSK 4 reading only', JSON.stringify(posts[0][1]).includes('"level":"4-1R","score":32,"max_score":32'), JSON.stringify(posts[0]));
await hub(); await p.click('[data-exgo="4-1"][data-m="L"]'); for (let g = 0; g < 60; g++) { await p.waitForSelector('#exGo,#exNx,.done'); if (await p.locator('.done').count()) break; if (await p.locator('#exGo').count()) await p.click('#exGo'); await wideQ(); await answer(true); if (g === 16) await shot('10-hsk4-listen'); await p.click('#exNx'); }
check('HSK 4 listening only 32/32', (await p.textContent('.done h1')).includes('32/32'));
await hub(); posts.length = 0; await p.click('[data-exgo="4-1"][data-m="W"]'); await writeAll({ 5: '15-w4-essay' });
check('HSK 4 writing only: no score sent, 6 to compare', !posts.some((x) => x[0] === '/api/quiz/result') && (await p.locator('.exmd').count()) === 6 && !(await p.textContent('.done')).includes('NaN')); await wide('writing result');
await hub(); check('hub fine after unscored run', !(await p.textContent('#app')).match(/null|NaN/));
await p.goto(B + '/#/games'); await p.waitForSelector('a[href="#/exam"]'); check('entry on games page', true);
levels = []; await p.reload(); await p.goto(B + '/#/exam'); await p.waitForSelector('.lock, h1:has-text("жишиг")'); check('locked without a book', !(await p.locator('[data-exgo]').count()));
}
for (const [k, lv, R, W, tot] of [['4', '5', 35, 40, 70], ['5', '6', 40, 45, 80]]) if (PART.includes(k)) {
  levels = ['1', '2', '3', '4', '5', '6']; await p.reload(); await hub(); await p.click(`[data-exgo="${lv}-1"][data-m="LRW"]`);
  for (let g = 0; g < 60; g++) { await p.waitForSelector('#exGo,#exNx'); if (await p.evaluate(() => EX.sec === 'R')) break; if (await p.locator('#exGo').count()) await p.click('#exGo'); await wideQ(); await answer(true); if (g === 12) await shot(`2${lv}-listen`); await p.click('#exNx'); }
  await p.click('#exGo'); await p.waitForSelector('#exClk'); check(`HSK ${lv}: reading ${R} min`, (await p.textContent('#exClk')).startsWith(String(R)) || (await p.textContent('#exClk')).startsWith(R - 1 + ':'));
  await readAll((i) => i !== 0, lv === '5' ? { 0: '25-cloze', 3: '25-order', 5: '25-read' } : { 0: '26-cloze', 2: '26-insert', 4: '26-read' });
  if (lv === '5') { await p.click('#exLs'); await p.click('[data-ej="3"]'); const n0 = await p.evaluate(() => exGroups()[3].q[0].n); const a1 = await p.evaluate((n) => EX.ans[n + 1], n0); await p.click(`[data-ea="${n0}:${a1}"]`);
    check('order: a letter is used once', await p.evaluate((n) => EX.ans[n + 1] == null && document.querySelectorAll('.exo.ord .on').length === 4, n0)); await answer(true); check('order: all five placed', await p.evaluate(() => document.querySelectorAll('.exo.ord .on').length === 5)); }
  await p.click('#exLs'); await p.click('#exEnd'); check(`HSK ${lv}: writing next, ${W} min`, (await p.textContent('#app')).includes(W + ':00')); posts.length = 0; await writeAll({ 0: `2${lv}-w1`, 1: `2${lv}-w2` });
  const r = posts.find((x) => x[0] === '/api/quiz/result')[1], w0 = lv === '5' ? 3 : 5; check(`HSK ${lv}: score`, r.max_score === tot && r.score === tot - w0, JSON.stringify(r)); await wide('result ' + lv); await shot(`2${lv}-result`);
  await p.locator('.exw summary').last().click(); await wide('review ' + lv);
}
if (PART.includes('6')) {
  // ink.bin-ээс ханзны зурлагыг уншиж, хулганаар (pointer) зурна
  const u = fs.readFileSync(PUB + '/ink.bin'), C = {}; for (let i = 0, q = 2; i < u.readUInt16LE(0); i++) { const c = String.fromCharCode(u.readUInt16LE(q)), k = u[q + 2] & 63; q += 3; C[c] = []; for (let j = 0; j < k; j++) { const m = u[q++], s = []; for (let y = 0; y < m; y++, q += 2) s.push([u[q], u[q + 1]]); C[c].push(s); } }
  const drawCh = async (ss) => { await p.locator('.inkp canvas').scrollIntoViewIfNeeded(); const b = await p.locator('.inkp canvas').boundingBox(); for (const s of ss) { const at = ([x, y]) => [b.x + b.width * (.1 + .8 * x / 255), b.y + b.height * (.1 + .8 * y / 255)]; await p.mouse.move(...at(s[0])); await p.mouse.down(); for (const z of s.slice(1)) await p.mouse.move(...at(z), { steps: 4 }); await p.mouse.up(); } };
  const ans = (n) => p.evaluate((n) => EX.ans[n], n), pad = () => p.waitForSelector('.inkp canvas');
  levels = ['1', '2', '3', '4']; await p.evaluate(() => localStorage.clear()); await p.reload(); await hub(); await p.click('[data-exgo="2-1"][data-m="W"]'); await p.waitForSelector('#exGo');
  check('intro: no Chinese keyboard needed', (await p.textContent('.expi')).includes('хуруугаараа')); await p.click('#exGo'); await p.waitForSelector('#exNx'); for (let i = 0; i < 5; i++) { await answer(true); await p.click('#exNx'); }
  const T = await p.evaluate(() => exGroups().slice(5).map((g) => g.q[0])); await pad(); check('no keyboard field for a missing character', !(await p.locator('[data-ew]').count())); await wide('draw');
  await drawCh(C[T[0].a]); check('right character accepted, answer not shown', (await ans(T[0].n)) === T[0].a && !(await p.textContent('.exq')).includes(T[0].a)); await shot('61-draw');
  check('page did not scroll or overflow while drawing', await p.evaluate(() => { const c = document.querySelector('.inkp').getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth; }));
  await p.click('[data-eu]'); check('undo: a missing stroke is not accepted', (await ans(T[0].n)) !== T[0].a); await p.click('[data-ec]'); check('clear empties the answer', (await ans(T[0].n)) == null); await drawCh(C[T[0].a]);
  await p.click('#exNx'); await pad(); await drawCh(C['大']); check('another character is wrong', (await ans(T[1].n)) === '大');
  await p.click('#exPv'); await pad(); check('drawing kept when going back', await p.evaluate((n) => EX.ink[n].length, T[0].n) === C[T[0].a].length); await p.evaluate(() => exSave()); await p.reload(); await p.waitForSelector('#exCont'); await p.click('#exCont'); await p.click('#exGo'); await pad();
  check('drawing kept after reload', (await ans(T[0].n)) === T[0].a && await p.evaluate((n) => EX.ink[n].length > 0, T[0].n)); await p.click('#exNx');
  for (const q of T.slice(2)) { await p.click('#exNx'); await pad(); await drawCh(q === T[4] ? C[q.a].slice(0, -1) : C[q.a]); }
  posts.length = 0; await p.click('#exNx'); await p.click('#exEnd'); await p.waitForSelector('.done'); const r = posts.find((x) => x[0] === '/api/quiz/result')[1]; check('score 8/10: one other character, one missing stroke', r.score === 8 && r.max_score === 10, JSON.stringify(r));
  check('result: 5 drawings beside the right characters', (await p.locator('.exdr .inksv').count()) === 5 && /Зурлага дутуу/.test(await p.textContent('.exdr')) && /«大»/.test(await p.textContent('.exdr'))); await wide('draw result'); await p.locator('.exdr').scrollIntoViewIfNeeded(); await shot('62-draw-result');
  await hub(); await p.goto(B + '/#/exam/2-1/dun'); await p.waitForSelector('.exdr'); check('drawings in the saved result', (await p.locator('.exdr .inksv').count()) === 5);
  // Өгүүлбэр, эх: зураад сонголтоос оруулна
  await hub(); await p.click('[data-exgo="3-1"][data-m="W"]'); await p.click('#exGo'); await pad(); await p.click('#exLs'); await p.click('[data-ej="5"]'); await pad(); const sn = await p.evaluate(() => exGroups()[EX.i].q[0].n);
  check('sentence: phone keyboard stays closed', (await p.getAttribute('[data-ew]', 'inputmode')) === 'none'); for (const c of '我很高兴') { await drawCh(C[c]); await p.click(`.inkc [data-ei="${c}"]`); } await p.click('[data-ei="。"]'); check('sentence written by finger', (await ans(sn)) === '我很高兴。', await ans(sn));
  const WO = [[390,1185,350,1202,330,1222,290,1252],[308,1300,380,1270,430,1248,484,1228],[341,1240,346,1310,360,1375,366,1410,366,1447,355,1455,315,1460],[292,1402,302,1378,385,1378,413,1366],[430,1165,437,1195,485,1275,540,1310,628,1355,638,1353],[562,1278,560,1320,545,1375,532,1395],[497,1153,513,1170,575,1193,608,1193]].map((s) => s.reduce((a, v, i) => (i % 2 ? a.at(-1).push((v - 1075) / 2.03) : a.push([(v - 172) / 2.03]), a), []));
  await drawCh(WO); check('loose 我 from a real finger comes first', (await p.textContent('.inkc button')) === '我', await p.textContent('.inkc')); await shot('65-wo'); await p.click('.exdw [data-ec]');
  await p.click('[data-eb]'); check('delete one', (await ans(sn)) === '我很高兴'); await p.evaluate(() => document.querySelector('[data-ew]').setSelectionRange(1, 1)); await drawCh(C['们']); await p.click('.inkc [data-ei="们"]'); check('insert at the cursor', (await ans(sn)) === '我们很高兴'); await drawCh(C['好'].slice(0, 5)); await wide('sentence pad'); await shot('63-sentence');
  await p.click('[data-ep]'); check('keyboard mode says to tap the box', (await p.textContent('.exkey')).includes('хайрцаг дээр дарна уу') && (await p.textContent('.exhow')).includes('打扫')); check('switch to keyboard keeps the text', (await p.inputValue('[data-ew]')) === '我们很高兴' && !(await p.locator('.inkp').count())); await shot('64-key'); await p.click('[data-ep]'); await pad();
  // Өгөгдөл татагдахгүй бол гараар бичих хэлбэр
  await ctx.route('**/ink.bin*', (x) => x.abort()); await p.reload(); await p.waitForSelector('#exCont'); await p.click('#exCont'); await p.click('#exGo'); await p.waitForFunction(() => EX.noInk === true); check('offline: falls back to typing', (await p.locator('[data-ew]').count()) === 1 && !(await p.locator('.inkp').count()) && (await p.inputValue('[data-ew]')) === '我们很高兴'); await ctx.unroute('**/ink.bin*');
}
check('no question overflows sideways', !ovf.length, ovf.join()); check('no page errors', !errs.length, errs.join('|')); console.log(ok, 'pass', bad, 'fail'); await br.close(); srv.close();
