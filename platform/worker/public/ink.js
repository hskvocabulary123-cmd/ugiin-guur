// Үгийн гүүр — хуруугаар зурсан ханзыг таних (утсан дээрээ, серверт юу ч илгээхгүй). Өгөгдөл: /ink.bin (tools/ink.mjs).
// Зурсныг 8×8 тор, 8 чиглэлийн зураглал болгож бүх ханзтай харьцуулаад, хамгийн ойр 60-ыг зурлага зурлагаар нь тулгана.
'use strict';
const UG_INK = (() => {
  const G = 8, D = 8, N = G * G * D; let db = null, dbP = null;
  // Хэмжээ, байрлалыг нэг жишигт оруулна; нарийхан ханз (一) хэлбэрээ хадгална
  const norm = (ss) => {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const s of ss) for (const [x, y] of s) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
    const w = c - a, h = d - b, m = Math.max(w, h, 1e-6), q = Math.min(w, h) / m, r = q < .3 ? 1 / m : Math.sqrt(Math.sin((Math.PI / 2) * q)) / Math.min(w, h);
    const sx = w >= h ? 1 / m : r, sy = h >= w ? 1 / m : r;
    return ss.map((s) => s.map(([x, y]) => [(x - (a + c) / 2) * sx + .5, (y - (b + d) / 2) * sy + .5]));
  };
  const resample = (s, n) => { // ижил зайтай n цэг
    let L = 0; const c = [0]; for (let i = 1; i < s.length; i++) c.push((L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1])));
    const o = []; for (let k = 0, i = 1; k < n; k++) { const t = (L * k) / (n - 1); while (i < s.length - 1 && c[i] < t) i++; const q = s[i] || s[0], p = s[i - 1] || q, g = c[i] - c[i - 1] || 1, f = Math.min(1, Math.max(0, (t - c[i - 1]) / g || 0)); o.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); }
    return o; };
  const feat = (ss, out, at) => {
    const v = new Float32Array(N);
    for (const s of ss) for (let i = 1; i < s.length; i++) {
      const [x0, y0] = s[i - 1], dx = s[i][0] - x0, dy = s[i][1] - y0, L = Math.hypot(dx, dy); if (L < 1e-6) continue;
      const an = ((Math.atan2(dy, dx) / (2 * Math.PI)) * D + D) % D, d0 = Math.floor(an) % D, fd = an - Math.floor(an), d1 = (d0 + 1) % D, n = Math.ceil(L / .04), w = L / n;
      for (let k = 0; k < n; k++) {
        const t = (k + .5) / n, gx = (x0 + dx * t) * G - .5, gy = (y0 + dy * t) * G - .5;
        for (let iy = Math.max(0, Math.floor(gy) - 1); iy <= Math.min(G - 1, Math.floor(gy) + 2); iy++) for (let ix = Math.max(0, Math.floor(gx) - 1); ix <= Math.min(G - 1, Math.floor(gx) + 2); ix++) {
          const e = w * Math.exp(-((gx - ix) ** 2 + (gy - iy) ** 2) / 1.1), p = (iy * G + ix) * D; v[p + d0] += e * (1 - fd); v[p + d1] += e * fd; }
      } }
    let z = 0; for (let i = 0; i < N; i++) { v[i] = Math.sqrt(v[i]); z += v[i] * v[i]; } z = 127 / Math.sqrt(z || 1);
    for (let i = 0; i < N; i++) out[at + i] = Math.round(v[i] * z); };
  const parse = (buf) => { const u = new Uint8Array(buf), n = u[0] | (u[1] << 8); let p = 2; const ch = [], st = [];
    for (let i = 0; i < n; i++) { ch.push(String.fromCharCode(u[p] | (u[p + 1] << 8))); const k = u[p + 2]; p += 3; const ss = []; for (let j = 0; j < k; j++) { const m = u[p++], s = []; for (let q = 0; q < m; q++, p += 2) s.push([u[p], u[p + 1]]); ss.push(s); } st.push(ss); }
    return { ch, st, n, F: new Int8Array(n * N), nx: [] }; };
  // Утсыг гацаахгүйн тулд хэсэг хэсгээр бэлдэнэ
  const build = async (buf, rest) => { const d = parse(buf); for (let i = 0, t = Date.now(); i < d.n; i++) { const s = norm(d.st[i]); feat(s, d.F, i * N); d.nx[i] = s; if (rest && Date.now() - t > 12) { await rest(); t = Date.now(); } } return (db = d); };
  const load = () => dbP || (dbP = (async () => { return build(await netBuf('/ink.bin?v=1', null, 12000), () => new Promise((ok) => setTimeout(ok))); })().catch((e) => { dbP = null; throw e; }));
  const P = 8, dist = (a, b) => { let s = 0; for (let i = 0; i < P; i++) s += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]); return s / P; };
  // Зурлагуудыг дарааллаар нь тааруулна; нэг хөдөлгөөнөөр холбож бичсэн 2–3 зурлагыг нэгтгэж үзнэ
  const align = (A, B, skip = .45, trace) => { const n = A.length, m = B.length, W = new Float64Array((n + 1) * (m + 1)).fill(1e9), at = (i, j) => i * (m + 1) + j; W[0] = 0;
    const a = A.map((s) => resample(s, P)), c = {}, join = (S, j, k, t) => (c[t + j + '_' + k] ||= resample(S.slice(j, j + k).flat(), P));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const w = W[at(i, j)]; if (w > 1e8) continue;
      const up = (x, y, v) => { const q = at(x, y); if (w + v < W[q]) { W[q] = w + v; if (trace) trace[q] = at(i, j); } };
      if (i < n) up(i + 1, j, skip); if (j < m) up(i, j + 1, skip);
      if (i < n) for (let k = 1; k <= 3 && j + k <= m; k++) up(i + 1, j + k, dist(a[i], join(B, j, k, 'b')) * k + (k - 1) * .05);
      if (j < m) for (let k = 2; k <= 2 && i + k <= n; k++) up(i + k, j + 1, dist(join(A, i, k, 'a'), resample(B[j], P)) * k + .06); }
    return W[at(n, m)] / Math.max(n, m); };
  // ink: [[[x,y],…],…] → [{ c, s }] ойроос нь эрэмбэлсэн
  const rank = (ink, top = 8) => { if (!db) return []; const ss = norm(ink.filter((s) => s.length).map((s) => (s.length < 2 ? [s[0], [s[0][0] + 1, s[0][1] + 1]] : s))); if (!ss.length) return [];
    const q = new Int8Array(N); feat(ss, q, 0); const sc = [];
    for (let i = 0, p = 0; i < db.n; i++) { let t = 0; for (let k = 0; k < N; k++) t += q[k] * db.F[p++]; sc.push([t / 16129, i]); }
    sc.sort((x, y) => y[0] - x[0]);
    return sc.slice(0, 60).map(([t, i]) => ({ c: db.ch[i], t, al: align(ss, db.nx[i]), n: db.st[i].length })).map((x) => ({ ...x, s: x.t - UG_INK.K * x.al })).sort((x, y) => y.s - x.s).slice(0, top); };
  const strokes = (c) => { const i = db ? db.ch.indexOf(c) : -1; return i < 0 ? 0 : db.st[i].length; };
  // Дутуу зурлага: холбож бичсэнийг дутуу гэж тооцохгүй, харин огт зураагүй зурлагыг олно
  const lack = (ink, c) => { const i = db ? db.ch.indexOf(c) : -1; if (i < 0) return 0; const A = norm(ink.map((s) => (s.length < 2 ? [s[0], [s[0][0] + 1, s[0][1] + 1]] : s))), B = db.nx[i], m = B.length + 1, tr = {}; if (A.length >= B.length) return 0;
    align(A, B, .14, tr); let q = A.length * m + B.length, no = 0, ex = 0; while (q) { const p = tr[q], di = Math.floor(q / m) - Math.floor(p / m), dj = (q % m) - (p % m); if (!di) no++; if (!dj) ex++; q = p; } return Math.max(0, no - ex); };
  // Дутуу ханзны хариу: зөв ханз хамгийн ойр (эсвэл бараг адил ойр, зурлагын тоо нь таарсан), зурлага дутаагүй байх
  const read = (ink, want) => { const r = rank(ink, 3); if (!r.length) return ''; const k = r.findIndex((x) => x.c === want);
    if (k === 0 || (k > 0 && r[0].s - r[k].s < .04 && ink.length === strokes(want))) return lack(ink, want) ? '－' : want; return r[0].c; };
  return { lack, read, K: .4, load, build, rank, strokes, ready: () => !!db };
})();
// Зурах талбар: ss = [[[x,y],…],…] (0–255). Зурлага дуусах бүрд change(ss) дуудна
function inkPad(el, sz, ss, change) {
  el.style.width = el.style.height = sz + 'px'; el.innerHTML = `${UG_HZ.grid(sz)}<canvas role="img" aria-label="Ханз зурах талбар"></canvas>`;
  const c = el.querySelector('canvas'), r = Math.min(3, window.devicePixelRatio || 1), g = c.getContext('2d'); c.width = c.height = sz * r; c.style.width = c.style.height = sz + 'px';
  let cur = null, id = null; const k = (sz * r) / 255;
  const draw = () => { g.clearRect(0, 0, c.width, c.height); g.strokeStyle = getComputedStyle(el).color; g.lineWidth = 9 * k; g.lineCap = g.lineJoin = 'round';
    for (const s of cur ? [...ss, cur] : ss) { g.beginPath(); g.moveTo(s[0][0] * k, s[0][1] * k); for (const [x, y] of s.length > 1 ? s.slice(1) : [[s[0][0] + .5, s[0][1]]]) g.lineTo(x * k, y * k); g.stroke(); } };
  const at = (e) => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map((v) => Math.max(0, Math.min(255, Math.round(v * 255)))); };
  const add = (e) => { const p = at(e), q = cur.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 4) cur.push(p); };
  const end = (e) => { if (!cur || e.pointerId !== id) return; if (e.type === 'pointerup') add(e); ss.push(cur); cur = null; draw(); change(ss); };
  c.onpointerdown = (e) => { if (cur || e.button) return; e.preventDefault(); id = e.pointerId; try { c.setPointerCapture(id); } catch { /* хуучин хөтөч */ } cur = [at(e)]; draw(); };
  c.onpointermove = (e) => { if (!cur || e.pointerId !== id) return; for (const x of e.getCoalescedEvents ? [...e.getCoalescedEvents(), e] : [e]) add(x); draw(); };
  c.onpointerup = c.onpointercancel = end; draw();
  return { undo: () => { ss.pop(); draw(); change(ss); }, clear: () => { ss.length = 0; draw(); change(ss); } };
}
const inkSvg = (ss, sz = 64) => `<svg class="inksv" viewBox="-8 -8 271 271" width="${sz}" height="${sz}" aria-label="Таны зурсан ханз">${ss.map((s) => `<path d="M${s.map((p) => p.join(' ')).join('L')}${s.length < 2 ? 'h1' : ''}"/>`).join('')}</svg>`;
if (typeof module !== 'undefined') module.exports = UG_INK;
