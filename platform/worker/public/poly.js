// Үгийн гүүр — олон дуудлагатай ганц ханз (了, 着, 长, 还 …). Утасны хоолой өгүүлбэргүй ганц ханзны
// аль дуудлагыг хэлэхийг мэдэхгүй тул пиньиньгээр нь ижил дуудлагатай, ганц л дуудлагатай ханзыг уншуулна,
// ийм ханз байхгүй үед /py/<үе><аялга>.mp3 бичлэг тоглуулна (эх, лиценз: licenses.txt).
'use strict';
const PY_POLY = new Set('与中为了会传供便倒倔假冲几分划创刨削剥劲勒占卡卷只同吐吓呀呛和咽哄哇唉圈地埋塞处奔好将尽差幢干应弹强当待得恶扇扎扫折担拧挑挣挨掺提撒教散数斗晃曲朝杆查框横正没涨漂炸片率的盛看着种称空答系累结缝背脏落蒙薄血行要角识调豁转还遛都重量钉钻铺长间闷降难露颇鲜');
const PY_HG = new Set('中为传倒冲划卡卷只吐呛圈地处好尽干当待得扇折担拧挑挨撒散数晃横涨炸率看着种空系结缝背落蒙行调转还重量长闷露'); // толинд хоёроос дээш дуудлагаар орсон
const PY_ALT = Object.fromEntries('ai1哀 ai2皑 ai4爱 bao1包 bao2雹 bei1悲 bei4备 ben4笨 bian4变 cha2茶 cha4岔 chan1搀 chang2常 chao2潮 cheng1撑 cheng2程 chong1充 chong2虫 chong4铳 chu3储 chu4触 chuan2船 chuang4怆 da2达 dai1呆 dai4带 dan1丹 dan4蛋 dang1裆 dang4荡 dao3岛 dao4到 de2德 de5的 di4弟 diao4吊 ding4定 dou1兜 dou4豆 e4饿 fen1纷 feng2逢 feng4凤 gan1肝 gan3敢 gan4赣 gong1工 hai2孩 hang2航 hao4浩 he2河 heng2衡 hua2滑 hua4话 huan2环 huang3谎 hui4汇 ji3挤 ji4计 jia3甲 jian1尖 jiang1江 jiang4酱 jiao1交 jiao3饺 jie1街 jie2杰 jin3锦 jin4进 juan1捐 juan4倦 kan1刊 kong4控 kuang4矿 la4辣 lei4泪 liang2粮 liang4辆 liu4六 lou4陋 lu4录 luo4洛 lv4律 mai2霾 mei2梅 men4焖 meng2盟 nan2男 ning2凝 pao2袍 pian4骗 piao1飘 po1坡 pu1扑 qiang1枪 qiang2墙 qiang4炝 qu3娶 sa3洒 sai1腮 san3伞 sao3嫂 shan1山 shan4善 she2蛇 shi2时 shu3鼠 shu4树 shuai4帅 tan2谈 ti2题 tiao2条 tiao3窕 tong2铜 tu3土 tu4兔 wa1挖 wei2维 wei4未 xi4细 xia4下 xian1先 xiao1消 xie3写 xing2形 ya1鸭 yan4宴 yao4药 ying4硬 yu3雨 zang1赃 zha1渣 zha2闸 zha4诈 zhan4站 zhang3掌 zhang4丈 zhe2哲 zheng4证 zhi1织 zhi3纸 zhong1钟 zhong3肿 zhong4众 zhuan4赚 zhuang4撞'.split(' ').map((s) => [s.slice(0, -1), s.slice(-1)]));
const PY_CLIP = new Set('le5 zhe5 dei3 zhao2 heng4 hong3 huo1 jue4 lei1 men1 meng1 qia3 zuan1 huang4'.split(' '));
const pyKey = (p) => { const d = (p || '').split(/[/,;，；]/)[0].trim().toLowerCase().normalize('NFD'), t = '\u0304\u0301\u030c\u0300'.split('').findIndex((m) => d.includes(m)); return d.replace(/u\u0308/g, 'v').replace(/[^a-z]/g, '') + (t < 0 ? 5 : t + 1); };
// Буцаах: { clip } | { z } | null (ердийнхөөр нь уншина)
function pyRead(h, p) {
  if (!p || !PY_POLY.has(h)) return null;
  const k = pyKey(p); return PY_CLIP.has(k) ? { clip: '/py/' + k + '.mp3' } : PY_ALT[k] ? { z: PY_ALT[k] } : null;
}
async function pySay(r, h) {
  if (r.z) return say(r.z);
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  try { player.pause(); player.src = r.clip; player.currentTime = 0; await player.play(); } catch (e) { if (!e || e.name !== 'AbortError') say(h); }
}
const sayPy = (h, p) => { const r = pyRead(h, p); return r ? pySay(r, h) : say(h); };
