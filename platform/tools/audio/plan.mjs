// Аудио үүсгэх төлөвлөгөө: node plan.mjs <ugiin-guur-data.json.gz> <загварын хавтас> <гаралтын хавтас> [melo|kokoro]
// Гаралт: plan.json (үг бүрийн текст, жишээ өгүүлбэрүүд), lexicon-w0.txt / lexicon-w1.txt (үгийн дуудлагад:
// манай баталгаажсан pinyin-аар засварласан), lexicon-s.txt (өгүүлбэрт: шинэ олон үетэй үгс нэмсэн), dict/ (jieba + шинэ үгс), report.json
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [bundleP, modelDir, outDir, ENGINE = 'melo'] = process.argv.slice(2);
if (!outDir) { console.error('usage: node plan.mjs <bundle.json.gz> <modelDir> <outDir> [melo|kokoro]'); process.exit(1); }
const KOKORO = ENGINE === 'kokoro';
fs.mkdirSync(outDir, { recursive: true });
const B = JSON.parse(zlib.gunzipSync(fs.readFileSync(bundleP)).toString('utf8'));
const T = B.tables;

// ---- lexicon уншина ----
// Дотоод хэлбэр: {sy: [{tk: [токенууд], t: ая}]} — үе бүрээр.
//  melo:   «行 x ing 2 2» (фонемууд, дараа нь фонем бүрийн ая)
//  kokoro: «银行 阴 2 ㄏ ㄤ 2» (үе бүрийн токенууд + ая), эр-хуа нь үеийн төгсгөлд R
const LEXFILE = KOKORO ? 'lexicon-zh.txt' : 'lexicon.txt';
const lexLines = fs.readFileSync(path.join(modelDir, LEXFILE), 'utf8').split('\n').filter(Boolean);
function parseLex(rest) {
  if (KOKORO) {
    const sy = []; let cur = [];
    for (const x of rest) { if (/^[1-5]$/.test(x)) { sy.push({ tk: cur, t: +x }); cur = []; } else cur.push(x); }
    return cur.length ? null : { sy };
  }
  const n = rest.length / 2, ph = rest.slice(0, n), tn = rest.slice(n).map(Number);
  if (n % 2) return null;
  const sy = []; for (let i = 0; i < n; i += 2) sy.push({ tk: [ph[i], ph[i + 1]], t: tn[i] });
  return { sy };
}
const LEX = new Map();
for (const ln of lexLines) { const p = ln.split(' '); const e = parseLex(p.slice(1)); if (e) LEX.set(p[0], e); }
const tokens = new Set(fs.readFileSync(path.join(modelDir, 'tokens.txt'), 'utf8').split('\n').map((l) => l.split(' ')[0]));

// ---- pinyin задлах ----
const TONE = { ā: ['a', 1], á: ['a', 2], ǎ: ['a', 3], à: ['a', 4], ē: ['e', 1], é: ['e', 2], ě: ['e', 3], è: ['e', 4], ī: ['i', 1], í: ['i', 2], ǐ: ['i', 3], ì: ['i', 4],
  ō: ['o', 1], ó: ['o', 2], ǒ: ['o', 3], ò: ['o', 4], ū: ['u', 1], ú: ['u', 2], ǔ: ['u', 3], ù: ['u', 4], ǖ: ['v', 1], ǘ: ['v', 2], ǚ: ['v', 3], ǜ: ['v', 4], ü: ['v', 0] };
function letters(p) { // [{c, t}] — t: тэмдэгтэй эгшгийн ая
  const out = [];
  for (const ch of p.normalize('NFC').toLowerCase()) {
    if (TONE[ch]) out.push({ c: TONE[ch][0], t: TONE[ch][1] });
    else if (/[a-z]/.test(ch)) out.push({ c: ch, t: 0 });
    else out.push({ c: ' ', t: 0 }); // зай, апостроф, зураас — хуваах цэг
  }
  return out;
}

// toneless syllable → [initial, final]: lexicon ба манай нэг ханзтай үгсээс сурна
const SYL = new Map(); // syl -> Map(phonesKey -> count)
const addSyl = (s, ph) => { if (!SYL.has(s)) SYL.set(s, new Map()); const m = SYL.get(s); m.set(ph, (m.get(ph) || 0) + 1); };
// Melo-гийн дүрмийг давтахгүйн тулд жишээнээс суралцана: үгийн үе бүр lexicon-ий 2 фонемтой тохирно
function sylsOf(p) {
  const L = letters(p); const chunks = []; let cur = [];
  for (const x of L) { if (x.c === ' ') { if (cur.length) chunks.push(cur); cur = []; } else cur.push(x); }
  if (cur.length) chunks.push(cur);
  return chunks;
}
const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
const FINALS = new Set(['a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'ong', 'er', 'i', 'ia', 'ie', 'iao', 'iu', 'ian', 'in', 'iang', 'ing', 'iong', 'u', 'ua', 'uo', 'uai', 'ui', 'uan', 'un', 'uang', 'ueng', 'v', 've', 'van', 'vn', 'ue', 'uan', 'r', 'n', 'ng', 'm', 'ê']);
function validSyl(s, atStart) {
  if (s === 'r') return !atStart; // эр-хуа
  // гийгүүлэгчгүй үе (a, o, e, er, ang…) зөвхөн хэсгийн эхэнд (бусад үед апостроф заавал)
  if (/^[aoeê]/.test(s) || /^(m|n|ng)$/.test(s)) return atStart && FINALS.has(s);
  for (const ini of INITIALS) if (s.startsWith(ini) && FINALS.has(s.slice(ini.length))) return true;
  return false;
}
// хэсгийг (chunk) n үе болгон хуваана (DP)
function split(chunk, n) {
  const s = chunk.map((x) => x.c).join('');
  const memo = new Map();
  function go(i, k) {
    const key = i + ',' + k; if (memo.has(key)) return memo.get(key);
    let res = null;
    if (i === s.length) res = k === 0 ? [] : null;
    else if (k > 0) for (let j = Math.min(s.length, i + 6); j > i && !res; j--) {
      const sub = s.slice(i, j);
      if (validSyl(sub, i === 0)) { const r = go(j, k - 1); if (r) res = [[i, j], ...r]; }
    }
    memo.set(key, res); return res;
  }
  // эхлээд урт үеийг илүүд үзнэ (xian vs xi'an-г апостроф шийднэ)
  const r = go(0, n);
  return r && r.map(([a, b]) => ({ s: s.slice(a, b), t: chunk.slice(a, b).reduce((t, x) => t || x.t, 0) || 5 }));
}
// бүх үгийн pinyin → үеүүд (ханзын тоотой тэнцүү)
function wordSyls(h, p) {
  const chars = [...h];
  if (chars.some((c) => !/[㐀-鿿]/.test(c))) return null;
  const chunks = sylsOf(p);
  const total = chars.length;
  // хэсэг бүрийн үеийн тоог тааруулна: хамгийн бага үеэр хуваах боломжтой хувилбар
  const res = [];
  let need = total;
  for (let ci = 0; ci < chunks.length; ci++) {
    const restChunks = chunks.length - ci - 1;
    let got = null;
    for (let n = 1; n <= need - restChunks && !got; n++) {
      const r = split(chunks[ci], n);
      if (r) { // үлдсэн хэсгүүд хуваагдах эсэхийг шалгахгүй — ихэнх нь зөв
        if (ci === chunks.length - 1 && n !== need) continue;
        got = r;
      }
    }
    if (!got) return null;
    res.push(...got); need -= got.length;
  }
  if (need !== 0) return null;
  // эр-хуа: ...r + 儿
  return res.map((x) => (x.s === 'r' ? { s: 'er', t: 5, erh: true } : x));
}
// Хөдөлгүүрийн үе: kokoro-д эр-хуаг өмнөх үетэй нийлүүлнэ (那儿 = nar, нэг үе)
function engSyls(syl) {
  if (!KOKORO) return syl.map((x) => (x.erh ? { s: 'er', t: 5 } : x));
  const out = [];
  for (const x of syl) { if (x.erh && out.length) out[out.length - 1] = { ...out[out.length - 1], erh: true }; else out.push({ ...x }); }
  return out;
}
const vocab = T.vocabulary;
const sylsCache = new Map();
for (const v of vocab) {
  let h = v.hanzi, p = v.pinyin.split('/')[0].replace(/[’']/g, ' ');
  let syl = wordSyls(h, p);
  if (!syl && h.endsWith('儿') && /r$/.test(p.trim())) { syl = wordSyls(h.slice(0, -1), p.trim().slice(0, -1)); if (syl) syl = [...syl, { s: 'er', t: 5, erh: true }]; }
  sylsCache.set(v.id, syl);
  const lx = LEX.get(h);
  const ks = syl && engSyls(syl);
  if (ks && lx && lx.sy.length === ks.length) ks.forEach((x, i) => {
    let tk = lx.sy[i].tk;
    if (x.erh) { if (tk[tk.length - 1] !== 'R') return; tk = tk.slice(0, -1); }
    addSyl(x.s, tk.join(' '));
  });
}
const SMAP = new Map([...SYL].map(([s, m]) => [s, [...m].sort((a, b) => b[1] - a[1])[0][0].split(' ')]));
// kokoro: гийгүүлэгч/эгшгийн токеныг сурсан үеүүдээс салгаж авна (сураагүй үеийг нөхөхөд)
const INI = new Map(), FIN = new Map();
for (const [sy, tk] of SMAP) {
  const ini = INITIALS.find((x) => sy.startsWith(x) && x !== 'y' && x !== 'w');
  if (!ini || tk.length < 2) continue;
  if (!INI.has(ini)) INI.set(ini, tk[0]);
  const fin = ('jqx'.includes(ini) && sy.slice(ini.length).startsWith('u') ? 'v' + sy.slice(ini.length + 1) : sy.slice(ini.length));
  if (!FIN.has(fin) && ini !== 'zh' && ini !== 'ch' && ini !== 'sh' && ini !== 'r' && ini !== 'z' && ini !== 'c' && ini !== 's') FIN.set(fin, tk.slice(1));
}
// сураагүй үеийг lexicon-ий бусад нэг ханзаас нөхөх боломжгүй тул тайланд гаргана

// сураагүй үеийг дүрмээр: гийгүүлэгч + эгшиг; гийгүүлэгчгүй бол AA/EE/OO + эгшиг
function ruleSyl(sy) {
  if (KOKORO) {
    const ini = INITIALS.find((x) => sy.startsWith(x) && x !== 'y' && x !== 'w');
    if (!ini) return null;
    let fin = sy.slice(ini.length); if ('jqx'.includes(ini) && fin.startsWith('u')) fin = 'v' + fin.slice(1);
    return INI.has(ini) && FIN.has(fin) ? [INI.get(ini), ...FIN.get(fin)] : null;
  }
  let ini = INITIALS.find((x) => sy.startsWith(x) && x !== 'y' && x !== 'w') || '';
  let fin = sy.slice(ini.length);
  if (!ini) { const z = { a: 'AA', e: 'EE', o: 'OO' }[sy[0]]; return z && tokens.has(fin) ? [z, fin] : null; }
  if ('jqx'.includes(ini) && fin.startsWith('u')) fin = 'v' + fin.slice(1);
  return tokens.has(ini) && tokens.has(fin) ? [ini, fin] : null;
}
function sandhi(chars, syl) {
  const t = syl.map((x) => x.t);
  for (let i = 0; i < t.length - 1; i++) {
    if (chars[i] === '一' && t[i] === 1) t[i] = t[i + 1] === 4 || t[i + 1] === 5 ? 2 : 4;
    else if (chars[i] === '不' && t[i] === 4 && t[i + 1] === 4) t[i] = 2;
  }
  for (let i = t.length - 2; i >= 0; i--) if (t[i] === 3 && t[i + 1] === 3) t[i] = 2;
  return t;
}
function toLex(h, syl) {
  const chars = [...h];
  const t = sandhi(chars, syl);
  const sy0 = syl.map((x, i) => ({ ...x, t: x.erh && KOKORO ? x.t : t[i] }));
  const es = engSyls(sy0);
  const sy = [];
  for (const x of es) {
    const m = SMAP.get(x.s) || ruleSyl(x.s);
    if (!m || !m.every((y) => tokens.has(y))) return null;
    sy.push({ tk: x.erh && KOKORO ? [...m, 'R'] : m, t: x.t });
  }
  return { sy };
}
const key = (e) => e.sy.map((x) => x.tk.join(' ') + x.t).join('|');

// ---- үг бүрийн дуудлага ----
const rep = { words: vocab.length, lex_same: 0, lex_override: 0, lex_new: 0, lex_kept_unparsed: 0, unparsed: [], no_lex_unparsed: [] };
const overrides = [new Map(), new Map()]; // хувилбар 0, 1 (ижил ханзтай омографууд)
const sentAdd = new Map(); // өгүүлбэрт: олон ханзтай шинэ/засварласан үгс
const byH = new Map();
for (const v of vocab) { if (!byH.has(v.hanzi)) byH.set(v.hanzi, []); byH.get(v.hanzi).push(v.id); }
const plan = [];
const senses = new Map(); for (const s of T.vocab_senses) { if (!senses.has(s.vocab_id)) senses.set(s.vocab_id, []); senses.get(s.vocab_id).push(s); }
const exBySense = new Map(); for (const e of T.example_sentences) exBySense.set(e.sense_id, e);
for (const v of vocab) {
  const g = Math.min(1, byH.get(v.hanzi).indexOf(v.id));
  const syl = sylsCache.get(v.id);
  const lx = LEX.get(v.hanzi);
  let lexv = 0;
  if (!syl) {
    if (lx) rep.lex_kept_unparsed++; else rep.no_lex_unparsed.push(v.hanzi + ' ' + v.pinyin);
    rep.unparsed.push(v.id);
  } else {
    const mine = toLex(v.hanzi, syl);
    if (!mine) { rep.unparsed.push(v.id); }
    else if (lx && key(lx) === key(mine)) rep.lex_same++;
    else {
      // lexicon-д байгаа ч зөвхөн ая нь саармаг/ялгаатай бол: үеийн бүтэц ижил, ая л өөр бол манай pinyin-г баримтална
      lx ? rep.lex_override++ : rep.lex_new++;
      overrides[g].set(v.hanzi, mine); lexv = g;
      if ([...v.hanzi].length > 1 && byH.get(v.hanzi).length === 1) sentAdd.set(v.hanzi, mine);
    }
  }
  const ss = (senses.get(v.id) || []).sort((a, b) => a.ord - b.ord);
  plan.push({ id: v.id, lv: v.level, h: v.hanzi, p: v.pinyin, lex: lexv, ex: ss.map((s) => ({ o: s.ord, e: exBySense.get(s.id) })).filter((x) => x.e && x.e.zh).map((x) => ({ o: x.o, z: x.e.zh })) });
}
const line = (w, e) => KOKORO
  ? `${w} ${e.sy.map((x) => x.tk.join(' ') + ' ' + x.t).join(' ')}`
  : `${w} ${e.sy.map((x) => x.tk.join(' ')).join(' ')} ${e.sy.map((x) => x.tk.map(() => x.t).join(' ')).join(' ')}`;
const base = lexLines.filter((l) => true);
for (const g of [0, 1]) {
  const o = overrides[g];
  const out = base.filter((l) => !o.has(l.split(' ')[0])).concat([...o].map(([w, e]) => line(w, e)));
  fs.writeFileSync(path.join(outDir, `lexicon-w${g}.txt`), out.join('\n') + '\n');
}
fs.writeFileSync(path.join(outDir, 'lexicon-s.txt'), base.filter((l) => !sentAdd.has(l.split(' ')[0])).concat([...sentAdd].map(([w, e]) => line(w, e))).join('\n') + '\n');
// jieba толь: шинэ үгсийг хэрэглэгчийн тольд нэмнэ
const dictOut = path.join(outDir, 'dict');
fs.cpSync(path.join(modelDir, 'dict'), dictOut, { recursive: true });
const ud = path.join(dictOut, 'user.dict.utf8');
const newWords = vocab.map((v) => v.hanzi).filter((h) => [...h].length > 1 && /^[㐀-鿿]+$/.test(h));
fs.appendFileSync(ud, (fs.readFileSync(ud, 'utf8').endsWith('\n') ? '' : '\n') + [...new Set(newWords)].join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'plan.json'), JSON.stringify(plan));
rep.unparsed_count = rep.unparsed.length; rep.unparsed = rep.unparsed.slice(0, 50);
rep.sentences = plan.reduce((a, x) => a + x.ex.length, 0);
rep.syllables_learned = SMAP.size;
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(rep, null, 1));
console.log(JSON.stringify({ ...rep, no_lex_unparsed: rep.no_lex_unparsed.slice(0, 20) }, null, 1));
