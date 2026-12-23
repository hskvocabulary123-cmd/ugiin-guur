// Локал шалгалт: ангийн тэмцээн. wrangler dev --local (8787), HSK 1 өгөгдөл, 99000001, 99000002 (b1 эрхтэй), 99000003 (эрхгүй), нууц үг testpass123,
// мөн 101–120 дугаартай b1 эрхтэй хэрэглэгчид, sessions.id = sid(дугаар).
// Ажиллуулах: node platform/tests/live_e2e.mjs [зургийн хавтас]
import { createRequire } from 'module';
import { cleanGame, pointsFor } from '../worker/src/live.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = 'http://localhost:8787', OUT = process.argv[2];
let ok = 0, bad = 0; const errs = [];
const check = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
const until = async (f, n, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 50)); } throw new Error('timeout: ' + n); };

// ---- цэвэр функц
check('points: fast 1000, slow 500, streak bonus capped', pointsFor(0, 20000, 1) === 1000 && pointsFor(20000, 20000, 1) === 500 && pointsFor(0, 20000, 9) === 1500);
const gq = { k: 'h2m', ok: 1, p: { h: '爱' }, o: [{ t: 'a' }, { t: 'b' }, { t: 'c' }, { t: 'd' }], w: { id: 1, h: '爱' } };
check('bad games rejected', !cleanGame({ limit: 7, qs: [gq] }) && !cleanGame({ limit: 20, qs: [] }) && !cleanGame({ limit: 20, qs: [{ ...gq, ok: 4 }] }) && !!cleanGame({ limit: 20, qs: [gq] }));

const b = await chromium.launch();
const page = async (name, vp, extra = {}) => { const c = await b.newContext({ viewport: vp, deviceScaleFactor: 2, ...extra }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); return p; };
const shot = (p, n) => (OUT ? p.screenshot({ path: `${OUT}/${n}.png` }) : null);
const login = async (p, phone) => { await p.goto(B + '/#/'); await p.click('#tP'); await p.fill('#ph', phone); await p.fill('#pw', 'testpass123'); await p.click('#bA'); await p.waitForSelector('.top'); };
// Дэлгэцгүй сурагч: асуулт бүрд wrong() буруу, эс бөгөөс зөв хариулна (зөвийг багшийн хөтчөөс тестэд дамжуулна)
let key = [];
const sid = (n) => String(n).padStart(64, '0'); // сурагч-робот бүр өөрийн аккаунттай
let uid = 100;
function bot(pin, name, { user = ++uid,  delay = 300, right = () => true } = {}) {
  const o = { name, msgs: [], last: null, errors: [] };
  o.open = () => new Promise((res) => {
    const ws = o.ws = new WebSocket(`ws://localhost:8787/api/live/ws?pin=${pin}`, { headers: { origin: B, cookie: 'ug_sess=' + sid(user) } });
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', role: 'player', name, av: '🐸'}));
    ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.t === 'err') { o.errors.push(d.e); res(); } else if (d.t !== 'ack') { o.last = d; o.msgs.push(d); res(); }
      if (d.t === 'q' && d.picked == null && delay != null) setTimeout(() => { const c = key[d.i]; ws.readyState === 1 && ws.send(JSON.stringify({ t: 'a', i: d.i, k: right(d.i) ? c : (c + 1) % 4 })); }, d.wait + delay); };
    ws.onclose = (e) => { o.code = e.code; res(); };
  });
  return o;
}

// ---- эрх
const na = await page('noaccess', { width: 390, height: 844 }); await login(na, '99000003');
const st = await na.evaluate(async () => (await fetch('/api/live/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"level":"1"}' })).status);
check('create refused without the level', st === 403, st);
check('create refused when signed out', (await fetch(B + '/api/live/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status === 401);
{ const x = bot('999999', 'Хэнч биш'); await x.open(); check('unknown code → no_room', x.errors[0] === 'no_room', x.errors); }

// ---- багш өрөө нээнэ
const h = await page('host', { width: 1366, height: 768 }); await login(h, '99000001');
await h.goto(B + '/#/games'); await h.click('a[href="#/live/host"]'); await h.waitForSelector('#bH');
await h.click('[data-lc="lv"][data-v="1"]'); await h.click('[data-lc="n"][data-v="5"]'); await h.click('[data-lc="limit"][data-v="10"]'); await h.click('[data-lc="auto"][data-v="false"]');
await shot(h, '1-setup');
h.on('request', (r) => { if (r.url().endsWith('/api/live/create')) key = JSON.parse(r.postData()).qs.map((q) => q.ok); });
await h.click('#bH'); await h.waitForSelector('.lcode');
const pin = (await h.locator('.lcode').textContent()).replace(/\D/g, '');
check('6 digit code', /^\d{6}$/.test(pin)); check('start disabled with nobody', await h.locator('#lnx').isDisabled());
await h.waitForSelector('#lqr svg');

// ---- эрхгүй, нэвтрээгүй хүн орж чадахгүй
const wsStatus = (headers) => new Promise((r) => { const w = new WebSocket(`ws://localhost:8787/api/live/ws?pin=${pin}`, { headers }); w.onopen = () => r('open'); w.onerror = () => r('refused'); });
check('socket refused when signed out', (await wsStatus({ origin: B })) === 'refused');
const ck = (await na.context().cookies())[0].value;
check('socket refused without a book', (await wsStatus({ origin: B, cookie: 'ug_sess=' + ck })) === 'refused');
check('socket refused from another site', (await wsStatus({ origin: 'https://evil.example', cookie: 'ug_sess=' + sid(101) })) === 'refused');
await na.goto(`${B}/#/live/${pin}`); await na.waitForSelector('.banner'); check('no-book student sees the lock message', (await na.locator('#lpin').count()) === 0);

// ---- сурагч холбоосоор орж, нэвтрээд шууд тэмцээндээ очно
const s = await page('student', { width: 390, height: 844 }); await s.goto(`${B}/#/live/${pin}`); await s.click('#tP'); await s.fill('#ph', '99000002'); await s.fill('#pw', 'testpass123'); await s.click('#bA'); await s.waitForSelector('#lnm');
check('code prefilled from link', (await s.inputValue('#lpin')) === pin);
await s.fill('#lnm', '<b>Болд</b>'); await shot(s, '2-join'); await s.click('#bJ'); await s.waitForSelector('.lbig');
await h.waitForSelector('#lpl [data-kick]');
check('name shown as text, not html', (await h.locator('#lpl [data-kick]').textContent()).includes('<b>Болд</b>') && (await h.locator('#lpl b').count()) === 0);
{ const x = bot(pin, '<B>болд</B>'); await x.open(); check('same name refused', x.errors[0] === 'name_taken'); x.ws.close(); }
{ const x = bot(pin, 'Луйварчин'); const ws = new WebSocket(`ws://localhost:8787/api/live/ws?pin=${pin}`, { headers: { origin: B, cookie: 'ug_sess=' + sid(119) } }); const e = await new Promise((r) => { ws.onopen = () => ws.send('{"t":"hello","role":"host"}'); ws.onmessage = (m) => r(JSON.parse(m.data)); }); check('student cannot become host', e.e === 'no_room'); }
const bots = [bot(pin, 'Сараа', { delay: 100 }), bot(pin, 'Тэмүүлэн', { delay: 900, right: (i) => i !== 0 }), bot(pin, 'Анужин', { delay: 1500, right: (i) => i % 2 === 0 }), bot(pin, 'Номин', { delay: 600, right: (i) => i > 1 }), ...Array.from({ length: 11 }, (_, k) => bot(pin, 'Сурагч ' + (k + 1), { delay: 400 + k * 90, right: (i) => (i + k) % 3 !== 0 }))];
for (const x of bots) await x.open();
const rude = bot(pin, 'Муу нэр', { delay: null }); await rude.open();
await until(async () => (await h.textContent('#lcnt')) === '17', '17 players');
const kb = h.locator('#lpl [data-kick]', { hasText: 'Муу нэр' }); await kb.click(); await h.locator('#lpl .arm').click();
await until(() => rude.code === 4001, 'kicked'); check('kick works', rude.errors.includes('kicked'));
await until(async () => (await h.textContent('#lcnt')) === '16', '16'); await shot(h, '3-lobby');

// ---- 1-р асуулт
await h.click('#lnx'); await s.waitForSelector('.lready'); await s.waitForSelector('[data-la]:not([disabled])', { timeout: 6000 });
check('answer not sent to students during the question', bots[0].last.t === 'q' && !('ok' in bots[0].last) && !('w' in bots[0].last) && !JSON.stringify(bots[0].last).includes('"ok"'));
await shot(h, '4-question-host'); await shot(s, '5-question-student');
await s.click(`[data-la="${(key[0] + 1) % 4}"]`); await s.waitForTimeout(200); await s.click(`[data-la="${key[0]}"]`); // буруугаа зөв болгож солино
await s.waitForFunction(() => document.querySelector('#lnote')?.textContent.includes('илгээгдлээ'));
await h.waitForSelector('.lo.yes', { timeout: 8000 }); // бүгд хариулмагц хугацаа дуусахыг хүлээхгүй
await s.waitForSelector('.lres.ok'); check('changed answer counts, student sees points', /\+\d/.test(await s.textContent('.lres')));
await shot(h, '6-reveal-host'); await shot(s, '7-reveal-student');
check('counts add up to 16', (await h.locator('.lo em').allTextContents()).reduce((a, x) => a + +x, 0) === 16);
await h.click('#lnx'); await h.waitForSelector('.lbd'); await s.waitForSelector('.lbd');
await h.waitForTimeout(2000);
const order = async (p) => p.evaluate(() => [...document.querySelectorAll('.lbd .lrow')].filter((e) => e.style.opacity !== '0').sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => +e.querySelector('.pt').textContent.replace(/\D/g, '')));
let o = await order(h); check('board: 10 rows, sorted by score', o.length === 10 && o.every((v, i) => !i || v <= o[i - 1]), o);

// ---- 2-р асуулт: сурагч хуудсаа сэргээнэ, хоосон орхино, хугацаа өөрөө дуусна
await h.click('#lnx'); await s.waitForSelector('[data-la]:not([disabled])', { timeout: 6000 });
const before = bots[0].last.you.s;
bots[0].ws.send(JSON.stringify({ t: 'a', i: 0, k: key[0] })); // хуучин асуултын хариулт
await s.reload(); await s.waitForSelector('[data-la]:not([disabled])', { timeout: 6000 }); check('student resumes after reload', (await s.textContent('.lme')).includes('Болд'));
await h.reload(); await h.waitForSelector('#lgot'); check('teacher resumes after reload', true);
await s.waitForSelector('.lres.bad', { timeout: 14000 }); check('timer ends the question by itself', (await s.textContent('.lres')).includes('амжсангүй'));
check('fast right answer adds points', bots[0].last.you.s > before + 900, [before, bots[0].last.you]);
check('stats after resume', bots[0].last.you.of === 16);
await h.click('#lnx'); await s.waitForSelector('.lbd'); await h.waitForTimeout(150); await shot(h, '8-board-start'); await h.waitForTimeout(650); await shot(h, '8-board-moving'); await h.waitForTimeout(1500); await shot(h, '9-board-host'); await shot(s, '10-board-student');
check('moves shown with arrows', (await h.locator('.mv.up').count()) > 0 && (await h.locator('.mv.dn').count()) > 0);
o = await order(h); check('board 2 sorted', o.every((v, i) => !i || v <= o[i - 1]), o);

// ---- холболт тасарч нэрээр буцаж орох, хожуу орох
const an = bots[2], sc = an.last.you.s; an.ws.close(); await new Promise((r) => setTimeout(r, 300)); await an.open(); check('dropped student returns with score', an.last.you.s === sc && an.errors.length === 0, [sc, an.last]);
const late = bot(pin, 'Хожуу', { delay: 200 }); await late.open(); check('late join starts at 0', late.last.you.s === 0 && late.last.you.of === 17);

for (let i = 2; i < 5; i++) {
  await h.click('#lnx'); await s.waitForSelector('[data-la]:not([disabled])', { timeout: 6000 });
  if (i === 2) { await shot(h, '11-q3-host'); await shot(s, '11-q3-student'); await h.click('#lnx'); } // «Хариуг харах»
  else { if (i === 3) { await shot(h, '11-q4-host'); await shot(s, '11-q4-student'); } await s.click(`[data-la="${key[i]}"]`); }
  await h.waitForSelector('.lo.yes', { timeout: 14000 }); await s.waitForSelector('.lres');
  await h.click('#lnx'); if (i < 4) await h.waitForSelector('.lbd');
}
await h.waitForSelector('.podium'); await s.waitForSelector('.podium'); await shot(h, '12-final-host'); await shot(s, '13-final-student');
check('winner is Сараа', (await h.textContent('.pd.r1 b')) === 'Сараа', await h.textContent('.pd.r1 b'));
check('teacher sees everyone', (await h.locator('.lb li').count()) === 14); check('hard words listed', (await h.locator('.lhz').count()) > 0);
check('student sees own missed words', (await s.locator('.lhz').count()) >= 1);

// ---- ижил ангитай дахин
await h.click('#lag'); await h.waitForSelector('#bH'); await h.click('[data-lc="auto"][data-v="true"]'); await h.click('#bH'); await h.waitForSelector('.lcode'); await s.waitForSelector('.lbig');
check('replay keeps players, resets scores', (await h.textContent('#lcnt')) === '17' && bots[0].last.t === 'lobby' && bots[0].last.you.s === 0);
// ---- автомат горим: багш зөвхөн эхлүүлнэ
await h.click('#lnx'); const t0 = Date.now();
await s.waitForSelector('.lres', { timeout: 16000 }); await h.waitForSelector('#lau'); await h.waitForTimeout(300); await shot(h, '15-auto'); check('auto: button shows countdown', /· \d/.test(await h.textContent('#lnx')));
await s.waitForSelector('.lbd', { timeout: 9000 }); await s.waitForSelector('.lready', { timeout: 7000 }); check('auto: next question without the teacher', (await s.textContent('.lready')).includes('2-р асуулт'), Date.now() - t0);
await h.waitForSelector('#lgot', { timeout: 6000 }); await h.click('#lnx'); await h.waitForSelector('#lau'); await h.click('#lau'); await h.waitForFunction(() => document.querySelector('#lau')?.textContent.includes('Автоматаар'));
await h.waitForTimeout(8000); check('pause holds the answer screen', (await h.locator('.lo.yes').count()) === 1);
await h.click('#lau'); await s.waitForSelector('.lbd', { timeout: 9000 }); check('resume continues', true);
await h.click('[data-lx]'); await h.click('[data-lx]'); await h.waitForSelector('.podium'); await h.click('#lag'); await h.waitForSelector('#bH');
key = []; await h.click('#bH'); await h.waitForSelector('.lcode');
await h.click('[data-lx]'); await h.click('[data-lx]'); await h.waitForSelector('#bH');
await until(() => bots[0].errors.includes('closed'), 'closed'); check('closing tells students', true);
await s.waitForSelector('#mJ'); await s.waitForFunction(() => document.querySelector('#mJ').textContent.includes('хаасан'));
{ const x = bot(pin, 'Дараа'); await x.open(); check('closed code is gone', x.errors[0] === 'no_room'); }
await h.goto(B + '/#/games'); await h.waitForSelector('.lcta'); check('nav back after leaving', await h.locator('#nav').isVisible() && !(await h.evaluate(() => document.body.className.includes('live')))); await shot(h, '14-games');
// ---- скрипт удаан ачаалсан ч апп нээгдэнэ (/api/me түрүүлж ирэх үед)
await h.route('**/live.js*', async (r) => { await new Promise((x) => setTimeout(x, 1200)); await r.continue(); });
await h.goto(B + '/?slow#/'); await h.waitForSelector('.top', { timeout: 6000 }); check('home opens when live.js loads late', true);
await b.close();
console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); console.log(`${ok} PASS, ${bad} FAIL`);
process.exit(bad || errs.length ? 1 : 0);
