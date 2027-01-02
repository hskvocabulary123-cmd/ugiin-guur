// Аппын дүрс үүсгэгч: бичвэр дэх emoji → Phosphor (MIT) дүрс. Үр дүн: worker/public/icons.js
//   npm pack @phosphor-icons/core && tar xzf phosphor-icons-core-*.tgz && node platform/tools/icons.mjs package/assets
// Шинэ emoji хэрэглэвэл доорх жагсаалтад мөр нэмээд дахин ажиллуулна. Загвар: d=duotone, f=fill, b=bold, r=regular.
// Өнгө (tone): g ногоон, o улбар шар, y шар, r улаан, b цэнхэр, p ягаан, m саарал, '' = бичвэрийн өнгө.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const SRC = process.argv[2], OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../worker/public/icons.js');
const MAP = `
🏠 house d g|📖 book-open d g|🎯 target d o|📚 books d b|🙂 user-circle d g
🔊 speaker-high d g|♥ heart f r|♡ heart r m|❤ heart f r|🃏 cards d b|🎮 game-controller d p|✍ pencil-line d o|🎧 headphones d p|📈 chart-line-up d g
🔥 fire d o|🏆 trophy d y|🏅 medal d y|⭐ star f y|☆ star r m|🌟 star-four f y|💯 seal-check d g|🎉 confetti d p|👑 crown d y|💎 sketch-logo d b|🧠 brain d p|🎓 graduation-cap d b|🌋 mountains d o
📅 calendar-dots d b|📝 exam d g|🔍 magnifying-glass d b|🎤 microphone d r|🎲 shuffle b g|🆕 sparkle d b|🔁 arrows-clockwise b b|✅ check-circle d g|🧩 puzzle-piece d p|🧱 stack d o|✏ pencil-simple d b|🖌 paint-brush d p|⏱ timer d r
✓ check b -|✔ check b -|✕ x b -|✖ x b -|✘ x b -|➕ plus b -|▶ play f -|⏸ pause f -|⏹ stop f -|↺ arrow-counter-clockwise b -|↩ arrow-u-up-left b -|⇄ arrows-left-right b -|↔ arrows-left-right b -|👀 eye d -|✎ pencil-simple b -
🔒 lock-key d m|🔐 lock-key d r|🔓 lock-key-open d g|🔑 key d y|⚙ gear-six d -|ℹ info d b|📱 device-mobile d b|🤖 robot d p|🔗 link b -|📷 camera d -|📸 camera d b|🛒 shopping-cart d -|🕘 clock-counter-clockwise b -|📗 book d g|📐 ruler d m|🗑 trash d r
⛏ shovel d -|🏗 crane-tower d -|💼 briefcase d -|😕 smiley-sad d -|🤔 smiley-meh d -|😀 smiley d -
☂ umbrella d b|🐱 cat d o|🍎 orange d r|📞 phone d g|👕 t-shirt d b|🥟 bowl-steam d o|💻 laptop d b|☃ snowflake d b|✈ airplane-tilt d b|🚌 bus d o|🎂 cake d p|⚽ soccer-ball d g|🐶 dog d o|🧋 pint-glass d o|🛫 airplane-takeoff d b|🌸 flower d p
🍜 bowl-steam d o|🚲 bicycle d g|🌂 umbrella-simple d p|🗺 map-trifold d g|🐼 paw-print d g|☕ coffee d o|⛰ mountains d g|💡 lightbulb d y|🎒 suitcase-rolling d o|🌳 tree d g|🚕 taxi d y|🏃 person-simple-run d o|🥣 cooking-pot d o|🎻 music-notes d p|🧺 basket d o|🍞 bread d o|🐦 bird d b|📦 package d o
🎭 mask-happy d p|🌻 plant d g|⌚ watch d b|🌉 bridge d b|🍵 tea-bag d g|📮 envelope d r|🎨 palette d p|🚉 train-simple d b|🪞 user-focus d b|🧵 needle d p|🌊 waves d b|🌾 grains d y
📊 chart-bar d -|👥 users d b|👤 user d m|🎟 ticket d -|🚫 prohibit b r|💾 floppy-disk d -|📋 clipboard-text d -`;
const ST = { d: 'duotone', f: 'fill', b: 'bold', r: 'regular' }, S = {}, M = {};
for (const e of MAP.trim().split(/[|\n]/)) {
  const [emo, name, st, tone] = e.trim().split(' '), key = name + '-' + st;
  S[key] ||= fs.readFileSync(`${SRC}/${ST[st]}/${name}${st === 'r' ? '' : '-' + ST[st]}.svg`, 'utf8').replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '').replace(/\/>/g, '/>');
  M[emo] = [key, tone === '-' ? '' : tone];
}
// Медаль: тууз + дугаартай дугуй (өөрсдийн зураг)
const medal = (c, d, n) => `<path d="M72 20h46l20 62-34 20zM184 20h-46l-20 62 34 20z" fill="#e5484d"/><path d="M118 20h20l-10 32z" fill="#b5363b"/><circle cx="128" cy="160" r="76" fill="${d}"/><circle cx="128" cy="160" r="60" fill="${c}"/><text x="128" y="193" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="92" fill="#fff">${n}</text>`;
[['🥇', '#f5b821', '#d99512', 1], ['🥈', '#a9b6bf', '#85939d', 2], ['🥉', '#d08c57', '#a9683a', 3]].forEach(([e, c, d, n]) => { S['medal' + n] = medal(c, d, n); M[e] = ['medal' + n, '']; });
fs.writeFileSync(OUT, `// Үгийн гүүр: emoji-г нэг загварын дүрсээр харуулна. tools/icons.mjs үүсгэдэг, гараар бүү зас.
// Дүрс: Phosphor Icons (MIT, licenses.txt). Код дотор emoji хэвээр бичнэ, дэлгэцэнд гарахаас өмнө дүрс болно.
(() => {
  const S = ${JSON.stringify(S)};
  const M = ${JSON.stringify(M)};
  const RE = new RegExp('(' + Object.keys(M).join('|') + ')\\\\ufe0f?', 'gu');
  // Шалгалтын зураг (асуултын агуулга), амьтны аватар, бичих талбар хэвээр үлдэнэ
  const SKIP = '.exe,.av-emo,svg,script,style,textarea,option,title';
  const svg = (e) => { const [k, t] = M[e]; return \`<svg class="ic\${t ? ' t-' + t : ''}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">\${S[k]}</svg>\`; };
  const text = (n) => {
    if (!n.parentElement || n.data.search(RE) < 0 || n.parentElement.closest(SKIP)) return;
    const box = document.createElement('template');
    box.innerHTML = n.data.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(RE, (_, e) => svg(e));
    n.replaceWith(box.content);
  };
  const walk = (n) => {
    if (n.nodeType === 3) return text(n);
    if (n.nodeType !== 1 || n.matches('svg,script,style')) return;
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), all = []; while (w.nextNode()) all.push(w.currentNode);
    all.forEach(text);
  };
  walk(document.body);
  // Хөтөч дэлгэцээ зурахаас өмнө ажилладаг тул emoji анивчиж харагдахгүй
  new MutationObserver((ms) => ms.forEach((m) => (m.type === 'characterData' ? text(m.target) : m.addedNodes.forEach(walk)))).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
`);
console.log(Object.keys(M).length, 'emoji,', Object.keys(S).length, 'дүрс,', fs.statSync(OUT).size, 'байт');
