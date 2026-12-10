// Локал шалгалт: профайл зураг + өмнөх 7 хоногийн ялагчид. wrangler dev --local (8787) дээр, 99000001 (админ) … 99000004 хэрэглэгчидтэй.
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = 'http://localhost:8787';
const b = await chromium.launch();
const errs = [];
let ok = 0, bad = 0;
const check = (name, cond) => { if (cond) { ok++; console.log('PASS', name); } else { bad++; console.log('FAIL', name); } };
async function login(phone) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(phone + ': ' + e.message));
  await p.goto(B + '/#/');
  const pwLink = p.locator('text=Нууц үгээр нэвтрэх'); if (await pwLink.count()) await pwLink.first().click();
  await p.fill('#ph', phone); await p.fill('#pw', 'testpass123'); await p.click('#bA');
  await p.waitForSelector('.top', { timeout: 8000 });
  return p;
}
// тест зураг (өнгөт тэгш өнцөгт PNG)
const tmp = await (await b.newPage()).evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 500; const g = c.getContext('2d');
  g.fillStyle = '#2f7d5b'; g.fillRect(0, 0, 800, 500); g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(400, 250, 180, 0, 7); g.fill(); return c.toDataURL('image/png'); });
const fs = await import('fs'); fs.writeFileSync('/tmp/wt/test.png', Buffer.from(tmp.split(',')[1], 'base64'));

const u = await login('99000004');
await u.goto(B + '/#/me'); await u.click('[data-edit]'); await u.setInputFiles('#ePh', '/tmp/wt/test.png');
await u.waitForSelector('.list img.av-img', { timeout: 8000 });
await u.goto(B + '/#/'); await u.waitForSelector('.top');
check('photo shows in header', (await u.locator('.top .avatar img.av-img').count()) === 1);
const r = await u.evaluate(async () => { const m = await (await fetch('/api/me')).json(); const l = m.learners[0]; const x = await fetch(`/api/photo/${l.id}?v=${l.photo_v}`); return { v: l.photo_v, ct: x.headers.get('content-type'), n: (await x.arrayBuffer()).byteLength }; });
check('photo served as jpeg ' + r.n + 'B', r.v && r.ct === 'image/jpeg' && r.n > 500 && r.n < 45000);
const bad1 = await u.evaluate(async () => (await fetch('/api/learners/4/photo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ img: 'data:text/html;base64,PGI+' }) })).status);
check('non-image rejected', bad1 === 400);
const other = await u.evaluate(async () => (await fetch('/api/learners/1/photo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ img: null }) })).status);
check("can't change someone else's photo", other === 404);
await u.goto(B + '/#/games'); await u.waitForSelector('.lb li');
check('podium shows 3 winners', (await u.locator('.podium .pd').count()) === 3);
check('winner #1 is user4 with photo', (await u.locator('.pd.r1 img.av-img').count()) === 1 && (await u.locator('.pd.r1 b').textContent()) === 'Хэрэглэгч4');
check('me congrats', (await u.locator('text=Та ялагчдын нэг боллоо').count()) === 1);
check('this week list has photo', (await u.locator('.lb li img.av-img').count()) === 1);
check('no admin delete for student', (await u.locator('[data-phdel]').count()) === 0);
await u.screenshot({ path: '/tmp/wt/games-student.png', fullPage: true });

const a = await login('99000001');
await a.goto(B + '/#/games'); await a.waitForSelector('.lb li');
check('admin sees delete', (await a.locator('[data-phdel]').count()) === 2);
await a.screenshot({ path: '/tmp/wt/games-admin.png', fullPage: true });
await a.locator('.lb [data-phdel]').click(); await a.locator('.lb [data-phdel]').click();
await a.waitForFunction(() => !document.querySelector('[data-phdel]'));
check('admin deleted photo', (await a.locator('img.av-img').count()) === 0);
await u.goto(B + '/#/'); await u.reload(); await u.waitForSelector('.top');
check('student back to emoji', (await u.locator('.top .avatar img').count()) === 0);
console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors');
console.log(`${ok} PASS, ${bad} FAIL`);
await b.close();
