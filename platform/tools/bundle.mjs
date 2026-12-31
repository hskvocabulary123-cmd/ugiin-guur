// Репод ил тавьж болохгүй аппын агуулгыг (шалгалтын асуулт, дуу) шифрлэж дамжуулах. Түлхүүрийг репод ХЭЗЭЭ Ч бичихгүй.
// node bundle.mjs pack <хавтас> <файл.enc>            → түлхүүрийг хэвлэнэ
// node bundle.mjs unpack <файл.enc> <хавтас> <түлхүүр>
import crypto from 'crypto'; import fs from 'fs'; import path from 'path'; import zlib from 'zlib';
const [, , cmd, a, b, k] = process.argv;
if (cmd === 'pack') {
  const files = fs.readdirSync(a).filter((f) => fs.statSync(path.join(a, f)).isFile()).sort();
  const raw = zlib.gzipSync(Buffer.from(JSON.stringify(files.map((f) => [f, fs.readFileSync(path.join(a, f)).toString('base64')]))));
  const key = crypto.randomBytes(32), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv), d = Buffer.concat([c.update(raw), c.final()]);
  fs.mkdirSync(path.dirname(b), { recursive: true }); fs.writeFileSync(b, Buffer.concat([iv, c.getAuthTag(), d])); console.log(key.toString('hex'), files.length, 'files');
} else if (cmd === 'unpack') {
  const x = fs.readFileSync(a), d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(k, 'hex'), x.subarray(0, 12)); d.setAuthTag(x.subarray(12, 28));
  const files = JSON.parse(zlib.gunzipSync(Buffer.concat([d.update(x.subarray(28)), d.final()])));
  fs.mkdirSync(b, { recursive: true });
  for (const [f, t] of files) { if (!/^[\w.-]+$/.test(f)) throw new Error('name ' + f); fs.writeFileSync(path.join(b, f), Buffer.from(t, 'base64')); console.log(f, fs.statSync(path.join(b, f)).size); }
} else { console.error('pack | unpack'); process.exit(1); }
