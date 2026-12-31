// Локал шалгалт: хариуны эхэнд сүлжээ гацахад апп мөнхөд хүлээхгүй. DATA=platform/out node platform/tests/stall_e2e.mjs
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA } = process.env, PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
let stall = null, drip = null; const levels = ['1', '2', '3', '4', '5', '6'], t = { new_words: 0, reviews: 0, points: 0 };
const srv = http.createServer((q, s) => {
  const P = new URL(q.url, 'http://x').pathname, v = P.match(/^\/api\/vocab\/([\w-]+)$/), J = {
    '/api/me': { user: { id: 1, role: 'student', phone: '99000000', name: 'Номин', device_limit: 2 }, learners: [{ id: 1, nickname: 'Номин', avatar: '🐴', daily_goal: 10 }], devices: [], access: { app: true, levels, r79: [], books: ['b1'], entitlements: [] }, data_version: '1', edits_version: '0' },
    '/api/favorites': { ids: [] }, '/api/vocab-edits': { edits: [] }, '/api/cards/state': { today: t, goal: 10, streak: 0, week: [], points_total: 0, due: [], due_count: 0, seen: [], learned_total: 0 },
    '/api/quiz/summary': { by_type: {}, daily_today: null, points_total: 0, achievements: [] }, '/api/leaderboard': { week_start: '2026-12-28', top: [], prev: null }, '/api/exam/history': { items: [] } };
  const f = v ? `${DATA}/vocab-${v[1]}.json` : path.join(PUB, P === '/' ? 'index.html' : P);
  const body = J[P] ? Buffer.from(JSON.stringify(J[P])) : fs.existsSync(f) ? fs.readFileSync(f) : P.startsWith('/audio/') ? Buffer.alloc(5000) : null;
  if (!body) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': v || J[P] ? 'application/json' : MIME[path.extname(f)] || 'application/octet-stream', 'content-length': body.length, 'cache-control': 'no-store' });
  if (stall && stall.test(P)) return s.write(body.subarray(0, 200));
  if (drip && drip.test(P)) { let i = 0; const k = Math.ceil(body.length / 8), go = () => { if (i >= 8) return s.end(); s.write(body.subarray(i * k, ++i * k)); setTimeout(go, 700); }; return go(); }
  s.end(body);
}).listen(0);
const B = 'http://localhost:' + srv.address().port; let ok = 0, bad = 0; const check = (n, c) => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n); };
const br = await chromium.launch();
const run = async (n, hash, act, want) => {
  const p = await (await br.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => check(n + ': ' + e.message, false));
  // Хүлээх хугацааг 10 дахин богиносгоно
  await p.addInitScript(() => { const f = window.setTimeout; window.setTimeout = (g, ms, ...a) => f(g, ms >= 8000 ? ms / 10 : ms, ...a); });
  await p.goto(B + '/#/'); await p.waitForSelector('.today'); await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForTimeout(300);
  check(n, await want(p, await act(p)).then(() => true, () => false)); await p.context().close();
};
const no = async () => {}, retry = (p) => p.waitForSelector('#retry', { timeout: 6000 });
{
  stall = /^\/api\/vocab\/|^\/books\/books|^\/exam\/.*\.bin|^\/audio\//;
  await Promise.all([
    run('word list: retry', '#/words?lv=1', no, retry), run('books: retry', '#/library', no, retry),
    run('exam audio: retry', '#/exam', async (p) => { await p.locator('.exc .btn').first().click(); }, retry),
    run('word audio: gives up', '#/me', (p) => p.evaluate(() => audioPack(7).then(() => 'x', (e) => e.message)), async (p, r) => { if (r !== 'offline') throw 0; }),
  ]);
  stall = null; drip = /^\/exam\/1-1\.bin/;
  await run('slow but moving audio finishes, percent shown', '#/exam', async (p) => { await p.locator('.exc .btn').first().click(); }, async (p) => { await p.waitForFunction(() => /\d+%/.test(document.querySelector('#exLd')?.textContent || ''), null, { timeout: 5000 }); await p.waitForSelector('#exQuit', { timeout: 15000 }); });
}
console.log(ok, 'pass', bad, 'fail'); await br.close(); srv.closeAllConnections(); srv.close();
