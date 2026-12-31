// Ангийн тэмцээн: багш өрөө нээнэ, сурагчид 6 оронтой кодоор орж нэгэн зэрэг хариулна.
// Өрөө бүр нэг Durable Object (LiveRoom). WebSocket hibernation ашигладаг тул хүлээж байх хугацаа төлбөргүй.
// Багш, сурагч хоёулаа апп-ын эрхтэй байна (эзний шийдвэр, 2026-12-23). D1-ийг зөвхөн эрх шалгахад уншина; тоглоомын явц D1-д бичигдэхгүй.
import { json, err } from './util.js';
import { accessOf } from './auth.js';

const MAX_PLAYERS = 100;
const MAX_Q = 30;
const READY_MS = 3000;           // асуулт бүрийн өмнөх 3-2-1
const GRACE_MS = 400;            // сүлжээний хоцролтод өгөх илүү хугацаа
const CHANGE_MS = 3000;          // бүгд хариулсны дараа бодлоо өөрчлөх хугацаа
const AUTO_MS = { rev: 7000, board: 5000 }; // автомат горимд хариу, байрыг харуулах хугацаа
const ROOM_TTL = 3 * 3600e3;     // багшийн сүүлийн үйлдлээс хойш өрөө устах хугацаа
const TOP = 10;
const KINDS = ['h2m', 'm2h', 'listen', 'blank'];
const LIMITS = [10, 15, 20, 30];

const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
const cleanName = (x) => str(x, 60).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);

// Багшийн хөтчөөс ирсэн тоглоомыг шалгаж, зөвхөн мэдэгдэх талбаруудыг авна
export function cleanGame(b) {
  const limit = +b.limit;
  if (!LIMITS.includes(limit) || !Array.isArray(b.qs) || b.qs.length < 1 || b.qs.length > MAX_Q) return null;
  const qs = [];
  for (const q of b.qs) {
    if (!q || !KINDS.includes(q.k) || !Array.isArray(q.o) || q.o.length !== 4 || !Number.isInteger(q.ok) || q.ok < 0 || q.ok > 3) return null;
    const p = q.p || {}, w = q.w || {};
    qs.push({
      k: q.k, ok: q.ok,
      p: { h: str(p.h, 60), p: str(p.p, 200), m: str(p.m, 300), a: str(p.a, 300), b: str(p.b, 300) }, // асуултын харагдах хэсэг
      o: q.o.map((o) => ({ t: str(o && o.t, 200), p: str(o && o.p, 200) })),
      w: { id: Number.isInteger(w.id) ? w.id : 0, h: str(w.h, 60), p: str(w.p, 200), m: str(w.m, 300), z: str(w.z, 300), zp: str(w.zp, 400), zm: str(w.zm, 300) }, // хариултын дараа харагдана
    });
  }
  return { title: str(b.title, 60), limit, auto: b.auto === true, qs };
}

// POST /api/live/create {level, title, limit, qs} → {pin}
export async function liveCreate(env, user, body) {
  if (user.role !== 'admin' && !(await accessOf(env, user.id)).levels.includes(String(body.level || ''))) return err('no_access', 403);
  const game = cleanGame(body);
  if (!game) return err('game');
  for (let i = 0; i < 6; i++) {
    const pin = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const r = await room(env, pin).fetch('https://live/init', { method: 'POST', body: JSON.stringify({ pin, uid: user.id, game }) });
    if (r.ok) return json({ pin });
  }
  return err('server', 503);
}
const room = (env, pin) => env.LIVE.get(env.LIVE.idFromName(pin));

// GET /api/live/ws?pin=123456 (WebSocket). Нэвтэрсэн, апп-ын эрхтэй хэрэглэгч.
export async function liveSocket(request, env, url, user) {
  if (request.headers.get('upgrade') !== 'websocket') return err('upgrade', 426);
  if (request.headers.get('origin') !== url.origin) return err('origin', 403);
  const pin = url.searchParams.get('pin') || '';
  if (!/^\d{6}$/.test(pin)) return err('no_room', 404);
  if (!user) return err('unauthorized', 401);
  if (user.role !== 'admin' && !(await accessOf(env, user.id)).app) return err('no_access', 403);
  const r = new Request(request); r.headers.set('x-live-uid', String(user.id));
  return room(env, pin).fetch(r);
}

// Зөв хариулт 500–1000 оноо (хурдан бол их), дараалсан зөв хариултад 100-гаар нэмэгдэнэ (дээд тал нь +500)
export function pointsFor(ms, limitMs, streak) {
  const f = Math.min(1, Math.max(0, ms / limitMs));
  return Math.round(1000 * (1 - f / 2)) + Math.min(5, streak - 1) * 100;
}

export class LiveRoom {
  constructor(ctx) {
    this.ctx = ctx;
    this.m = null; this.qs = []; this.players = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const all = await ctx.storage.list();
      this.m = all.get('m') || null; this.qs = all.get('qs') || [];
      for (const [k, v] of all) if (k.startsWith('p:')) this.players.set(v.id, v);
    });
  }

  async fetch(request) {
    if (new URL(request.url).hostname === 'live') { // зөвхөн Worker дотроос
      if (this.m) return new Response(null, { status: 409 });
      const { pin, uid, game } = await request.json();
      this.m = { pin, uid, n: 0 };
      this.load(game);
      return new Response(null);
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ uid: +request.headers.get('x-live-uid') });
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---------- Төлөв ----------
  load(game) {
    this.qs = game.qs;
    Object.assign(this.m, { title: game.title, limit: game.limit, auto: game.auto, phase: 'lobby', i: -1, t0: 0, st: [] });
    for (const p of this.players.values()) Object.assign(p, { s: 0, ps: 0, streak: 0, right: 0, idx: null, pidx: null, a: null, miss: [] });
    this.ctx.storage.put('qs', this.qs);
    this.savePlayers(); this.save();
  }
  save() { this.m.exp = Date.now() + ROOM_TTL; this.ctx.storage.put('m', this.m); this.ctx.storage.setAlarm(this.m.phase === 'q' ? this.endAt() : this.auto() ? this.m.at : this.m.exp); }
  auto() { return !!(this.m.auto && AUTO_MS[this.m.phase]); }
  // Хариу, байрын дэлгэц рүү шилжих; автомат бол хэзээ үргэлжлэхийг тогтооно
  go(phase) { this.m.phase = phase; this.m.at = Date.now() + (AUTO_MS[phase] || 0); this.save(); this.all(); }
  savePlayer(p) { this.ctx.storage.put('p:' + p.id, p); }
  savePlayers() { if (this.players.size) this.ctx.storage.put(Object.fromEntries([...this.players.values()].map((p) => ['p:' + p.id, p]))); }
  end() { return this.m.end || this.m.t0 + this.m.limit * 1000; }
  endAt() { return this.end() + GRACE_MS; }
  who(ws) { return ws.deserializeAttachment() || {}; }
  sockets() { return this.ctx.getWebSockets().filter((w) => w.readyState === 1); }
  online(except) { return new Set(this.sockets().filter((w) => w !== except).map((w) => this.who(w).pid).filter(Boolean)); }
  send(ws, d) { try { ws.send(JSON.stringify(d)); } catch { /* хаагдсан холболт */ } }
  toHost(d) { for (const w of this.sockets()) if (this.who(w).host) this.send(w, d); }
  all() { for (const w of this.sockets()) { const a = this.who(w); if (a.host || a.pid) this.send(w, this.view(a)); } }

  // Тухайн хүнд харагдах бүтэн төлөв: шинэчлэгдэх, дахин холбогдох хоёрт ижил
  view({ host, pid }) {
    const m = this.m, q = this.qs[m.i], me = pid ? this.players.get(pid) : null;
    const d = { t: m.phase, pin: m.pin, title: m.title, i: m.i, n: this.qs.length };
    if (me) d.you = { name: me.name, av: me.av, s: me.s, r: this.rank(me), of: this.players.size, streak: me.streak };
    if (m.phase === 'lobby') { if (host) d.players = this.roster(); return d; }
    if (m.phase === 'q') {
      const now = Date.now();
      Object.assign(d, { k: q.k, p: q.p, o: q.o, limit: m.limit, wait: Math.max(0, m.t0 - now), left: Math.max(0, this.end() - Math.max(now, m.t0)) });
      if (host) { Object.assign(d, this.count()); d.say = q.k === 'listen' ? q.w.h : ''; d.id = q.k === 'listen' ? q.w.id : 0; if (q.k === 'listen') d.sp = q.w.p; }
      else d.picked = me.a ? me.a.k : null;
      return d;
    }
    if (host && AUTO_MS[m.phase]) { d.auto = m.auto; d.next = this.auto() ? Math.max(0, m.at - Date.now()) : null; }
    if (m.phase === 'rev') {
      Object.assign(d, { k: q.k, p: q.p, o: q.o, ok: q.ok, w: q.w, last: m.i === this.qs.length - 1 });
      if (host) d.cnt = m.st[m.i].cnt;
      else Object.assign(d.you, { k: me.a ? me.a.k : null, pts: me.a ? me.a.pts : 0, up: this.moved(me) });
      return d;
    }
    const list = this.sorted();
    const row = (p) => ({ id: p.id, name: p.name, av: p.av, s: p.s, ps: p.ps, r: this.rank(p), idx: p.idx, pidx: p.pidx, up: this.moved(p) });
    if (m.phase === 'board') {
      d.rows = list.filter((p) => p.idx != null && (p.idx < TOP || p.pidx < TOP || p === me)).map(row);
      if (me) d.me = me.id;
      return d;
    }
    // fin
    d.rows = (host ? list : list.slice(0, TOP)).map((p) => ({ ...row(p), right: p.right }));
    if (host) d.hard = m.st.map((x, i) => ({ w: this.qs[i].w, ok: x.right, of: x.of })).filter((x) => x.of && x.ok < x.of).sort((a, b) => a.ok / a.of - b.ok / b.of).slice(0, 5);
    if (me) { d.me = me.id; d.you.right = me.right; d.miss = me.miss.map((i) => this.qs[i].w); }
    return d;
  }
  roster() { const on = this.online(); return [...this.players.values()].map((p) => ({ id: p.id, name: p.name, av: p.av, on: on.has(p.id) })); }
  // Хариулсан / хариулах ёстой: хариулчихаад тасарсан сурагч хоёуланд нь тоологдоно
  count(except) { const on = this.online(except); let got = 0, of = 0; for (const p of this.players.values()) { if (p.a) got++; if (p.a || on.has(p.id)) of++; } return { got, of }; }
  sorted() { return [...this.players.values()].sort((a, b) => b.s - a.s || (a.idx ?? 1e9) - (b.idx ?? 1e9) || a.n - b.n); }
  rank(p) { let r = 1; for (const x of this.players.values()) if (x.s > p.s) r++; return r; }
  // Хэдэн байр дээшилсэн (+) / доошилсон (−). Эхний асуултын дараа харьцуулах байр байхгүй.
  moved(p) { return this.m.i > 0 && p.pidx != null ? p.pidx - p.idx : 0; }

  // ---------- Явц ----------
  ask(i) {
    Object.assign(this.m, { phase: 'q', i, t0: Date.now() + READY_MS, end: 0 });
    this.m.end = this.m.t0 + this.m.limit * 1000;
    for (const p of this.players.values()) p.a = null;
    this.savePlayers(); this.save(); this.all();
  }
  reveal() {
    const m = this.m, q = this.qs[m.i], cnt = [0, 0, 0, 0];
    const before = new Map(this.sorted().map((p, i) => [p.id, i]));
    let right = 0;
    for (const p of this.players.values()) {
      p.ps = p.s; p.pidx = before.get(p.id);
      if (p.a) cnt[p.a.k]++;
      if (p.a) p.a.pts = 0;
      if (p.a && p.a.k === q.ok) { right++; p.right++; p.streak++; p.a.pts = pointsFor(p.a.ms, m.limit * 1000, p.streak); p.s += p.a.pts; } else { p.streak = 0; p.miss.push(m.i); }
    }
    this.sorted().forEach((p, i) => { p.nidx = i; });
    for (const p of this.players.values()) { p.idx = p.nidx; delete p.nidx; }
    m.st[m.i] = { cnt, right, of: this.players.size };
    this.savePlayers(); this.go('rev');
  }
  maybeAllDone(except) {
    if (this.m.phase !== 'q') return;
    const on = this.online(except);
    const end = Date.now() + CHANGE_MS;
    if (!on.size || this.end() <= end || ![...on].every((id) => this.players.get(id)?.a)) return;
    this.m.end = end; this.save(); // бүгд хариулсан: үлдсэн хугацааг богиносгоно, энэ хооронд хариултаа сольж болно
    for (const w of this.sockets()) this.send(w, { t: 'cut', i: this.m.i, left: CHANGE_MS });
  }

  async webSocketMessage(ws, raw) {
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== 'object') return;
    if (!this.m) { this.send(ws, { t: 'err', e: 'no_room' }); return ws.close(4004, 'no_room'); }
    const a = this.who(ws);
    if (d.t === 'hello') return this.hello(ws, d, a);
    if (a.host) return this.hostMsg(d);
    if (a.pid) return this.playerMsg(ws, d, this.players.get(a.pid));
  }

  hello(ws, d, a) {
    if (a.host || a.pid) return;
    if (d.role === 'host') {
      if (a.uid !== this.m.uid) { this.send(ws, { t: 'err', e: 'no_room' }); return ws.close(4004, 'no_room'); }
      ws.serializeAttachment({ uid: a.uid, host: true });
      return this.send(ws, this.view({ host: true }));
    }
    // Нэг аккаунт = нэг тоглогч: тасарсан ч оноотойгоо буцаж орно
    let p = this.players.get('u' + a.uid);
    if (!p) {
      const name = cleanName(d.name);
      const fail = (e) => this.send(ws, { t: 'err', e });
      if (!name) return fail('live_name');
      if ([...this.players.values()].some((x) => x.name.toLowerCase() === name.toLowerCase())) return fail('name_taken');
      if (this.players.size >= MAX_PLAYERS) return fail('room_full');
      p = { id: 'u' + a.uid, n: ++this.m.n, name, av: str(d.av, 8) || '🐼', s: 0, ps: 0, streak: 0, right: 0, idx: null, pidx: null, a: null, miss: [] };
      this.players.set(p.id, p); this.ctx.storage.put('m', this.m); this.savePlayer(p);
    }
    for (const w of this.sockets()) if (w !== ws && this.who(w).pid === p.id) { w.serializeAttachment({}); w.close(4002, 'replaced'); }
    ws.serializeAttachment({ uid: a.uid, pid: p.id });
    this.send(ws, this.view({ pid: p.id }));
    this.presence();
  }
  presence(except) {
    if (this.m.phase === 'lobby') this.toHost({ t: 'players', players: this.roster() });
    else if (this.m.phase === 'q') this.toHost({ t: 'got', ...this.count(except) });
  }

  hostMsg(d) {
    const m = this.m;
    if (d.t === 'kick') {
      const p = this.players.get(d.id); if (!p) return;
      this.players.delete(p.id); this.ctx.storage.delete('p:' + p.id);
      for (const w of this.sockets()) if (this.who(w).pid === p.id) { w.serializeAttachment({}); this.send(w, { t: 'err', e: 'kicked' }); w.close(4001, 'kicked'); }
      this.presence(); return this.maybeAllDone();
    }
    if (d.t === 'auto') { m.auto = d.on === true; m.at = Date.now() + (AUTO_MS[m.phase] || 0); this.save(); return this.toHost({ t: 'auto', auto: m.auto, next: this.auto() ? AUTO_MS[m.phase] : null }); } // түр зогсоох / үргэлжлүүлэх
    if (d.t === 'again' && m.phase === 'fin') { const g = cleanGame(d.game || {}); if (g) { this.load(g); this.all(); } return; }
    if (d.t === 'end' && m.phase !== 'fin') { // эхлээгүй бол өрөөг хаана, эхэлсэн бол дүнг харуулна
      if (m.phase === 'lobby') return this.destroy();
      m.phase = 'fin'; this.save(); return this.all();
    }
    // Давхар даралтаас хамгаалж, багшийн харж байсан төлөв таарсан үед л урагшилна
    if (d.t !== 'next' || d.p !== m.phase || d.i !== m.i) return;
    if (m.phase === 'lobby') { if (this.players.size) this.ask(0); }
    else this.advance();
  }
  advance() {
    const m = this.m;
    if (m.phase === 'q') this.reveal();
    else if (m.phase === 'rev') this.go(m.i === this.qs.length - 1 ? 'fin' : 'board');
    else if (m.phase === 'board') this.ask(m.i + 1);
  }

  playerMsg(ws, d, p) {
    if (!p) return;
    const m = this.m, now = Date.now();
    if (d.t === 'leave') { this.players.delete(p.id); this.ctx.storage.delete('p:' + p.id); ws.serializeAttachment({}); ws.close(1000, 'left'); this.presence(ws); return this.maybeAllDone(ws); }
    if (d.t !== 'a' || m.phase !== 'q' || d.i !== m.i || (p.a && p.a.k === d.k) || !Number.isInteger(d.k) || d.k < 0 || d.k > 3 || now < m.t0 || now > this.endAt()) return;
    p.a = { k: d.k, ms: now - m.t0 }; // хугацаа дуустал сольж болно: сүүлийн хариулт, түүний хугацаагаар оноо өгнө
    this.savePlayer(p);
    this.presence(); this.maybeAllDone();
  }

  async webSocketClose(ws, code) {
    try { ws.close(code >= 3000 || code === 1000 ? code : 1000); } catch { /* аль хэдийн хаагдсан */ }
    this.gone(ws);
  }
  async webSocketError(ws) { this.gone(ws); }
  gone(ws) { if (this.m && this.who(ws).pid) { ws.serializeAttachment({}); this.presence(ws); this.maybeAllDone(ws); } }

  async alarm() {
    const m = this.m; if (!m) return this.ctx.storage.deleteAll();
    if (m.phase === 'q') return Date.now() >= this.endAt() ? this.reveal() : this.ctx.storage.setAlarm(this.endAt());
    if (this.auto()) return Date.now() >= m.at ? this.advance() : this.ctx.storage.setAlarm(m.at);
    if (Date.now() >= m.exp) return this.destroy();
    return this.ctx.storage.setAlarm(m.exp);
  }
  async destroy() {
    this.m = null; this.qs = []; this.players.clear();
    for (const w of this.ctx.getWebSockets()) { this.send(w, { t: 'err', e: 'closed' }); try { w.close(4004, 'closed'); } catch { /* хаагдсан */ } }
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
}
