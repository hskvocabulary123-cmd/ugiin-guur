// Ханзны зурлагын дараалал (HSK 1–9 ба мэргэжлийн толь бүх үгэнд). Hanzi Writer (MIT) + hanzi-writer-data (Arphic PL, jsdelivr-ээс тэмдэгт бүрээр).
'use strict';
(function () {
  const LIB = '/hanzi-writer.min.js?v=1';
  const HAN = /\p{Script=Han}/u;
  let libP = null;
  const dataC = new Map();
  // Сүлжээ гацвал мөнхөд хүлээхгүй
  const limit = (p) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('slow')), 12000); p.then((x) => { clearTimeout(t); ok(x); }, (e) => { clearTimeout(t); no(e); }); });
  const loadLib = () => libP || (libP = new Promise((ok, no) => {
    if (window.HanziWriter) return ok(window.HanziWriter);
    const s = document.createElement('script');
    s.src = LIB; s.onload = () => ok(window.HanziWriter); s.onerror = () => { libP = null; no(new Error('lib')); };
    document.head.appendChild(s);
  }));
  const charData = (ch) => {
    if (!dataC.has(ch)) {
      const p = limit(loadLib().then((HW) => HW.loadCharacterData(ch))).then((d) => { if (!d || !d.strokes) throw new Error('nodata'); return d; });
      p.catch(() => dataC.delete(ch));
      dataC.set(ch, p);
    }
    return dataC.get(ch);
  };
  const grid = (sz) => `<svg class="sk-grid" viewBox="0 0 100 100" width="${sz}" height="${sz}" aria-hidden="true"><path d="M0 0L100 100M100 0L0 100M50 0V100M0 50H100" stroke="#e9c9c4" stroke-width=".6" stroke-dasharray="2 2" fill="none"/><rect x=".5" y=".5" width="99" height="99" fill="none" stroke="#d9a59d" stroke-width="1"/></svg>`;

  window.UG_HZ = { loadLib, charData, grid, HAN };

  // Алхам бүрийн жижиг зураг: өмнөх зурлагууд цэнхэр, шинэ зурлага улаан (харанхуй горимд ч харагдана)
  function steps(d) {
    const T = 'translate(0,900) scale(1,-1)';
    return d.strokes.map((_, i) => `<div class="sk-step">${grid(52)}<svg viewBox="0 0 1024 1024" width="52" height="52"><g transform="${T}">${d.strokes.map((p, j) => `<path d="${p}" fill="${j < i ? '#2f6fe0' : j === i ? '#e5484d' : '#d6d6d6'}"/>`).join('')}</g></svg><small>${i + 1}</small></div>`).join('');
  }

  window.strokeBlock = (word) => {
    const chars = [...new Set([...String(word || '')].filter((c) => HAN.test(c)))];
    if (!chars.length) return '';
    return `<div class="card sk" id="sk" data-chars="${chars.join('')}">
      <div class="sk-head"><b>✍️ Зурлагын дараалал</b><span class="small" id="sk-n"></span></div>
      ${chars.length > 1 ? `<div class="sk-tabs">${chars.map((c, i) => `<button class="chip zh ${i ? '' : 'on'}" data-skc="${i}">${c}</button>`).join('')}</div>` : ''}
      <div class="sk-box">${grid(220)}<div id="sk-w"></div></div>
      <div class="sk-msg small" id="sk-msg"></div>
      <div class="sk-acts"><button class="btn sm" data-ska="play">▶ Дахин үзүүлэх</button><button class="btn sm ghost" data-ska="quiz">✏️ Өөрөө зурах</button></div>
      <div class="sk-steps" id="sk-steps"></div></div>`;
  };

  let cur = null; // { writer, ch, token }
  async function show(ch) {
    const wEl = document.getElementById('sk-w');
    if (!wEl) return;
    const token = {}; cur = { ch, token, writer: null };
    wEl.innerHTML = ''; document.getElementById('sk-steps').innerHTML = '';
    document.getElementById('sk-n').textContent = '';
    const msg = document.getElementById('sk-msg'); msg.textContent = 'Ачаалж байна…';
    let HW, d;
    try { HW = await loadLib(); d = await charData(ch); } catch (e) {
      if (cur.token === token) msg.textContent = e.message === 'nodata' ? 'Энэ ханзны зурлагын мэдээлэл алга.' : 'Интернэт холболтоо шалгаад дахин оролдоно уу.';
      return;
    }
    if (cur.token !== token || !document.body.contains(wEl)) return;
    msg.textContent = '';
    document.getElementById('sk-n').textContent = d.strokes.length + ' зурлага';
    document.getElementById('sk-steps').innerHTML = steps(d);
    cur.writer = HW.create(wEl, ch, {
      width: 220, height: 220, padding: 12, showOutline: true,
      strokeColor: '#2f6fe0', outlineColor: '#d6d6d6', highlightColor: '#e5484d', drawingColor: '#1f9d66',
      strokeAnimationSpeed: 1, delayBetweenStrokes: 260,
      charDataLoader: (c, ok, no) => charData(c).then(ok, no),
    });
    cur.writer.animateCharacter();
  }

  window.mountStrokes = () => {
    const box = document.getElementById('sk');
    if (!box) return;
    const chars = [...box.dataset.chars];
    box.addEventListener('click', (e) => {
      const t = e.target.closest('[data-skc],[data-ska]');
      if (!t) return;
      if (t.dataset.skc != null) {
        box.querySelectorAll('[data-skc]').forEach((b) => b.classList.toggle('on', b === t));
        show(chars[+t.dataset.skc]);
        return;
      }
      const w = cur && cur.writer;
      if (!w) return;
      const msg = document.getElementById('sk-msg');
      if (t.dataset.ska === 'play') { msg.textContent = ''; w.cancelQuiz(); w.showCharacter(); w.animateCharacter(); }
      if (t.dataset.ska === 'quiz') {
        msg.textContent = 'Хуруугаараа зурлага бүрийг дарааллаар нь зураарай.';
        let miss = 0;
        w.quiz({
          showHintAfterMisses: 2, leniency: 1.2,
          onMistake: () => { miss++; },
          onComplete: (s) => { msg.textContent = (s.totalMistakes || miss) ? `Болсон! Алдаа: ${s.totalMistakes}` : 'Гайхалтай! Алдаагүй зурлаа 🎉'; },
        });
      }
    });
    show(chars[0]);
  };
})();
