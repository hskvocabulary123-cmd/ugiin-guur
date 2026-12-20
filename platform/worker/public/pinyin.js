// Үгийн гүүр — өгүүлбэрийн pinyin-ийг ханз тус бүртэй тааруулах (тоглоомын хэсэг бүрд pinyin харуулахад).
// cards.js, games.js-ээс өмнө ачаална. Node-д тест хийхэд module.exports-оор гарна.
'use strict';
const PY_SYL = new Set(('a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo '
  + 'da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa fan fang fei fen feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo '
  + 'ha hai han hang hao he hei hen heng hm hng hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo '
  + 'la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lv lve m ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu n na nai nan nang nao ne nei nen neng ng ni nian niang niao nie nin ning niu nong nou nu nuan nun nuo nv nve '
  + 'o ou pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo '
  + 'sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo '
  + 'wa wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun '
  + 'za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo').split(' '));
const PY_HAN = /[㐀-鿿〇]/;
// 'Xuéxí' → 'xuexi' (ü → v); үсэг бүр нэг тэмдэгт хэвээр үлдэнэ
const pyBase = (s) => [...s].map((c) => (/[üǖǘǚǜÜǕǗǙǛ]/.test(c) ? 'v' : c.normalize('NFD').replace(/[̀-ͯ]/g, ''))).join('').toLowerCase();

// Нэг pinyin үгийг (зай, цэг таслалгүй) үеэр хуваах: [[эхлэл, төгсгөл], ...] эсвэл null.
// Төгсгөлийн -r (儿 хувилал) өмнөх үедээ наалдана: 'yìdiǎnr' → yì|diǎnr
function pySplit(tok) {
  const b = pyBase(tok), n = b.length;
  const memo = new Map();
  const go = (i) => {
    if (i === n) return [];
    if (memo.has(i)) return memo.get(i);
    let res = null;
    for (let L = Math.min(6, n - i); L >= 1 && !res; L--) {
      const s = b.slice(i, i + L);
      if (!PY_SYL.has(s)) continue;
      // эгшгээр эхэлсэн үе дунд нь ' -гүй орохгүй (bàngōng ≠ bàng|ōng); m/n/ng ганцаараа л
      if (i > 0 && /^[aoe]/.test(s)) continue;
      if (/^(m|n|ng|hm|hng)$/.test(s) && !(i === 0 && L === n)) continue;
      // 'r' ганцаараа үлдвэл 儿 хувилал гэж өмнөх үед нь наалдуулна
      let e = i + L;
      if (b[e] === 'r' && e + 1 === n && s !== 'er') e++;
      const rest = go(e);
      if (rest) res = [[i, e], ...rest];
    }
    memo.set(i, res);
    return res;
  };
  return go(0);
}

// z = '我比哥哥矮一点儿。', zp = 'Wǒ bǐ gēge ǎi yìdiǎnr.'
// → ханз бүрийн [эхлэл, төгсгөл] байрлал zp дотор (儿 хувилалд 儿 = хоосон [e, e]); таарахгүй бол null
function pyAlign(z, zp) {
  if (!z || !zp) return null;
  const syl = [];
  const re = /[A-Za-zÀ-ɏḀ-ỿ̀-ͯ]+/g;
  let m;
  while ((m = re.exec(zp))) {
    let off = m.index;
    for (const p of m[0].split("'")) {
      const sp = pySplit(p);
      if (!sp) return null;
      for (const [a, e] of sp) syl.push({ a: off + a, e: off + e, r: /r$/i.test(pyBase(p.slice(a, e))) && pyBase(p.slice(a, e)) !== 'er' });
      off += p.length + 1;
    }
  }
  const chars = [...z];
  const out = [];
  let k = 0;
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (!PY_HAN.test(c)) { out.push(null); continue; }
    if (c === '儿' && k > 0 && syl[k - 1].r && out.length && out[out.length - 1] && out[out.length - 1].e === syl[k - 1].e && !syl[k - 1].used2) {
      syl[k - 1].used2 = true; out.push({ a: syl[k - 1].e, e: syl[k - 1].e }); continue;
    }
    if (k >= syl.length) return null;
    out.push({ a: syl[k].a, e: syl[k].e }); k++;
  }
  return k === syl.length ? out : null;
}

// Өгүүлбэрийн хэсгүүдийн pinyin: parts (z-г дарааллаар нь хуваасан) → ['wǒ', 'bǐ gēge', ...] эсвэл null
function pyParts(z, zp, parts) {
  const al = pyAlign(z, zp);
  if (!al) return null;
  const res = [];
  let i = 0;
  for (const p of parts) {
    const n = [...p].length;
    const seg = al.slice(i, i + n).filter(Boolean);
    i += n;
    res.push(seg.length ? zp.slice(seg[0].a, seg[seg.length - 1].e).replace(/[^\p{L}\p{M}' ]+/gu, ' ').replace(/\s+/g, ' ').trim() : '');
  }
  return res;
}

// Өгүүлбэрийн pinyin-д тухайн үгийн хэсгийг нуух: z дахь h-ийн эхний байрлал → zp дотор '＿＿'
function pyMask(z, zp, h) {
  const idx = z.indexOf(h);
  if (idx < 0 || !zp) return null;
  const al = pyAlign(z, zp);
  if (!al) return null;
  const ci = [...z.slice(0, idx)].length, n = [...h].length;
  const seg = al.slice(ci, ci + n).filter(Boolean);
  if (!seg.length) return null;
  const a = seg[0].a, e = seg[seg.length - 1].e;
  return { pre: zp.slice(0, a), post: zp.slice(e) };
}

// ---------- Дэлгэцэнд ----------
// Товч/хавтан доторх ханз: дээр нь жижиг pinyin
// Урт нэр томьёонд (超高性能混凝土 гэх мэт) үсгийг жижигрүүлнэ
const zLen = (h) => { const n = [...(h || '')].length; return n >= 7 ? ' l7' : n >= 5 ? ' l5' : n >= 3 ? ' l3' : ''; };
const pzH = (h, p) => `<span class="pz${zLen(h)}"><span class="py">${esc(p || '')}</span><span class="hz">${esc(h)}</span></span>`;
// Хоосон нөхөх өгүүлбэр: ханз + (үгийн хэсгийг нуусан) pinyin + монгол орчуулга
function blankHtml(w, s) {
  const m = pyMask(s.z, s.zp, w.h);
  return `<div class="fs zh">${esc(s.z).replace(esc(w.h), '<u>　？　</u>')}</div>`
    + (m ? `<div class="fsp">${esc(m.pre)}<u>＿＿</u>${esc(m.post)}</div>` : '')
    + `<div class="small">${esc(s.zm)}</div>`;
}

// Пиньинь нуух/харуулах (тоглоом, флэш картын асуултад). Хариулсны дараах тайлбарт үргэлж харагдана.
const pyOn = () => (typeof localStorage === 'undefined' || localStorage.ug_py !== '0');
const pyBtn = () => `<button type="button" class="pytog${pyOn() ? '' : ' off'}" data-pytog>${pyOn() ? '拼 Пиньинь харагдана' : '拼 Пиньинь нуусан'}</button>`;
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('nopy', !pyOn());
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-pytog]')) return;
    e.preventDefault();
    localStorage.ug_py = pyOn() ? '0' : '1';
    document.documentElement.classList.toggle('nopy', !pyOn());
    document.querySelectorAll('[data-pytog]').forEach((b) => { b.outerHTML = pyBtn(); });
  });
}

if (typeof module !== 'undefined') module.exports = { pySplit, pyAlign, pyParts, pyMask };
