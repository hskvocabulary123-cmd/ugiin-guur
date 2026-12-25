// 1-р үе шатны тест (Node 18+): node tests/auth_test.mjs <URL>   (орчны хувьсагч: ADMIN_KEY, HOOK_SECRET заавал биш)
// Тестийн хэрэглэгчид (утас 8800xxxx) үүсгэж, төгсгөлд нь идэвхгүй болгоно.
import { createHmac } from 'node:crypto';
const BASE = process.argv[2].replace(/\/+$/, ''); const KEY = process.env.ADMIN_KEY; const HOOK = process.env.HOOK_SECRET || '';
let fails = 0;
const check = (name, ok, extra) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (!ok && extra !== undefined ? '  ' + JSON.stringify(extra) : '')); };
class C {
  constructor() { this.cookie = null; }
  async req(path, body, headers = {}, raw) {
    const h = { ...headers }; let data;
    if (body !== undefined || raw !== undefined) { data = raw !== undefined ? raw : JSON.stringify(body); h['content-type'] ||= 'application/json'; }
    if (this.cookie) h.cookie = this.cookie;
    const r = await fetch(BASE + path, { method: data !== undefined ? 'POST' : 'GET', headers: h, body: data });
    const sc = r.headers.get('set-cookie');
    if (sc && sc.startsWith('ug_sess=')) { const v = sc.split(';')[0]; this.cookie = v === 'ug_sess=' ? null : v; }
    let j = {}; try { j = await r.json(); } catch {}
    return [r.status, j];
  }
}
const A = { 'x-admin-key': KEY };
const run = String(100 + Math.floor(Math.random() * 900));
const ph = (i) => `8800${run}${i}`, dev = (i) => `testdevice${run}${String(i).padStart(2, '0')}`;
let s, r, s2;
const u1 = new C();
[s, r] = await u1.req('/api/auth/register', { phone: ph(1), name: 'Тест Нэг', password: 'short', device_id: dev(1) }); check('богино нууц үг → 400', s === 400);
[s, r] = await u1.req('/api/auth/register', { phone: ph(1), name: 'Тест Нэг', password: 'password123', device_id: dev(1) }); check('бүртгүүлэх → 201 + cookie', s === 201 && !!u1.cookie, r);
[s] = await new C().req('/api/auth/register', { phone: ph(1), name: 'x', password: 'password123', device_id: dev(9) }); check('давхар утас → 409', s === 409);
[s, r] = await u1.req('/api/me'); check('me: апп хаалттай', s === 200 && r.access.app === false, r);
[s] = await u1.req('/api/vocab/1'); check('эрхгүй үгийн сан → 403', s === 403);
[s] = await new C().req('/api/vocab/1'); check('нэвтрээгүй үгийн сан → 401', s === 401);
[s] = await new C().req('/api/auth/login', { phone: ph(1), password: 'wrongpass1', device_id: dev(2) }); check('буруу нууц үг → 401', s === 401);
[s] = await u1.req('/api/activate', { code: 'UG-AAAA-BBBB' }, { origin: 'https://evil.example' }); check('өөр origin → 403', s === 403);
let code;
if (HOOK) {
  const hook = async (b) => { const raw = JSON.stringify(b), ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', HOOK).update(ts + '.' + raw).digest('hex');
    return new C().req('/api/hooks/order-paid', undefined, { 'x-ug-timestamp': ts, 'x-ug-signature': sig }, raw); };
  [s, r] = await hook({ order_id: `TEST-${run}-1`, phone: ph(1), items: { b1: 1, b2: 1 }, total: 89000 }); code = r.code; check('hook → код', s === 200 && /^UG-/.test(code || ''), r);
} else {
  [s, r] = await u1.req('/api/admin/codes', { product_ids: ['b1', 'b2'], count: 1 }, A); code = r.codes[0];
  console.log('SKIP hook (HOOK_SECRET тохируулаагүй) — админ кодоор орлуулав');
}
[s, r] = await u1.req('/api/activate', { code: code.toLowerCase().replace('-', ' ') }); check('код идэвхжүүлэх → апп нээгдэв', s === 200 && r.access.app === true, r);
[s, r] = await u1.req('/api/vocab/7-9'); check('эрхтэй: HSK 7–9 = 5600 үг', s === 200 && r.count === 5600);
const u2 = new C(); await u2.req('/api/auth/register', { phone: ph(2), name: 'Тест Хоёр', password: 'password123', device_id: dev(3) });
[s, r] = await u2.req('/api/activate', { code }); check('бусдын ашигласан код → 409', s === 409);
[s, r] = await u2.req('/api/admin/codes', { product_ids: ['mine', 'build'], count: 1 }, A);
[s, r] = await u2.req('/api/activate', { code: r.codes[0] }); check('уул уурхай + барилга → апп хаалттай хэвээр', s === 200 && r.access.app === false, r);
for (let i = 0; i < 2; i++) await u1.req('/api/learners', { nickname: 'Хүүхэд ' + i });
[s] = await u1.req('/api/learners', { nickname: 'Дөрөв' }); check('4 дэх профайл → 409', s === 409);
const d2 = new C(); [s, r] = await d2.req('/api/auth/login', { phone: ph(1), password: 'password123', device_id: dev(4) }); check('2 дахь төхөөрөмж', s === 200 && r.devices_signed_out === 0);
const d3 = new C(); [s, r] = await d3.req('/api/auth/login', { phone: ph(1), password: 'password123', device_id: dev(5) }); check('3 дахь төхөөрөмж → нэгийг гаргав', s === 200 && r.devices_signed_out === 1, r);
[s] = await u1.req('/api/me'); [s2] = await d2.req('/api/me'); check('хамгийн удаан ашиглаагүй нь гарсан', (s === 401) !== (s2 === 401), [s, s2]);
[s] = await u1.req('/api/admin/users?q=' + ph(1)); check('энгийн хэрэглэгч админ API → 401', s === 401 || s === 403);
[s, r] = await new C().req('/api/admin/users?q=' + ph(2), undefined, A); const uid2 = r.users[0].id;
const uid = (await new C().req('/api/admin/users?q=' + ph(1), undefined, A))[1].users[0].id;
[s, r] = await new C().req('/api/admin/entitlements', { user_id: uid2, product_id: 'b3', expires_at: '2027-01-01' }, A); const eid = r.id; check('админ эрх нэмэх', s === 201);
[s, r] = await u2.req('/api/me'); check('u2 апп нээгдэв', r.access.app === true);
await new C().req(`/api/admin/entitlements/${eid}/revoke`, {}, A);
[s, r] = await u2.req('/api/me'); check('эрх хассаны дараа хаагдав', r.access.app === false);
[s] = await d3.req('/api/auth/logout', {}); [s] = await d3.req('/api/me'); check('гарсны дараа → 401', s === 401);
const x = new C(); for (let i = 0; i < 8; i++) await x.req('/api/auth/login', { phone: ph(3), password: 'wrongpass1', device_id: dev(7) });
[s] = await x.req('/api/auth/login', { phone: ph(3), password: 'wrongpass1', device_id: dev(7) }); check('олон буруу оролдлого → 429', s === 429);
// 2-р үе шат: дуртай үг, профайл засах, хуудас/скрипт
[s, r] = await u2.req('/api/me'); const l2 = r.learners[0].id;
[s, r] = await u2.req('/api/favorites', { learner_id: l2, vocab_id: 7, on: true }); check('дуртай үг нэмэх', s === 200);
[s, r] = await u2.req('/api/favorites?learner_id=' + l2); check('дуртай үг жагсаалт = [7]', s === 200 && r.ids.length === 1 && r.ids[0] === 7, r);
[s] = await u1.req('/api/favorites?learner_id=' + l2); check('бусдын профайлын дуртай үг → 404/401', s === 404 || s === 401);
[s] = await u2.req('/api/favorites', { learner_id: l2, vocab_id: 99999, on: true }); check('буруу vocab_id → 400', s === 400);
await u2.req('/api/favorites', { learner_id: l2, vocab_id: 7, on: false }); [s, r] = await u2.req('/api/favorites?learner_id=' + l2); check('дуртай үг хасах', r.ids.length === 0);
[s] = await u2.req('/api/learners/' + l2, { nickname: 'Шинэ нэр', daily_goal: 20, avatar: '🦊' }); [s, r] = await u2.req('/api/me');
check('профайл засах', r.learners[0].nickname === 'Шинэ нэр' && r.learners[0].daily_goal === 20 && r.learners[0].avatar === '🦊', r.learners);
check('me: data_version', typeof r.data_version === 'string' && r.data_version.length > 1);
{ const h = await fetch(BASE + '/'); const t = await h.text(); check('апп хуудас (app.js холбосон)', h.status === 200 && t.includes('/app.js'));
  const js = await fetch(BASE + '/app.js'); check('app.js байна', js.status === 200); }
// 3-р үе шат: флэш карт
[s] = await u2.req('/api/cards/state?learner_id=' + l2); check('эрхгүй флэш карт → 403', s === 403);
await new C().req('/api/admin/entitlements', { user_id: uid2, product_id: 'b1' }, A);
[s, r] = await u2.req('/api/cards/state?learner_id=' + l2); check('карт: эхний төлөв', s === 200 && r.today.new_words === 0 && r.due_count === 0 && r.streak === 0, r);
[s, r] = await u2.req('/api/cards/review', { learner_id: l2, results: [{ vocab_id: 1, grade: 2 }, { vocab_id: 2, grade: 0 }, { vocab_id: 3, grade: 1 }] });
check('карт: хариу хадгалах', s === 200 && r.today.new_words === 3 && r.today.reviews === 3 && r.today.points === 17 && r.streak === 1, r);
[s, r] = await u2.req('/api/cards/state?learner_id=' + l2); check('карт: үзсэн 3, давтах 0 (10 мин хүлээх)', r.seen.length === 3 && r.due_count === 0 && r.points_total === 17, r);
[s, r] = await u2.req('/api/cards/review', { learner_id: l2, results: [{ vocab_id: 1, grade: 2 }] }); check('карт: давтлага шинэ үгэнд тооцогдохгүй', r.today.new_words === 3 && r.today.reviews === 4, r);
[s] = await u2.req('/api/cards/review', { learner_id: l2, results: [{ vocab_id: 1, grade: 5 }] }); check('карт: буруу үнэлгээ → 400', s === 400);
[s] = await u1.req('/api/cards/review', { learner_id: l2, results: [{ vocab_id: 1, grade: 2 }] }); check('карт: бусдын профайл → хаалттай', s !== 200);
{ const a = await fetch(BASE + '/audio/60.bin'); check('аудио: нэвтрээгүй → 401', a.status === 401); }
{ const js = await fetch(BASE + '/cards.js'); check('cards.js байна', js.status === 200); }
// 5-р үе шат: тоглоом, нууц үг солих
[s, r] = await u2.req('/api/quiz/result', { learner_id: l2, quiz_type: 'mc', level: '1', score: 9, max_score: 10, duration_s: 50 }); check('тест: дүн хадгалах (3 од, 18 оноо)', s === 200 && r.stars === 3 && r.points === 18 && r.achievements.find((a) => a.id === 'first_quiz').got, r);
[s] = await u2.req('/api/quiz/result', { learner_id: l2, quiz_type: 'mc', score: 11, max_score: 10 }); check('тест: score > max → 400', s === 400);
[s] = await u2.req('/api/quiz/result', { learner_id: l2, quiz_type: 'hack', score: 1, max_score: 10 }); check('тест: буруу төрөл → 400', s === 400);
[s, r] = await u2.req('/api/quiz/result', { learner_id: l2, quiz_type: 'daily', level: '1', score: 5, max_score: 10 }); check('өдрийн сорил: +20 урамшуулал', s === 200 && r.points === 30, r);
[s] = await u2.req('/api/quiz/result', { learner_id: l2, quiz_type: 'daily', level: '1', score: 10, max_score: 10 }); check('өдрийн сорил 2 дахь → 409', s === 409);
[s, r] = await u2.req('/api/quiz/summary?learner_id=' + l2); check('тест: хураангуй', s === 200 && r.by_type.mc.plays === 1 && r.daily_today && r.points_total >= 48 + 17, r);
[s, r] = await u2.req('/api/leaderboard?learner_id=' + l2); check('тэргүүлэгчид: би жагсаалтад', s === 200 && r.top.some((x) => x.me), r);
[s] = await u2.req('/api/auth/password', { old_password: 'wrongpass1', new_password: 'newpassword1' }); check('нууц үг: буруу хуучин → 401', s === 401);
[s] = await u2.req('/api/auth/password', { old_password: 'password123', new_password: 'newpassword1' }); check('нууц үг солих', s === 200);
[s] = await new C().req('/api/auth/login', { phone: ph(2), password: 'newpassword1', device_id: dev(9) }); check('шинэ нууц үгээр нэвтрэх', s === 200);
{ const js = await fetch(BASE + '/games.js'); check('games.js байна', js.status === 200); }
for (const u of [uid, uid2]) await new C().req(`/api/admin/users/${u}/update`, { disabled: true }, A);
console.log('FAILS', fails); process.exit(fails ? 1 : 0);
