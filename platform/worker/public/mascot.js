// Үгийн гүүр — хөдөлгөөнт аватар (өөрсдийн зурсан SVG, ногоон дээлтэй амьтад). app.js-ээс өмнө ачаална.
// Санд хуучин шигээ нэг emoji хадгална (learners.avatar), дэлгэцэнд зургаар нь харуулна.
'use strict';
(function () {
  const INK = '#2b2320';
  const el = (cx, cy, rx, ry, f, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${x}/>`;
  const p = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
  const line = (d, c = INK, w = 2.2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const two = (f) => f(1) + `<g transform="translate(120 0) scale(-1 1)">${f(2)}</g>`; // баруун талыг толин тусгалаар
  const ear = (body, o) => two((k) => `<g class="mc-ear e${k}" style="transform-origin:${o}">${body}</g>`);
  // Нүд: ердийн (анивчина), баярласан ^ ^
  const eyes = (x = 47, y = 51, r = 4.8, o = {}) => two(() => `${o.patch || ''}<g class="mc-n"><g class="mc-blink" style="transform-origin:${x}px ${y}px">${o.white ? el(x, y, r + 3, r + 3, '#fff') : ''}${el(x, y, r, r * 1.12, INK)}</g></g><g class="mc-h">${line(`M${x - 5} ${y + 2}q5 -7 10 0`, o.hc || INK, 2.8)}</g>`)
    + `<g class="mc-n">${el(x + 1.6, y - 1.8, 1.6, 1.7, '#fff')}${el(120 - x + 1.6, y - 1.8, 1.6, 1.7, '#fff')}</g>`;
  const cheeks = (x = 38, y = 61, c = '#ff9d94') => two(() => el(x, y, 5, 3.4, c, 'opacity=".7"'));
  const mouth = (y = 63, c = INK) => `<g class="mc-m1">${line(`M54 ${y}q3 4 6 0q3 4 6 0`, c)}</g><g class="mc-m2">${p(`M53 ${y - 1}h14q-1 9 -7 9t-7 -9z`, '#8c2f2c')}${el(60, y + 5.6, 3.6, 2, '#ff8a80')}</g><g class="mc-m3">${line(`M55 ${y + 4}q5 -5 10 0`, c)}</g>`;
  const nose = (y = 58, c = INK, rx = 3.6) => el(60, y, rx, rx * 0.72, c);
  const puffs = (n, r, s, c, cx = 60, cy = 48) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return el((cx + Math.cos(a) * r).toFixed(1), (cy + Math.sin(a) * r * 0.95).toFixed(1), s, s, c); }).join('');

  const A = {
    '🐴': { n: 'Унага', c: '#d79a63', head: () => p('M60 12C38 8 28 26 31 58q3 8 9 9V30h40v37q6 -1 9 -9C92 26 82 8 60 12z', '#6b3f26')
      + ear(p('M37 28Q29 9 37 5q11 6 12 18z', '#d79a63') + p('M39 24Q34 13 38 10q6 5 7 12z', '#f6c9a8'), '42px 27px')
      + el(60, 50, 28, 32, '#d79a63') + p('M60 20q8 14 5 34h-10q-3 -20 5 -34z', '#fff3e2') + el(60, 68, 22, 15, '#f4d3b0')
      + p('M60 10q-20 2 -17 23q8 -3 11 -11q0 9 6 14q8 -5 7 -13q4 7 9 7q3 -18 -16 -20z', '#7d4a2d')
      + eyes(46, 50, 5.4) + cheeks(37, 60) + two(() => el(53, 65, 2, 2.6, '#a86f45')) + mouth(71) },
    '🐼': { n: 'Панда', c: '#ffffff', arm: '#33302f', head: () => ear(el(34, 25, 11, 11, '#33302f'), '38px 32px') + el(60, 50, 35, 31, '#fff')
      + eyes(46, 51, 5.2, { patch: el(45, 52, 9.5, 11, '#6b6461', 'transform="rotate(24 45 52)"'), hc: '#fff' }) + cheeks(33, 63) + nose(60) + mouth(65) },
    '🐰': { n: 'Туулай', c: '#ffe8e2', head: () => ear(p('M41 30Q28 -6 40 -8Q53 -6 52 27z', '#ffe8e2') + p('M43 24Q36 1 41 0q7 3 6 23z', '#ffb9c0'), '47px 28px') + el(60, 51, 33, 29, '#ffe8e2')
      + eyes(46, 51) + cheeks(37, 61, '#ff9fae') + nose(58, '#f0798a') + mouth(63) },
    '🦊': { n: 'Үнэг', c: '#f28a3c', head: () => ear(p('M29 38Q24 8 32 6q16 6 22 18z', '#f28a3c') + p('M33 27Q30 14 33 12q9 5 13 11z', '#5a3021'), '40px 30px') + p('M24 46Q26 20 60 20T96 46Q92 74 60 82Q28 74 24 46z', '#f28a3c')
      + two(() => p('M25 52Q44 48 60 66V82Q32 76 25 52z', '#fff4e6')) + eyes(45, 50) + cheeks(36, 62) + nose(65, INK, 4.2) + mouth(70) },
    '🐯': { n: 'Бар', c: '#ffb03b', head: () => ear(el(35, 25, 10, 10, '#ffb03b') + el(36, 26, 5.4, 5.4, '#fff1d8'), '39px 31px') + el(60, 50, 35, 31, '#ffb03b') + el(60, 65, 19, 12.5, '#fff6e6')
      + line('M60 21v11M51 22l2 8M69 22l-2 8', '#5a3414', 3.4) + two(() => line('M26 46l8 2M27 56l7 -1', '#5a3414', 3.2)) + eyes(46, 49) + cheeks(37, 60) + nose(59, '#e06b62', 4) + mouth(64) },
    '🦁': { n: 'Арслан', c: '#ffc766', head: () => puffs(13, 32, 11, '#b8622a') + ear(el(36, 27, 8, 8, '#ffc766'), '39px 31px') + el(60, 50, 29, 27, '#ffc766') + el(60, 63, 15, 10, '#fff1d8')
      + eyes(48, 49) + cheeks(39, 59) + nose(57, '#7a3d1c', 4.2) + mouth(62) },
    '🐨': { n: 'Коала', c: '#a9b4be', head: () => ear(el(29, 34, 15, 15, '#a9b4be') + el(29, 35, 9, 9, '#f3c9cf'), '38px 40px') + el(60, 50, 32, 30, '#a9b4be')
      + eyes(45, 50) + cheeks(37, 61) + el(60, 56, 6.4, 9, '#3a3d42') + mouth(68) },
    '🐸': { n: 'Мэлхий', c: '#74c365', head: () => two(() => el(41, 28, 13, 13, '#74c365')) + el(60, 53, 37, 27, '#74c365') + el(60, 66, 26, 12, '#d8f0b8')
      + eyes(41, 27, 5, { white: 1 }) + cheeks(32, 55) + two(() => el(56, 51, 1.3, 1.3, '#3f7a35')) + mouth(60) },
    '🐧': { n: 'Оцон шувуу', c: '#3f5673', head: () => p('M60 12q-4 6 -1 10q4 -8 10 -8q-4 -4 -9 -2z', '#3f5673') + el(60, 49, 33, 31, '#3f5673') + p('M60 36Q50 26 39 35Q28 50 40 67Q60 82 80 67Q92 50 81 35Q70 26 60 36z', '#fff')
      + eyes(47, 50) + cheeks(38, 61) + p('M52 58q8 -5 16 0q-3 8 -8 8t-8 -8z', '#ffae34') + `<g class="mc-m3">${line('M55 73q5 -4 10 0')}</g>` },
    '🐑': { n: 'Хурга', c: '#f6ead3', head: () => ear(p('M33 46Q14 40 14 52q8 12 20 6z', '#f1cdb0'), '34px 50px') + puffs(12, 27, 12, '#f6ead3', 60, 44) + el(60, 54, 25, 27, '#f8dcc4') + puffs(5, 11, 8, '#f6ead3', 60, 27)
      + eyes(48, 53) + cheeks(41, 63) + nose(62, '#c98b77') + mouth(67) },
    '🐫': { n: 'Ботго', c: '#dcae74', head: () => ear(p('M36 34Q22 24 24 36q4 9 13 8z', '#dcae74'), '38px 40px') + el(60, 48, 27, 31, '#dcae74') + el(60, 67, 23, 15, '#efcf9f') + puffs(7, 8, 7, '#9a6536', 60, 19) + el(60, 19, 7, 7, '#9a6536')
      + eyes(46, 48) + two(() => `<g class="mc-n">${line('M38 44q7 -7 15 -3', '#8a5a30', 2.6)}</g>`) + cheeks(37, 58) + two(() => el(54, 63, 2.2, 1.6, '#a87643')) + mouth(70) },
    '🐆': { n: 'Ирвэс', c: '#dfe3e6', head: () => ear(el(35, 25, 10, 10, '#dfe3e6') + el(36, 26, 5, 5, '#8b949b'), '39px 31px') + el(60, 50, 35, 31, '#dfe3e6') + el(60, 65, 18, 12, '#fff')
      + [[60, 25], [50, 29], [70, 29], [60, 34], [30, 45], [90, 45], [31, 55], [89, 55]].map(([x, y]) => el(x, y, 2.8, 2.2, '#7d878e')).join('') + eyes(46, 49, 4.8) + cheeks(37, 61) + nose(59, '#d9808a', 4) + mouth(64) },
  };
  const DEF = '🐴';
  // Ногоон дээл, шар бүс, гарт нь ном
  const body = (a) => { const s = a.arm || a.c; return el(48, 118, 9, 5, '#4a3324') + el(72, 118, 9, 5, '#4a3324')
    + p('M42 78h36q12 20 11 38q-29 7 -58 0q-1 -18 11 -38z', '#2f7d5b') + line('M62 79q12 5 13 17', '#ffd166', 3) + p('M34 98q26 6 52 0l1 7q-27 6 -54 0z', '#ffd166')
    + `<g class="mc-book">${p('M34 92q8 -3 14 1q6 -4 14 -1v15q-8 -3 -14 1q-6 -4 -14 -1z', '#fffaf0', 'stroke="#b4533c" stroke-width="2" stroke-linejoin="round"')}${line('M48 93v15', '#b4533c', 1.6)}${line('M38 97h6M38 101h6M52 97h6M52 101h6', '#c9bfae', 1.4)}</g>`
    + line('M42 84q-10 8 -7 16', '#2f7d5b', 9) + el(35.5, 101, 5, 5, s)
    + `<g class="mc-arm" style="transform-origin:78px 85px">${line('M78 85q12 1 17 -9', '#2f7d5b', 9)}${el(96, 73, 5.4, 5.4, s)}</g>`; };

  window.UG_AV = Object.keys(A);
  window.avName = (e) => (A[e] || A[DEF]).n;
  window.avDrawn = (e) => !e || !!A[e];
  // Зөвхөн толгой (жагсаалт, профайл). live = анивчиж, чих нь хөдөлнө
  window.avHead = (e, size, live) => `<svg class="mc mc-hd${live ? ' live' : ''}" data-mood="idle" viewBox="12 ${e === '🐰' ? '-10 96 96' : '-2 96 90'}" width="${size}" height="${size}" aria-hidden="true">${(A[e] || A[DEF]).head()}</svg>`;
  // Бүтэн бие. mood: idle | happy | sad
  window.mascot = (e, size = 96, mood = 'idle') => { const a = A[e] || A[DEF]; return `<svg class="mc live" data-mood="${mood}" viewBox="8 -10 106 136" width="${Math.round(size * 0.78)}" height="${size}" aria-hidden="true"><ellipse class="mc-sh" cx="60" cy="121" rx="28" ry="4" fill="#000" opacity=".12"/><g class="mc-all">${body(a)}<g class="mc-head">${a.head()}</g></g></svg>`; };
  let mt;
  window.mascotMood = (svg, mood, back) => { if (!svg) return; clearTimeout(mt); svg.dataset.mood = 'idle'; void svg.getBoundingClientRect(); svg.dataset.mood = mood; if (back) mt = setTimeout(() => { svg.dataset.mood = 'idle'; }, back); };
})();
