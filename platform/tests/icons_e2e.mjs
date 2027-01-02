// Локал шалгалт: дэлгэц бүрд emoji үлдээгүй, icons.js дүрсээр солигдсон эсэх + ангийн тэмцээний дэлгэцүүд.
// DATA=platform/out node platform/tests/icons_e2e.mjs [зургийн хавтас]   (DARK=1)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA, DARK } = process.env, OUT = process.argv[2], PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const LV = ['1', '2', '3', '4', '5', '6', '7-9', 'mine', 'build', 'biz'], ids = Array.from({ length: 45 }, (_, i) => i + 2);
const ACH = ['🎯', '🏅', '🏆', '💯', '🌟', '🎮', '📅', '✍️', '🃏', '📚', '🧠', '🎓', '🔥', '🌋', '💎'].map((icon, i) => ({ id: 'a' + i, icon, name: 'Шагнал ' + i, got: i % 4 !== 3 }));
const top = Array.from({ length: 6 }, (_, i) => ({ rank: i + 1, nickname: 'Бат ' + i, avatar: ['🐼', '🦊', '🐯', '🐸', '🐴', '🐵'][i], points: 900 - i, me: i === 3 }));
const srv = http.createServer((q, s) => {
  const P = new URL(q.url, 'http://x').pathname, json = (o, c = 200) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); }, v = P.match(/^\/api\/vocab\/([\w-]+)$/);
  if (P === '/api/me') return json({ user: { id: 1, role: 'admin', phone: '99000000', name: 'Номин', device_limit: 2 }, learners: [{ id: 1, nickname: 'Номин', avatar: '🐴', daily_goal: 10 }], devices: [{ current: true, last_seen: '2026-12-31 08:00:00' }], access: { app: true, levels: LV, r79: [[5401, 11000]], books: ['b1'], entitlements: [] }, data_version: '1', edits_version: '0' });
  if (P === '/api/favorites') return json(q.method === 'POST' ? { ok: true } : { ids });
  if (P === '/api/vocab-edits') return json({ edits: [] });
  if (P === '/api/cards/state') return json({ today: { new_words: 4, reviews: 9, points: 50 }, goal: 10, streak: 5, week: [], points_total: 900, due: ids, due_count: 45, seen: ids, learned_total: 12, plan: null });
  if (P === '/api/quiz/summary') return json({ by_type: { mc: { plays: 2, best_stars: 2, best_pct: 80 } }, daily_today: { score: 8, max_score: 10, stars: 2 }, points_total: 900, achievements: ACH });
  if (P === '/api/quiz/result') return json({ ok: true, stars: 2, points: 20, achievements: ACH });
  if (P === '/api/leaderboard') return json({ week_start: '2026-12-28', top, prev: { week_start: '2026-12-21', top: top.slice(0, 3) } });
  if (P === '/api/exam/history') return json({ items: [] });
  if (v) return json(JSON.parse(fs.readFileSync(`${DATA}/vocab-${v[1]}.json`, 'utf8')));
  if (P.startsWith('/api/')) return json({ ok: true });
  const f = path.join(PUB, P === '/' ? 'index.html' : P); if (!f.startsWith(PUB) || !fs.existsSync(f)) return json({ error: 'not_found' }, 404);
  s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
}).listen(0);
const B = 'http://localhost:' + srv.address().port, br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: OUT ? 2 : 1, colorScheme: DARK ? 'dark' : 'light' }), p = await ctx.newPage(), errs = [];
await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort()); p.on('pageerror', (e) => errs.push(e.message));
let ok = 0, no = 0; const T = (n, c, x = '') => { c ? ok++ : no++; console.log(c ? 'PASS' : 'FAIL', n, x); };
const left = () => p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), o = []; while (w.nextNode()) { const n = w.currentNode; if (!n.parentElement.closest('.exe,.av-emo,script,textarea,title') && /[\p{Extended_Pictographic}\u2190-\u21ff\u2700-\u27bf]/u.test(n.data.replace(/[←→↑↓©®™]/g, ''))) o.push(n.data.trim().slice(0, 40)); } return o; });
const shot = async (n, full) => { if (!OUT) return; if (full) { const h = await p.evaluate(() => document.querySelector('#app').scrollHeight + 90); await p.setViewportSize({ width: 390, height: Math.min(2400, Math.max(844, h)) }); } await p.waitForTimeout(150); await p.screenshot({ path: `${OUT}/${n}.png` }); await p.setViewportSize({ width: 390, height: 844 }); };
const check = async (n, full) => { const l = await left(); T(n + ': emoji үлдээгүй', !l.length, l.slice(0, 4).join(' | ')); await shot(n, full); };
await p.goto(B + '/#/'); await p.waitForSelector('#nav:not(.hide)');
for (const r of ['', 'words', 'words?lv=fav', 'word/1', 'word/20001', 'cards', 'games', 'progress', 'fav', 'write', 'library', 'me', 'exam', 'plan', 'confus', 'story', 'speak', 'speak/37', 'live', 'live/host', 'play/trace', 'admin/codes']) {
  await p.evaluate((h) => { location.hash = '#/' + h; }, r); await p.waitForTimeout(450); await check(r.replace(/\W/g, '-') || 'home', true);
}
// Дуртай товч: дарахад дүрс солигдоно
await p.evaluate(() => { location.hash = '#/words?lv=1'; }); await p.waitForSelector('[data-fav="1"]'); await p.click('[data-fav="1"]');
T('зүрх дарахад улаан дүрс', await p.evaluate(() => { const b = document.querySelector('[data-fav="1"]'); return b.classList.contains('fav') && !!b.querySelector('svg.t-r') && !b.textContent; }));
await p.click('[data-fav="1"]'); T('дахин дарахад хоосон зүрх', await p.evaluate(() => !!document.querySelector('[data-fav="1"] svg.t-m')));
// Карт: хариултын товч; тест: зөв/буруу, дүн
await p.evaluate(() => { localStorage.ug_fc_type = 'A'; location.hash = '#/cards'; }); await p.waitForSelector('#go'); await p.click('#go'); await p.waitForSelector('#flip,[data-opt]'); if (await p.locator('#flip').count()) await p.click('#flip'); await check('card-back');
await p.evaluate(() => { location.hash = '#/play/mc'; }); await p.waitForSelector('[data-qo]'); await p.click('[data-qo="0"]'); await check('mc-answer');
for (let i = 0; i < 10; i++) { if (i) await p.click('[data-qo="0"]'); await p.click('#nx'); } await p.waitForSelector('.done'); await check('mc-done');
// Ангийн тэмцээн
const rows = top.map((x, i) => ({ id: 'u' + i, name: x.nickname, av: x.avatar, r: i + 1, idx: i, pidx: 5 - i, up: 3 - i, s: 900 - i * 50, ps: 800, right: 5, on: true })), base = { title: 'HSK 1', i: 1, n: 10, pin: '123456', me: 'u3', players: rows, you: { name: 'Бат 3', av: '🐸', s: 750, k: 0, pts: 90, streak: 3, r: 4, of: 6, up: 1, right: 5 }, rows, q: { k: 'h2m', p: { h: '爱', p: 'ài' } } };
const w = { id: 1, h: '爱', p: 'ài', m: 'Хайрлах', z: '我爱学习。', zp: 'Wǒ ài xuéxí.', zm: 'Би сурах дуртай.' };
for (const [n, host, d] of [['live-lobby', 1, { t: 'lobby' }], ['live-lobby-me', 0, { t: 'lobby' }], ['live-rev', 0, { t: 'rev', k: 'h2m', p: { h: '爱' }, o: [{ t: 'Хайрлах' }, { t: 'Идэх' }, { t: 'Явах' }, { t: 'Унтах' }], ok: 0, w }], ['live-board', 0, { t: 'board' }], ['live-final', 1, { t: 'fin' }]]) {
  await p.evaluate(([h, x]) => { L.host = !!h; liveMsg(x); }, [host, { ...base, ...d }]); await p.waitForTimeout(n === 'live-board' ? 1800 : 200); await check(n);
}
// Шалгалтын зураг (асуултын агуулга) хэвээр
await p.evaluate(() => { const e = document.createElement('div'); e.innerHTML = '<span class="exe">🏠</span><textarea>🔐</textarea>'; e.id = 'zz'; document.body.append(e); }); await p.waitForTimeout(50);
T('шалгалтын зураг, бичвэрийн талбар хэвээр', await p.evaluate(() => document.querySelector('#zz .exe').textContent === '🏠' && document.querySelector('#zz textarea').value === '🔐'));
T('JS алдаагүй', !errs.length, errs.join(' | ')); console.log(ok + ' PASS, ' + no + ' FAIL'); await br.close(); srv.close(); process.exit(no ? 1 : 0);
