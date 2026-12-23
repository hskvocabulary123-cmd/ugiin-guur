// Локал шалгалт: апп доторх «QR уншуулах». Багшийн дэлгэцийн жинхэнэ зургийг хуурамч камерт өгнө.
// Бэлтгэл нь live_e2e.mjs-тэй адил. Ажиллуулах: node platform/tests/live_scan_e2e.mjs [зургийн хавтас]
import { createRequire } from 'module';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const B = 'http://localhost:8787', OUT = process.argv[2], dir = mkdtempSync(join(tmpdir(), 'scan-'));
let ok = 0, bad = 0; const errs = [];
const check = (n, c, x = '') => { c ? ok++ : bad++; console.log(c ? 'PASS' : 'FAIL', n, c ? '' : x); };
const open = async (b, name, vp, extra = {}) => { const c = await b.newContext({ viewport: vp, deviceScaleFactor: 2, ...extra }); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); return p; };
const login = async (p, phone) => { await p.goto(B + '/#/'); await p.click('#tP'); await p.fill('#ph', phone); await p.fill('#pw', 'testpass123'); await p.click('#bA'); await p.waitForSelector('.top'); };
const shot = (p, n) => (OUT ? p.screenshot({ path: `${OUT}/${n}.png` }) : null);
const PHONE = { width: 390, height: 844 };

const b = await chromium.launch();
const h = await open(b, 'host', { width: 1366, height: 768 }); await login(h, '99000001');
await h.goto(B + '/#/live/host'); await h.click('#bH'); await h.waitForSelector('#lqr svg');
const pin = (await h.textContent('.lcode')).replace(/\D/g, ''); await shot(h, 'scan-host');
const screen = 'data:image/png;base64,' + (await h.screenshot()).toString('base64');

// Камерын зураг (1280×720, саарал, y4m): size = багшийн дэлгэц кадрын хэдэн хувийг эзлэх
const camera = async (name, src, size, turn = 0) => {
  const y = await h.evaluate(async ([src, size, turn]) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }), x = c.getContext('2d');
    x.fillStyle = '#6b6257'; x.fillRect(0, 0, 1280, 720); x.translate(640, 360); x.rotate(turn); x.filter = 'blur(0.6px)';
    const w = 1280 * size, t = w * i.height / i.width; x.drawImage(i, -w / 2, -t / 2, w, t);
    const d = x.getImageData(0, 0, 1280, 720).data; let s = ''; for (let k = 0; k < d.length; k += 4) s += String.fromCharCode(Math.round(16 + 0.859 * (0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2])));
    return btoa(s);
  }, [src, size, turn]);
  const f = join(dir, name + '.y4m'), fr = Buffer.concat([Buffer.from('FRAME\n'), Buffer.from(y, 'base64'), Buffer.alloc(1280 * 720 / 2, 128)]);
  writeFileSync(f, Buffer.concat([Buffer.from('YUV4MPEG2 W1280 H720 F10:1 Ip A1:1 C420jpeg\n'), fr, fr])); return f;
};
const withCam = (file, allow = true) => chromium.launch({ args: ['--use-fake-device-for-media-stream', ...(allow ? ['--use-fake-ui-for-media-stream'] : []), ...(file ? ['--use-file-for-fake-video-capture=' + file] : [])] });

for (const [n, size, turn] of [['near', 1, 0], ['far', 0.6, 0], ['tilted', 0.8, 0.25]]) {
  const k = await withCam(await camera(n, screen, size, turn)); const s = await open(k, n, PHONE); await login(s, '99000002');
  await s.goto(B + '/#/live'); if (n === 'near') await shot(s, 'scan-join');
  await s.click('#bQ'); const got = await s.waitForFunction(() => document.querySelector('#lpin').value.length === 6, null, { timeout: 10000 }).then(() => s.inputValue('#lpin'), () => '');
  check(`${n}: code read from the teacher screen`, got === pin, got);
  check(`${n}: camera view closed`, (await s.locator('.lscan').count()) === 0);
  if (n === 'near') { await s.fill('#lnm', 'Болд'); await s.click('#bJ'); await s.waitForSelector('.lbig'); check('student is in the room', (await h.waitForFunction(() => document.querySelector('#lcnt').textContent === '1')) && true); }
  await k.close();
}
{ // тэмцээнийх биш QR, хаах, буцах
  const other = await h.evaluate(() => { const q = qrcode(0, 'M'); q.addData('https://example.com/123456'); q.make(); return q.createDataURL(12, 40); });
  const k = await withCam(await camera('other', other, 0.5)); const s = await open(k, 'other', PHONE); await login(s, '99000002'); await s.goto(B + '/#/live');
  await s.evaluate(() => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => (window.cam = await g(c)); });
  await s.click('#bQ'); await s.waitForFunction(() => document.querySelector('.lscan p').textContent.includes('биш'), null, { timeout: 10000 }); check('other QR is refused', (await s.inputValue('#lpin')) === '');
  await shot(s, 'scan-camera');
  const off = () => s.evaluate(() => window.cam.getTracks().every((t) => t.readyState === 'ended'));
  await s.click('.lscan .btn'); check('cancel turns the camera off', (await off()) && (await s.locator('.lscan').count()) === 0);
  await s.click('#bQ'); await s.waitForFunction(() => document.querySelector('.lscan p').textContent.includes('биш')); await s.evaluate(() => { location.hash = '#/games'; });
  await s.waitForSelector('.lcta'); check('leaving the page turns the camera off', (await off()) && (await s.locator('.lscan').count()) === 0);
  await k.close();
}
{ // зөвшөөрөл өгөөгүй
  const s = await open(b, 'denied', PHONE); await login(s, '99000002'); await s.goto(B + '/#/live');
  await s.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('x', 'NotAllowedError'); }; });
  await s.click('#bQ'); await s.waitForFunction(() => document.querySelector('.lscan p').textContent.includes('зөвшөөрөл')); await s.click('.lscan .btn'); check('camera refused: can still type the code', await s.locator('#lpin').isEditable());
}
{ // утасны камераар Safari-д нээсэн, нэвтрээгүй сурагч
  const s = await open(b, 'signedout', PHONE); await s.goto(B + '/#/live/' + pin); await s.waitForSelector('.lhint'); check('signed out: told to open the app, with the code', (await s.textContent('.lhint')).includes(pin)); await shot(s, 'scan-signedout');
}
await b.close();
console.log(errs.length ? 'PAGE ERRORS: ' + errs.join(' | ') : 'no page errors'); console.log(`${ok} PASS, ${bad} FAIL`);
process.exit(bad || errs.length ? 1 : 0);
