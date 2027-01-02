// Үгийн гүүр — хуруугаар зурсан ханзыг таних (утсан дээрээ, серверт юу ч илгээхгүй). Өгөгдөл: /ink.bin (tools/ink.mjs).
// Зурсныг 8×8 тор, 8 чиглэлийн зураглал болгож бүх ханзтай харьцуулаад, хамгийн ойр 400-г зурлага зурлагаар нь тулгана.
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
  const parse = (buf) => { const u = new Uint8Array(buf), n = u[0] | (u[1] << 8); let p = 2; const ch = [], st = [], lv = [];
    for (let i = 0; i < n; i++) { ch.push(String.fromCharCode(u[p] | (u[p + 1] << 8))); const k = u[p + 2] & 63; lv.push((u[p + 2] >> 6) / 2); p += 3; const ss = []; for (let j = 0; j < k; j++) { const m = u[p++], s = []; for (let q = 0; q < m; q++, p += 2) s.push([u[p], u[p + 1]]); ss.push(s); } st.push(ss); }
    return { ch, st, lv, n, F: new Int8Array(n * N), nx: [], rs: [] }; };
  // Утсыг гацаахгүйн тулд хэсэг хэсгээр бэлдэнэ
  const build = async (buf, rest) => { const d = parse(buf); for (let i = 0, t = Date.now(); i < d.n; i++) { const s = norm(d.st[i]); feat(s, d.F, i * N); d.nx[i] = s; if (rest && Date.now() - t > 12) { await rest(); t = Date.now(); } } return (db = d); };
  const load = () => dbP || (dbP = (async () => { return build(await netBuf('/ink.bin?v=2', null, 12000), () => new Promise((ok) => setTimeout(ok))); })().catch((e) => { dbP = null; throw e; }));
  const P = 8, dist = (a, b) => { let s = 0; for (let i = 0; i < P; i++) { const x = a[i][0] - b[i][0], y = a[i][1] - b[i][1]; s += Math.sqrt(x * x + y * y); } return s / P; };
  const flat = (S, j, k) => (k === 1 ? S[j] : S.slice(j, j + k).flat());
  // Загварын зурлага (ба холбосон 2–3 зурлага)-ын жигд цэгүүд: нэг л удаа бодно
  const tpl = (i) => (db.rs[i] ||= db.nx[i].map((_, j, S) => [1, 2, 3].map((k) => (j + k <= S.length ? resample(flat(S, j, k), P) : null))));
  const own = (A) => A.map((_, j) => [1, 2].map((k) => (j + k <= A.length ? resample(flat(A, j, k), P) : null)));
  // Зурлагуудыг дарааллаар нь тааруулна; нэг хөдөлгөөнөөр холбож бичсэн 2–3 зурлагыг нэгтгэж үзнэ. a = own(), b = tpl()
  const align = (a, b, skip = .45, trace) => { const n = a.length, m = b.length, w = m + 1, W = new Float64Array((n + 1) * w).fill(1e9); W[0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const q = i * w + j, v = W[q]; if (v > 1e8) continue;
      const up = (di, dj, c) => { const t = q + di * w + dj; if (v + c < W[t]) { W[t] = v + c; if (trace) trace[t] = q; } };
      if (i < n) up(1, 0, skip); if (j < m) up(0, 1, skip);
      if (i < n) for (let k = 1; k <= 3 && j + k <= m; k++) up(1, k, dist(a[i][0], b[j][k - 1]) * k + (k - 1) * .05);
      if (j < m && i + 2 <= n) up(2, 1, dist(a[i][1], b[j][0]) * 2 + .06); }
    return W[n * w + m] / Math.max(n, m); };
  // Дараалал нь өөр бичсэн байж болно: хамгийн ойр зурлагуудыг хооронд нь холбоно
  const loose = (a, b) => { const n = a.length, m = b.length; if (Math.abs(n - m) > 1) return [1e9, []]; const E = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) E.push([dist(a[i][0], b[j][0]), i, j]);
    E.sort((x, y) => x[0] - y[0]); const A = new Set(), B = new Set(), pr = []; let c = Math.abs(n - m) * .45; for (const [d, i, j] of E) if (!A.has(i) && !B.has(j)) { A.add(i); B.add(j); c += d; pr.push([a[i][0], b[j][0]]); } return [c / Math.max(n, m) + UG_INK.O, pr]; };
  const pairs = (a, b, tr) => { const w = b.length + 1, pr = []; let q = a.length * w + b.length; while (q) { const p = tr[q], di = ((q / w) | 0) - ((p / w) | 0), dj = (q % w) - (p % w), i = (p / w) | 0, j = p % w; if (di && dj) pr.push([a[i][di - 1], b[j][dj - 1]]); q = p; } return pr; };
  // Нэг хэсэг нь холдсон, жижигрэсэн бичгийг загварт нь тааруулж сунгаад дахин харьцуулна
  const fit = (pr) => { const ax = (k) => { let n = 0, x = 0, y = 0, xx = 0, xy = 0; for (const [p, q] of pr) for (let i = 0; i < P; i++) { const u = p[i][k], v = q[i][k]; n++; x += u; y += v; xx += u * u; xy += u * v; } const s = (xy - x * y / n + .02 * n) / (xx - x * x / n + .02 * n), c = Math.max(.6, Math.min(1.7, s)); return [c, (y - c * x) / n]; }; return [ax(0), ax(1)]; };
  const best = (a, b) => { const tr = {}, al = align(a, b, .45, tr), lo = loose(a, b), pr = al <= lo[0] ? pairs(a, b, tr) : lo[1]; if (!pr.length) return al;
    const [[sx, ox], [sy, oy]] = fit(pr), a2 = a.map((z) => z.map((s) => s && s.map(([x, y]) => [x * sx + ox, y * sy + oy]))); return .3 * Math.min(al, lo[0]) + .7 * Math.min(align(a2, b), loose(a2, b)[0]); };
  const clean = (ink) => norm(ink.filter((s) => s.length).map((s) => (s.length < 2 ? [s[0], [s[0][0] + 1, s[0][1] + 1]] : s)));
  // ink: [[[x,y],…],…] → [{ c, s }] ойроос нь эрэмбэлсэн
  const rank = (ink, top = 8) => { if (!db) return []; const ss = clean(ink); if (!ss.length) return [];
    const q = new Int8Array(N), a = own(ss), n = ss.length, K = UG_INK.K; feat(ss, q, 0); let sc = [];
    for (let i = 0; i < db.n; i++) { const m = db.st[i].length; if (m > n * 2.5 + 2 || m < n * .6 - 1) continue; let t = 0; for (let k = 0, p = i * N; k < N; k++) t += q[k] * db.F[p++]; sc.push([t / 16129 + UG_INK.H * (db.lv[i] ? .5 + db.lv[i] / 3 : 0), i]); }
    sc.sort((x, y) => y[0] - x[0]); sc = sc.slice(0, UG_INK.M).map(([t, i]) => [t - K * align(a, tpl(i)), t, i]).sort((x, y) => y[0] - x[0]);
    return sc.slice(0, 100).map(([, t, i]) => { const al = best(a, tpl(i)); return { c: db.ch[i], t, al, s: t - K * al }; }).sort((x, y) => y.s - x.s).slice(0, top); };
  const strokes = (c) => { const i = db ? db.ch.indexOf(c) : -1; return i < 0 ? 0 : db.st[i].length; };
  // Дутуу зурлага: холбож бичсэнийг дутуу гэж тооцохгүй, харин огт зураагүй зурлагыг олно
  const lack = (ink, c) => { const i = db ? db.ch.indexOf(c) : -1; if (i < 0) return 0; let A = own(clean(ink)); const B = tpl(i), m = B.length + 1, t0 = {}, tr = {}; if (A.length >= B.length) return 0;
    align(A, B, .3, t0); const pr = pairs(A, B, t0); if (pr.length) { const [[sx, ox], [sy, oy]] = fit(pr); A = A.map((z) => z.map((s) => s && s.map(([x, y]) => [x * sx + ox, y * sy + oy]))); }
    align(A, B, UG_INK.L, tr); let q = A.length * m + B.length, no = 0, ex = 0; while (q) { const p = tr[q], di = Math.floor(q / m) - Math.floor(p / m), dj = (q % m) - (p % m); if (!di) no++; if (!dj) ex++; q = p; } return Math.max(0, no - ex); };
  // Дутуу ханзны хариу: зөв ханз хамгийн ойр (эсвэл бараг адил ойр, зурлагын тоо нь таарсан), зурлага дутаагүй байх
  const read = (ink, want) => { const r = rank(ink, 3); if (!r.length) return ''; const k = r.findIndex((x) => x.c === want);
    if (k === 0 || (k > 0 && r[0].s - r[k].s < .04 && ink.length === strokes(want))) return lack(ink, want) ? '－' : want; return r[0].c; };
  return { lack, read, L: .18, K: 2, M: 400, O: .02, H: .05, load, build, rank, strokes, ready: () => !!db };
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
