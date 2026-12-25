import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = 'http://localhost:8787';
const b = await chromium.launch();
const errs = [];
let ok = 0, bad = 0;
const check = (name, cond) => { if (cond) { ok++; console.log('PASS', name); } else { bad++; console.log('FAIL', name); } };

async function login(phone, pw) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(phone + ': ' + e.message));
  await p.goto(B + '/#/');
  await p.fill('#ph', phone); await p.fill('#pw', pw); await p.click('#bA');
  await p.waitForSelector('.top', { timeout: 8000 });
  return p;
}
const shot = (p, n) => p.screenshot({ path: `/tmp/wt/${n}.png`, fullPage: true });

const a = await login('99000001', 'testpass123');
check('home has admin link', await a.locator('a[href="#/admin"]').count() > 0);
await a.goto(B + '/#/admin'); await a.waitForSelector('.stats .stat'); await shot(a, 'a-home');
check('stats users=2', (await a.locator('.stats .stat b').first().textContent()) === '2');

// user list + detail
await a.goto(B + '/#/admin/users?q=99000002'); await a.waitForSelector('#ul .list li a');
check('search finds student', (await a.locator('#ul .list li').count()) === 1);
await a.click('#ul .list li a'); await a.waitForSelector('#fG');
await a.selectOption('#gP', 'b1'); await a.fill('#gN', 'дансаар төлсөн'); await a.click('#fG button');
await a.waitForFunction(() => document.body.innerText.includes('Апп нээлттэй'));
check('grant b1 -> app open', true);
// revoke then restore
await a.click('[data-ent$="/revoke"]'); await a.waitForSelector('[data-ent$="/restore"]');
check('revoke works', await a.locator('text=Апп хаалттай').count() > 0);
await a.click('[data-ent$="/restore"]'); await a.waitForSelector('[data-ent$="/revoke"]');
// temp password (two-step)
await a.click('#bPw'); await a.click('#bPw'); await a.waitForSelector('#mPw b');
const tmp = (await a.locator('#mPw b').textContent()).trim();
check('temp password shown', /^[a-z2-9]{10}$/.test(tmp));
await shot(a, 'a-user');

// codes
await a.goto(B + '/#/admin/codes'); await a.waitForSelector('#fK');
await a.check('#fK input[value="b2"]'); await a.fill('#kN', '2'); await a.click('#fK button');
await a.waitForSelector('#kOut textarea');
const codes = (await a.inputValue('#kOut textarea')).split('\n');
check('2 codes created', codes.length === 2 && /^UG-/.test(codes[0]));
await shot(a, 'a-codes');

// word edit
await a.goto(B + '/#/word/1'); await a.waitForSelector('[data-edsense="1:1"]');
await a.click('[data-edsense="1:1"]'); await a.waitForSelector('.adm-form');
await a.fill('.adm-form textarea[data-k="mn"]', 'Хайрлах (ЗАСВАР ТЕСТ)');
await a.click('.adm-form [data-act=save]');
await a.waitForFunction(() => document.body.innerText.includes('ЗАСВАР ТЕСТ'));
check('edit visible to admin', true);
await shot(a, 'a-word');
await a.goto(B + '/#/admin/edits'); await a.waitForSelector('[data-rev]');
check('edit listed', (await a.locator('[data-rev]').count()) === 1);

// student: login with temp password, sees edit + app open, words list
const s = await login('99000002', tmp);
await s.goto(B + '/#/word/1'); await s.waitForFunction(() => document.body.innerText.includes('ЗАСВАР ТЕСТ'), null, { timeout: 8000 }).catch(() => {});
check('student sees edit', (await s.content()).includes('ЗАСВАР ТЕСТ'));
check('student has no edit button', (await s.locator('[data-edsense]').count()) === 0);
const st = await s.evaluate(async () => (await fetch('/api/admin/stats')).status);
check('student blocked from admin API', st === 401);
await s.goto(B + '/#/admin'); await s.waitForTimeout(500);
check('student redirected from #/admin', !s.url().includes('admin'));
// student activates code
await s.goto(B + '/#/me'); await s.fill('#code', codes[0]); await s.click('#fC button');
await s.waitForTimeout(1500);
check('code activated (b2 pill)', (await s.content()).includes('HSK 5–6'));

// revert edit
await a.goto(B + '/#/admin/edits'); await a.waitForSelector('[data-rev]'); await a.click('[data-rev]');
await a.waitForFunction(() => !document.querySelector('[data-rev]'));
await a.goto(B + '/#/word/1'); await a.waitForSelector('.sense');
check('revert restored original', !(await a.content()).includes('ЗАСВАР ТЕСТ'));
await a.goto(B + '/#/admin/codes'); await a.waitForSelector('#kl li');
check('used code shows phone', (await a.content()).includes('99000002'));
await a.goto(B + '/#/admin'); await a.waitForSelector('.stats .stat'); await shot(a, 'a-home2');

console.log('errors', errs);
console.log(`RESULT ${ok} pass, ${bad} fail`);
await b.close();
