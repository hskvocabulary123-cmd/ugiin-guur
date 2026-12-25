// Хятад дуудлагын аудио үүсгэх (Kokoro v1.1-zh эсвэл MeloTTS, sherpa-onnx, бүрэн офлайн, үнэгүй).
//   npm i sherpa-onnx-node @breezystack/lamejs
//   node gen.mjs <planDir> <modelDir> <outDir> [shard=0] [shards=1] [limit]
// Үг бүрд нэг файл: <outDir>/<id>.bin = [u16 n][(u16 ord, u32 урт) × n][MP3 × n]; ord 0 = үг өөрөө,
// бусад нь утгын (sense) дугаар — тухайн утгын жишээ өгүүлбэр.
// Дээж: SAMPLE_IDS=1,7,46 node gen.mjs ... → <outDir>/samples/<id>-<ord>.mp3 Байгаа файлыг алгасна (дахин эхлүүлж болно).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Mp3Encoder } from '@breezystack/lamejs';
const require = createRequire(import.meta.url);
const sherpa = require('sherpa-onnx-node');

const [planDir, modelDir, outDir, shardS = '0', shardsS = '1', limitS] = process.argv.slice(2);
if (!outDir) { console.error('usage: node gen.mjs <planDir> <modelDir> <outDir> [shard] [shards] [limit]'); process.exit(1); }
const shard = +shardS, shards = +shardsS, limit = limitS ? +limitS : Infinity;
fs.mkdirSync(outDir, { recursive: true });
const plan = JSON.parse(fs.readFileSync(path.join(planDir, 'plan.json'), 'utf8'));
const OUT_RATE = 22050, KBPS = 40;
const WORD_SPEED = 0.85;

// Kokoro (voices.bin байвал) эсвэл MeloTTS. Kokoro-гийн хоолой: env VOICE_SID (3 = zf_001, 4 = zf_002, 58 = zm_009)
const KOKORO = fs.existsSync(path.join(modelDir, 'voices.bin'));
const SID = KOKORO ? +(process.env.VOICE_SID || 3) : 0;
function makeTts(lexicon, fsts) {
  if (KOKORO) return new sherpa.OfflineTts({
    model: {
      kokoro: { model: path.join(modelDir, 'model.onnx'), voices: path.join(modelDir, 'voices.bin'), tokens: path.join(modelDir, 'tokens.txt'),
        lexicon: [path.join(modelDir, 'lexicon-us-en.txt'), lexicon].join(','), dictDir: path.join(planDir, 'dict') },
      numThreads: +(process.env.THREADS || 2), provider: 'cpu', debug: false,
    },
    maxNumSentences: 1,
    ruleFsts: fsts ? ['date-zh.fst', 'phone-zh.fst', 'number-zh.fst'].map((f) => path.join(modelDir, f)).filter((f) => fs.existsSync(f)).join(',') : '',
  });
  return new sherpa.OfflineTts({
    model: {
      vits: { model: path.join(modelDir, 'model.onnx'), tokens: path.join(modelDir, 'tokens.txt'), lexicon, dictDir: path.join(planDir, 'dict') },
      numThreads: 2, provider: 'cpu', debug: false,
    },
    maxNumSentences: 1,
    ruleFsts: fsts ? ['date.fst', 'phone.fst', 'new_heteronym.fst'].map((f) => path.join(modelDir, f)).filter((f) => fs.existsSync(f)).join(',') : '',
  });
}
const T = {};
const tts = (k) => (T[k] ||= k === 's' ? makeTts(path.join(planDir, 'lexicon-s.txt'), true) : makeTts(path.join(planDir, `lexicon-w${k}.txt`), false));

// чимээгүйг тайрах (80 мс зай үлдээнэ), 22.05 кГц болгох, MP3
function toMp3(samples, rate) {
  let a = 0, b = samples.length - 1;
  const th = 0.005;
  while (a < b && Math.abs(samples[a]) < th) a++;
  while (b > a && Math.abs(samples[b]) < th) b--;
  const pad = Math.round(rate * 0.12);
  a = Math.max(0, a - pad); b = Math.min(samples.length - 1, b + pad);
  const s = samples.slice(a, b + 1);
  // дууны түвшинг жигдлэх (оргил 0.9)
  let peak = 0; for (let i = 0; i < s.length; i++) peak = Math.max(peak, Math.abs(s[i]));
  if (peak > 0.001) { const g = Math.min(8, 0.9 / peak); for (let i = 0; i < s.length; i++) s[i] *= g; }
  const f = Math.max(1, Math.round(rate / OUT_RATE));
  const n = Math.floor(s.length / f);
  const pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0; for (let j = 0; j < f; j++) v += s[i * f + j];
    v /= f;
    // зөөлөн эхлэл/төгсгөл (5 мс)
    const fade = Math.round((rate / f) * 0.005);
    if (i < fade) v *= i / fade; else if (n - i < fade) v *= (n - i) / fade;
    pcm[i] = Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
  }
  const enc = new Mp3Encoder(1, Math.round(rate / f), KBPS);
  const parts = [];
  for (let i = 0; i < pcm.length; i += 1152) { const buf = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (buf.length) parts.push(Buffer.from(buf)); }
  const end = enc.flush(); if (end.length) parts.push(Buffer.from(end));
  return Buffer.concat(parts);
}
function speak(k, text, speed) {
  const r = tts(k).generate({ text, sid: SID, speed });
  return toMp3(r.samples, r.sampleRate);
}
function pack(clips) { // clips: [{o, mp3}]
  const head = Buffer.alloc(2 + 6 * clips.length);
  head.writeUInt16LE(clips.length, 0);
  clips.forEach((c, i) => { head.writeUInt16LE(c.o, 2 + 6 * i); head.writeUInt32LE(c.mp3.length, 4 + 6 * i); });
  return Buffer.concat([head, ...clips.map((c) => c.mp3)]);
}
// Нэг ханзтай үг хэт богино гарахаас сэргийлж цэг нэмж, удаан уншуулна
const wordText = (h) => h;
const wordSpeed = (h) => (KOKORO ? ([...h].length === 1 ? 0.8 : 0.9) : WORD_SPEED);
const clipsOf = (w) => [{ o: 0, mp3: speak(String(w.lex || 0), wordText(w.h), wordSpeed(w.h)) }, ...w.ex.map((e) => ({ o: e.o, mp3: speak('s', e.z, KOKORO ? 0.9 : 0.95) }))];

if (process.env.SAMPLE_IDS) {
  const ids = new Set(process.env.SAMPLE_IDS.split(',').map(Number));
  const sd = path.join(outDir, 'samples'); fs.mkdirSync(sd, { recursive: true });
  for (const w of plan.filter((x) => ids.has(x.id))) for (const c of clipsOf(w)) fs.writeFileSync(path.join(sd, `${w.id}-${w.h}-${c.o}.mp3`), c.mp3);
  console.log('дээж:', sd); process.exit(0);
}

const mine = plan.filter((x, i) => i % shards === shard);
let done = 0, skipped = 0, bytes = 0;
const t0 = Date.now();
for (const w of mine) {
  if (done >= limit) break;
  const f = path.join(outDir, `${w.id}.bin`);
  if (fs.existsSync(f)) { skipped++; continue; }
  const buf = pack(clipsOf(w));
  fs.writeFileSync(f + '.tmp', buf); fs.renameSync(f + '.tmp', f);
  done++; bytes += buf.length;
  if (done % 100 === 0) {
    const sec = (Date.now() - t0) / 1000, left = mine.length - skipped - done;
    console.log(`[${shard}/${shards}] ${done} үг · ${(bytes / 1e6).toFixed(1)} MB · ${(sec / done).toFixed(2)} с/үг · үлдсэн ~${Math.round((left * sec) / done / 60)} мин`);
  }
}
console.log(`[${shard}/${shards}] ДУУСЛАА: шинээр ${done}, өмнө нь байсан ${skipped}, ${(bytes / 1e6).toFixed(1)} MB, ${Math.round((Date.now() - t0) / 1000)} с`);
