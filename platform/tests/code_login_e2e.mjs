// Утас + кодоор нэвтрэх e2e (wrangler dev --local, HOOK_SECRET .dev.vars-д). node code_login_e2e.mjs
import crypto from 'crypto';
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const B = 'http://localhost:8787', S = 'hook_secret_test_0123456789abcdefXYZ', K = 'test_admin_key_0123456789abcdef';
let pass = 0, fail = 0; const ok = (n, c) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const rnd = () => String(80000000 + Math.floor(Math.random() * 9999999));
const hook = async (phone, items) => { const body = JSON.stringify({ order_id: 'T' + Date.now() + Math.random(), phone, name: 'T', items, total: 1, invoice_id: 'I' });
  const ts = String(Math.floor(Date.now() / 1000)); const sig = crypto.createHmac('sha256', S).update(ts + '.' + body).digest('hex');
  return (await (await fetch(B + '/api/hooks/order-paid', { method: 'POST', headers: { 'content-type': 'application/json', 'x-ug-timestamp': ts, 'x-ug-signature': sig }, body })).json()).code; };
const post = async (p, b, ck) => { const r = await fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: JSON.stringify(b) }); return { st: r.status, j: await r.json(), ck: (r.headers.get('set-cookie') || '').split(';')[0] }; };
const A = rnd(), Bp = rnd(), C = rnd();
const c1 = await hook(A, { b1: 1 });
let r = await post('/api/auth/code', { phone: A, code: c1.toLowerCase().replace(/-/g, ''), device_id: 'devAAAAAAAA1' });
ok('new phone + code → 200', r.st === 200);
const me = await (await fetch(B + '/api/me', { headers: { cookie: r.ck } })).json();
ok('b1 levels open', me.access.levels.join() === '1,2,3,4');
r = await post('/api/auth/code', { phone: A, code: c1, device_id: 'devAAAAAAAA2' }); ok('same phone again → 200', r.st === 200);
r = await post('/api/auth/code', { phone: Bp, code: c1, device_id: 'devBBBBBBBB1' }); ok('other phone → code_other_phone', r.j.error === 'code_other_phone');
r = await post('/api/auth/code', { phone: A, code: 'UG-AAAA-AAAA', device_id: 'devAAAAAAAA1' }); ok('bad code → code_invalid', r.j.error === 'code_invalid');
r = await post('/api/auth/code', { phone: A, code: c1, device_id: 'devAAAAAAAA3' }); ok('3rd device kicks 1', r.j.devices_signed_out === 1);
// шинэ код (өөр утасны захиалга) + бүртгэлтэй утас → татгалзана
const c2 = await hook(C, { mine: 1 });
r = await post('/api/auth/code', { phone: A, code: c2, device_id: 'devAAAAAAAA1' }); ok('foreign new code on existing phone → phone_exists', r.j.error === 'phone_exists');
// өөрийн дугаарын 2 дахь захиалга → нэмэгдэнэ
const c3 = await hook(A, { build: 1 });
r = await post('/api/auth/code', { phone: A, code: c3, device_id: 'devAAAAAAAA1' }); ok('own 2nd order code → 200', r.st === 200);
const me2 = await (await fetch(B + '/api/me', { headers: { cookie: r.ck } })).json();
ok('levels now include build', me2.access.levels.includes('build') && me2.access.levels.includes('1'));
r = await post('/api/auth/login', { phone: A, password: '-', device_id: 'devAAAAAAAA1' }); ok('password "-" cannot log in', r.st === 401);
// UI: дэлгүүрийн холбоос → код бөглөгдсөн → утас бичээд нэвтэрнэ
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(B + '/#/?code=' + c2); await p.waitForSelector('#cd');
ok('code prefilled', (await p.inputValue('#cd')) === c2);
await p.fill('#ph', C); await p.click('#bA'); await p.waitForTimeout(2500);
const m3 = await p.evaluate(async () => (await fetch('/api/me')).json());
ok('UI login → mine open', m3.access && m3.access.levels.join() === 'mine');
ok('pending code cleared', await p.evaluate(() => !localStorage.ug_code));
await p.goto(B + '/#/me'); await p.waitForTimeout(1200); ok('Би shows code', (await p.content()).includes(c2));
await p.screenshot({ path: '/tmp/wt/me.png' });
const p2 = await b.newPage({ viewport: { width: 390, height: 844 } }); p2.on('pageerror', (e) => errs.push(e.message));
await p2.goto(B + '/'); await p2.waitForSelector('#cd'); await p2.screenshot({ path: '/tmp/wt/login.png' });
await p2.click('#tP'); ok('password toggle', await p2.isVisible('#pw'));
ok('no page errors', errs.length === 0); if (errs.length) console.log(errs);
await b.close(); console.log(`${pass} PASS, ${fail} FAIL`);
