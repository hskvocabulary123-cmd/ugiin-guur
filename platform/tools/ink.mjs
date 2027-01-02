// Гараар зурсан ханз таних өгөгдөл (public/ink.bin) үүсгэнэ: hanzi-writer-data-гийн зурлагын голын шугамыг цөөн цэг болгоно.
// node tools/ink.mjs <hanzi-writer-data хавтас> <ханзнуудын жагсаалт .txt> <vocab-N.json хавтас>
// Бүтэц: [u16 тоо] дараа нь ханз бүр [u16 код][u8 зурлага + 64 (HSK 1–6) + 128 (HSK 1–3)] зурлага бүр [u8 цэг][x y …] (0–255, y доошоо)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const [SRC, LIST, VOC] = process.argv.slice(2), OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public/ink.bin');
const thin = (p, e) => { // Douglas–Peucker
  if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; k = i; } }
  return m > e ? [...thin(p.slice(0, k + 1), e).slice(0, -1), ...thin(p.slice(k), e)] : [a, b]; };
const q = (v) => Math.max(0, Math.min(255, Math.round(v / 4)));
const han = (l) => new Set(l.flatMap((x) => fs.readFileSync(`${VOC}/vocab-${x}.json`, 'utf8').match(/[\u4e00-\u9fff]/g))), H6 = han([1, 2, 3, 4, 5, 6]), H3 = han([1, 2, 3]);
const out = []; let n = 0; const miss = [];
for (const c of [...new Set(fs.readFileSync(LIST, 'utf8').match(/[\u4e00-\u9fff]/g))].sort()) {
  const f = `${SRC}/${c}.json`; if (!fs.existsSync(f)) { miss.push(c); continue; }
  const m = JSON.parse(fs.readFileSync(f, 'utf8')).medians, k = c.charCodeAt(0);
  out.push(k & 255, k >> 8, m.length + (H6.has(c) ? 64 : 0) + (H3.has(c) ? 128 : 0)); n++;
  for (const s of m) { const t = thin(s.map(([x, y]) => [x, 900 - y]), 22); out.push(t.length); for (const [x, y] of t) out.push(q(x), q(y + 0)); }
}
fs.writeFileSync(OUT, Buffer.from([n & 255, n >> 8, ...out])); console.log(n, 'ханз', out.length, 'байт; байхгүй:', miss.join(''));
