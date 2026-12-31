// Локал шалгалт: бүх дэлгэцийг олон нөхцөлөөр нээж эвдрэл хайна (JS алдаа, халилт, гацсан ачаалал, null/NaN, нэргүй товч, жижиг товч).
// DATA=platform/out node platform/tests/smoke_e2e.mjs [зургийн хавтас]   (SC=new,full,flow…  W=320  DARK=1)
import { createRequire } from 'module';
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright');
const { DATA, DARK, W, SC } = process.env, OUT = process.argv[2];
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public');
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const ALL = ['1', '2', '3', '4', '5', '6', '7-9', 'mine', 'build', 'biz'], range = (a, n) => Array.from({ length: n }, (_, i) => a + i);
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), plus = (n) => new Date(Date.now() + (8 + 24 * n) * 3600e3).toISOString().slice(0, 10);
// mode: ok | e500 (API бүгд 500) | off (API бүгд тасарна) | u401 (дундаас нь гарсан)
const SCS = {
  out: { me: false }, noapp: { lv: [] },
  new: { lv: ['1', '2', '3', '4'] },
  full: { lv: ALL, busy: true, name: 'Өнөрбаярхүү-Алтанцэцэг Мөнх', plan: { lv: '4', from: '1', date: plus(9), at: today } },
  b2: { lv: ['5', '6'], busy: true, plan: { lv: '6', from: '5', date: plus(200), at: today } }, mine: { lv: ['mine'] }, past: { lv: ['1', '2', '3', '4'], busy: true, plan: { lv: '2', from: '1', date: plus(-3), at: plus(-40) } },
  e500: { lv: ['1', '2', '3', '4'], mode: 'e500' }, off: { lv: ['1', '2', '3', '4'], mode: 'off' }, u401: { lv: ['1', '2', '3', '4'], mode: 'u401' },
};
let C = {}, live = false, slow = 0; const posts = [];
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), P = u.pathname, json = (o, c = 200) => { s.writeHead(c, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)); };
  let raw = ''; q.on('data', (d) => (raw += d)); q.on('end', async () => {
    if (slow && P.startsWith('/api/')) await new Promise((r) => setTimeout(r, slow));
    const b = raw ? JSON.parse(raw) : {}, dyn = P.startsWith('/api/') || P.startsWith('/exam/') || P.startsWith('/audio/');
    if (dyn && live && C.mode === 'off') return q.socket.destroy();
    if (dyn && live && C.mode === 'e500') return json({ error: 'server' }, 500);
    if (dyn && live && C.mode === 'u401') return json({ error: 'unauthorized' }, 401);
    if (q.method === 'POST') posts.push([P, b]);
    if (P === '/api/me') return C.me === false ? json({ error: 'unauthorized' }, 401) : json({ user: { id: 1, role: 'student', phone: '99000000', name: C.name || 'Номин', device_limit: 2 }, learners: [{ id: 1, nickname: C.name || 'Номин', avatar: '🐴', daily_goal: 10 }], devices: [{ current: true, last_seen: '2026-12-31 08:00:00' }], access: { app: C.lv.length > 0, levels: C.lv, r79: C.lv.includes('7-9') ? [[5401, 8200], [8201, 11000]] : [], books: C.lv.length ? ['b1'] : [], entitlements: [] }, data_version: '1', edits_version: '0' });
    if (P === '/api/favorites') return json(q.method === 'POST' ? { ok: true } : { ids: C.busy ? range(C.lv.includes('1') ? 1 : 2001, 45) : [] });
    if (P === '/api/vocab-edits') return json({ edits: [] });
    if (P === '/api/demo') { const d = JSON.parse(fs.readFileSync(`${DATA}/vocab-1.json`, 'utf8')); return json({ ...d, items: d.items.slice(0, 50) }); }
    const f0 = C.lv && C.lv.includes('1') ? 1 : 2001;
    if (P === '/api/cards/state') return json({ today: C.busy ? { new_words: 12, reviews: 40, points: 320 } : { new_words: 0, reviews: 0, points: 0 }, goal: 10, streak: C.busy ? 365 : 0, week: C.busy ? range(0, 7).map((i) => ({ date: plus(-i), reviews: 30 * i })) : [], points_total: C.busy ? 1234567 : 0, due: C.busy ? range(f0, 60) : [], due_count: C.busy ? 1260 : 0, seen: C.busy ? range(f0, 900) : [], learned_total: C.busy ? 812 : 0, plan: C.plan || null });
    if (P === '/api/cards/review') return json({ ok: true, today: { new_words: 13 }, streak: 366 });
    if (P === '/api/cards/missed') return json({ ok: true, added: b.ids.length });
    const ach = range(1, 14).map((i) => ({ id: 'a' + i, icon: '🏅', name: 'Долоо хоног дараалан', got: !!C.busy && i < 9 }));
    if (P === '/api/quiz/summary') return json({ by_type: C.busy ? { mc: { plays: 120, best_stars: 3, best_pct: 100 }, timed: { plays: 1, best_stars: 0, best_pct: 10 } } : {}, daily_today: C.busy ? { score: 8, max_score: 10, stars: 2 } : null, points_total: C.busy ? 1234567 : 0, achievements: ach });
    if (P === '/api/quiz/result') return json({ ok: true, stars: 1, points: b.score * 2, achievements: ach });
    if (P === '/api/plan') return json({ ok: true });
    if (P === '/api/exam/history') return json({ items: C.busy ? [{ level: '1-1', score: 36, max_score: 40, at: '2026-12-30 23:50:00' }, { level: '4-1W', score: 3, max_score: 6, at: '2026-12-29 01:00:00' }] : [] });
    const top = range(1, 20).map((r) => ({ rank: r, nickname: r === 2 ? 'Түвшинжаргалантуяа' : 'Бат', avatar: '🐼', points: 99999 - r, me: r === 4 }));
    if (P === '/api/leaderboard') return json({ week_start: '2026-12-28', top: C.busy ? top : [], prev: C.busy ? { week_start: '2026-12-21', top: top.slice(0, 3) } : null });
    const v = P.match(/^\/api\/vocab\/([\w-]+)$/); if (v) return C.lv.includes(v[1]) ? json(JSON.parse(fs.readFileSync(`${DATA}/vocab-${v[1]}.json`, 'utf8'))) : json({ error: 'no_access' }, 403);
    const x = P.match(/^\/exam\/([1-6])-/); if (x && !(C.lv || []).includes(x[1])) return json({ error: 'no_access' }, 403);
    const f = path.join(PUB, P === '/' ? 'index.html' : P); if (!f.startsWith(PUB) || !fs.existsSync(f)) return json({ error: 'not_found' }, 404);
    s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
}).listen(0);
const B = 'http://localhost:' + srv.address().port, found = new Map();
const bad = (sc, r, m) => { const k = m; if (!found.has(k)) found.set(k, []); found.get(k).push(sc + ' ' + r); };
const ROUTES = ['', 'words', 'words?lv=1', 'words?lv=7-9', 'words?lv=fav', 'words?lv=hist', 'word/1', 'word/2001', 'word/5401', 'word/20001', 'word/99999', 'word/abc', 'cards', 'cards?src=fav', 'fav', 'games', 'progress', 'write', 'library', 'me', 'exam', 'exam/1-1/dun', 'exam/9-9/dun', 'plan', 'confus', 'confus/mix', 'confus/zzz', 'story', 'story/1-1', 'story/1-99', 'speak', 'speak/37', 'speak/99999', 'live', 'live/host', 'live/123456', 'play/mc', 'play/match', 'play/puzzle', 'play/listen', 'play/blank', 'play/timed', 'play/daily', 'play/write', 'play/trace', 'play/mc?src=fav', 'soon', 'zzz'];
const br = await chromium.launch();
for (const [sc, conf] of Object.entries(SCS)) {
  if (SC && !SC.split(',').includes(sc)) continue; C = conf; live = false;
  const ctx = await br.newContext({ viewport: { width: +(W || 360), height: 720 }, isMobile: true, hasTouch: true, colorScheme: DARK ? 'dark' : 'light' }), p = await ctx.newPage(); let cur = '';
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  p.on('pageerror', (e) => bad(sc, cur, 'JS алдаа: ' + e.message.slice(0, 160)));
  await p.goto(B + '/#/'); await p.waitForFunction(() => !document.querySelector('.boot'));
  for (const r of ROUTES) {
    cur = r; if (conf.mode) { live = false; await p.goto('about:blank'); await p.goto(B + '/#/me'); await p.waitForSelector('#bO'); live = true; }
    await p.evaluate((h) => { location.hash = '#/' + h; }, r);
    let t = ''; for (let i = 0; i < 25; i++) { await p.waitForTimeout(60); t = await p.evaluate(() => document.querySelector('#app').innerText); if (i > 1 && !/ачаалж байна|бэлдэж байна|холбогдож байна/i.test(t)) break; }
    const o = await p.evaluate(() => { const a = document.querySelector('#app'), w = document.documentElement.clientWidth, vis = (e) => { const r = e.getBoundingClientRect(); return r.width && r.height; }, nm = (e) => `${e.tagName.toLowerCase()}.${e.className}`.slice(0, 60);
      return { wide: a.scrollWidth > w ? [...a.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.chips')).map(nm).slice(0, 2).join() || '?' : '',
        noname: [...document.querySelectorAll('#app button,#app a')].filter((e) => vis(e) && !e.innerText.trim() && !e.getAttribute('aria-label')).map(nm)[0],
        emo: [...document.querySelectorAll('#app button,#app a')].filter((e) => vis(e) && !e.getAttribute('aria-label') && !/[\p{L}\d]/u.test(e.innerText)).map((e) => nm(e) + ' ' + e.innerText)[0],
        small: [...document.querySelectorAll('#app button,#app select')].filter((e) => vis(e) && e.getBoundingClientRect().height < 32).map((e) => nm(e) + ' ' + Math.round(e.getBoundingClientRect().height))[0],
        zoom: [...document.querySelectorAll('#app input:not([type=file]),#app select,#app textarea')].filter((e) => vis(e) && parseFloat(getComputedStyle(e).fontSize) < 16).map(nm)[0],
        dead: !a.innerText.trim(), retry: !!a.querySelector('button,a,.nav') }; });
    const m = t.match(/undefined|\bnull\b|\bNaN\b|\[object|Infinity/); if (m) bad(sc, r, `Бичвэрт ${m[0]}: ${t.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\s+/g, ' ')}`);
    if (/ачаалж байна|бэлдэж байна/i.test(t) && !/Сайн байна уу/.test(t)) bad(sc, r, 'Ачаалал гацсан: ' + t.slice(0, 60).replace(/\s+/g, ' '));
    if (o.dead) bad(sc, r, 'Хоосон дэлгэц'); if (!o.retry) bad(sc, r, 'Гарах, дахин оролдох товчгүй: ' + t.slice(0, 70).replace(/\s+/g, ' '));
    for (const [k, n] of [['wide', 'Хажуу тийш халина'], ['noname', 'Нэргүй товч'], ['emo', 'Зөвхөн дүрстэй, нэргүй товч'], ['small', 'Жижиг товч'], ['zoom', '16px-ээс жижиг талбар (iPhone томруулна)']]) if (o[k]) bad(sc, r, `${n}: ${o[k]}`);
    if (OUT) await p.screenshot({ path: `${OUT}/${sc}_${r.replace(/[/?=]/g, '-') || 'home'}.png` });
  }
  await ctx.close();
}
// ---------- Зан төлөв: хуудас солих, интернэт тасрах, сонголт давхцах ----------
if (!SC || SC.includes('flow')) {
  C = SCS.new; live = false; let n = 0; const T = (m, ok, x = '') => { n++; if (!ok) bad('flow', '', `${m} ${x}`); };
  const ctx = await br.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.on('pageerror', (e) => bad('flow', '', 'JS алдаа: ' + e.message));
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  const go = (h) => p.evaluate((x) => { location.hash = '#/' + x; }, h), txt = () => p.textContent('#app');
  await p.goto(B + '/#/'); await p.waitForSelector('.today');
  slow = 500; for (const a of ['games', 'progress', 'cards', 'plan', 'word/700', 'play/mc', 'fav']) { await go(a); await p.waitForTimeout(80); await go('me'); await p.waitForTimeout(1200); T(`${a} ачаалж байхад гарвал шинэ хуудас хэвээр`, (await txt()).includes('Төхөөрөмж')); } slow = 0;
  await go('play/timed'); await p.waitForSelector('[data-qo]'); await p.click('[data-qo="0"]'); await go('me'); await p.waitForTimeout(1200); T('60 секундээс гарахад дахин гарч ирэхгүй', (await txt()).includes('Төхөөрөмж') && await p.evaluate(() => !G.timer));
  await go('play/match'); await p.waitForSelector('[data-ml]'); for (const id of await p.$$eval('[data-ml]', (e) => e.map((x) => x.dataset.ml))) { await p.click(`[data-ml="${id}"]`); await p.click(`[data-mr="${id}"]`); } await go('me'); await p.waitForTimeout(900); T('Хослуулахаас гарахад дахин гарч ирэхгүй', (await txt()).includes('Төхөөрөмж'));
  // Интернэтгүй үед дүн, картын хариу алдагдахгүй
  const play = async () => { await go('play/mc'); await p.waitForSelector('[data-qo]'); for (let i = 0; i < 10; i++) { await p.click('[data-qo="0"]'); if (i === 9) C = { ...SCS.new, mode: 'off' }, live = true; await p.click('#nx'); } await p.waitForSelector('.done'); };
  await play(); T('Дүнг утсанд хадгалсан гэж хэлнэ', (await txt()).includes('утсанд тань хадгаллаа')); posts.length = 0; C = SCS.new; live = false; await p.reload(); await p.waitForTimeout(700);
  T('Дараа нь дүнг нэг удаа илгээнэ', posts.filter((x) => x[0] === '/api/quiz/result').length === 1 && await p.evaluate(() => !localStorage.ug_unsent));
  await go('cards'); await p.click('#go'); C = { ...SCS.new, mode: 'off' }; live = true; for (let i = 0; i < 3; i++) { await p.waitForSelector('#flip,[data-opt]'); if (await p.locator('#flip').count()) { await p.click('#flip'); await p.click('[data-g="2"]'); } else { await p.click('[data-opt="0"]'); await p.click('#nx'); } }
  posts.length = 0; C = SCS.new; live = false; await p.reload(); await p.waitForTimeout(700); const rv = posts.filter((x) => x[0] === '/api/cards/review'); T('Апп хаагдсан ч картын 3 хариу илгээгдэнэ', rv.length === 1 && rv[0][1].results.length === 3, JSON.stringify(rv));
  // Дундаас нь гарсан: нэвтрэх хуудас шалтгаантайгаа
  C = { ...SCS.new, mode: 'u401' }; live = true; await go('games'); await p.waitForTimeout(500); T('Нэвтрэлт дуусахад нэвтрэх хуудас гарна', (await txt()).includes('Энэ төхөөрөмжөөс гарсан байна')); C = SCS.full; live = false; await p.reload(); await p.waitForSelector('#nav:not(.hide)');
  const cl = await p.evaluate(async () => { let c = 0, few = 0, n = 0; for (const lv of ['1', '4', '7-9', 'mine', 'biz']) { await loadLevel(lv); for (const w of pickN(poolOf(lv), 60)) { n++; const o = [w, ...distractors(w)]; if (o.length < 4) few++; const m = o.map((x) => meanings(x, 1)), h = o.map((x) => x.h); if (new Set(m).size < o.length || new Set(h).size < o.length) c++; } } return { c, few, n }; }); T('Сонголтууд давхцахгүй, 4 байна', !cl.c && !cl.few, JSON.stringify(cl));
  await go('words?lv=4'); await p.waitForSelector('.word'); await go('word/1001'); await p.waitForSelector('[data-back]'); await p.click('[data-back]'); await p.waitForSelector('.word'); T('Буцах товч жагсаалт руу', (await p.evaluate(() => location.hash)).includes('words'));
  const q = await ctx.newPage(); await q.goto(B + '/#/word/5'); await q.waitForSelector('[data-back]'); await q.click('[data-back]'); await q.waitForTimeout(400); T('Шууд холбоосоор орсон үед ч буцах ажиллана', (await q.evaluate(() => location.hash)).includes('words')); console.log('flow', n, 'шалгалт'); await ctx.close();
}
for (const [k, v] of found) console.log('-', k, `(${v.length}) `, v.slice(0, 5).join('; ')); console.log(found.size, 'төрлийн асуудал'); await br.close(); srv.close(); process.exit(found.size ? 1 : 0);
