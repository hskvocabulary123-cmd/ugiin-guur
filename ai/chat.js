/* «Үгийн гүүр» AI чат — вебсайтын хэсэг (бие даасан, сагс/төлбөрт хүрэхгүй).
 * Ашиглах: chat.js-ийн өмнө Worker-ийн хаягийг window.UGIIN_GUUR_AI_URL-д онооно
 *   (жишээ: "https://ugiin-guur-ai.<таны-subdomain>.workers.dev/chat").
 *   Энэ файлыг сайтад тусдаа файл эсвэл inline script хэлбэрээр оруулж болно.
 * API key энд БАЙХГҮЙ. Зөвхөн Worker-ийн хаяг байна.
 */
(function () {
  "use strict";
  var URL_ = window.UGIIN_GUUR_AI_URL;
  if (!URL_ || document.getElementById("ugai-fab")) return;

  var STORE = "ugai-history-v1", MAX_KEEP = 20, MAX_CHARS = 800, SEND_LAST = 8;
  var history = [];
  try { history = JSON.parse(sessionStorage.getItem(STORE) || "[]"); } catch (e) { history = []; }
  var convCost = 0, busy = false;

  var css = "" +
    "#ugai-fab{position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(env(safe-area-inset-bottom,0px) + 16px);z-index:45;display:flex;align-items:center;gap:8px;background:var(--brand,#2F5D50);color:var(--brand-ink,#fff);border:0;border-radius:999px;padding:12px 18px;font:600 15px var(--body,system-ui,sans-serif);cursor:pointer;box-shadow:var(--shadow,0 8px 24px rgba(0,0,0,.15))}" +
    "#ugai-fab svg{width:20px;height:20px}" +
    "#ugai-box{position:fixed;right:max(16px,env(safe-area-inset-right,0px));bottom:calc(env(safe-area-inset-bottom,0px) + 16px);z-index:46;width:min(380px,calc(100vw - 32px));height:min(560px,calc(100dvh - 32px));display:flex;flex-direction:column;background:var(--surface,#fff);color:var(--ink,#16201D);border:1px solid var(--line,#E3E0D7);border-radius:var(--r,14px);box-shadow:var(--shadow,0 8px 24px rgba(0,0,0,.15));font:15px/1.5 var(--body,system-ui,sans-serif);overflow:hidden}" +
    "#ugai-box[hidden]{display:none}" +
    ".ugai-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;background:var(--brand,#2F5D50);color:var(--brand-ink,#fff)}" +
    ".ugai-hd b{font:700 15px var(--display,system-ui)}.ugai-hd small{display:block;opacity:.85;font-size:12px}" +
    ".ugai-x{background:transparent;border:0;color:inherit;font-size:22px;line-height:1;cursor:pointer;padding:4px 8px}" +
    ".ugai-log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;background:var(--bg,#F6F5F1)}" +
    ".ugai-m{max-width:86%;padding:9px 12px;border-radius:12px;white-space:pre-wrap;word-wrap:break-word}" +
    ".ugai-u{align-self:flex-end;background:var(--brand,#2F5D50);color:var(--brand-ink,#fff);border-bottom-right-radius:4px}" +
    ".ugai-a{align-self:flex-start;background:var(--surface,#fff);border:1px solid var(--line,#E3E0D7);border-bottom-left-radius:4px}" +
    ".ugai-a a{color:var(--brand,#2F5D50);text-decoration:underline}" +
    ".ugai-err{align-self:stretch;background:transparent;border:1px dashed var(--accent,#B4533C);color:var(--accent,#B4533C);font-size:14px}" +
    ".ugai-err button{margin-left:8px;background:var(--accent,#B4533C);color:#fff;border:0;border-radius:999px;padding:3px 10px;cursor:pointer;font-size:13px;font-weight:600;font-family:inherit}" +
    ".ugai-dots span{display:inline-block;width:7px;height:7px;margin:0 2px;border-radius:50%;background:var(--muted,#5E6A66);animation:ugai 1s infinite ease-in-out}" +
    ".ugai-dots span:nth-child(2){animation-delay:.15s}.ugai-dots span:nth-child(3){animation-delay:.3s}" +
    "@keyframes ugai{0%,80%,100%{opacity:.25}40%{opacity:1}}" +
    ".ugai-chips{display:flex;flex-wrap:wrap;gap:6px}.ugai-chips button{background:var(--brand-soft,#E6EFEB);color:var(--ink,#16201D);border:1px solid var(--line,#E3E0D7);border-radius:999px;padding:5px 10px;font-size:13px;font-weight:500;font-family:inherit;cursor:pointer}" +
    ".ugai-f{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line,#E3E0D7);background:var(--surface,#fff)}" +
    "#ugai-box .ugai-f textarea{min-height:0;width:auto;min-width:0;flex:1;resize:none;height:42px;max-height:120px;padding:10px 12px;border:1px solid var(--line,#E3E0D7);border-radius:10px;background:var(--bg,#F6F5F1);color:inherit;box-sizing:border-box;font-size:16px;line-height:1.4;font-family:inherit}" +
    ".ugai-f button{background:var(--brand,#2F5D50);color:var(--brand-ink,#fff);border:0;border-radius:10px;padding:0 14px;font-size:14px;font-weight:600;font-family:inherit;cursor:pointer}" +
    ".ugai-f button:disabled{opacity:.5;cursor:default}" +
    ".ugai-note{font-size:11px;color:var(--muted,#5E6A66);text-align:center;padding:0 10px 8px;background:var(--surface,#fff)}" +
    "@media (max-width:480px){#ugai-box{right:0;bottom:0;width:100vw;height:100dvh;border-radius:0}}";
  var st = document.createElement("style"); st.id = "ugai-css"; st.textContent = css; document.head.appendChild(st);

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) { if (k === "text") e.textContent = attrs[k]; else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }

  // Текстийг аюулгүй харуулах: HTML орохгүй, зөвхөн https холбоосыг <a> болгоно.
  function richText(node, text) {
    var re = /(https:\/\/[^\s<>"«»()]+[^\s<>"«»().,!?;:])/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
      node.appendChild(el("a", { href: m[1], target: m[1].indexOf(location.origin) === 0 ? "_self" : "_blank", rel: "noopener", text: m[1] }));
      last = m.index + m[1].length;
    }
    if (last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
    return node;
  }

  var icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
  var fab = el("button", { id: "ugai-fab", type: "button", "aria-label": "AI туслахаас асуух", "aria-controls": "ugai-box", "aria-expanded": "false" });
  fab.innerHTML = icon; fab.appendChild(document.createTextNode("Асуух"));

  var log = el("div", { class: "ugai-log", role: "log", "aria-live": "polite" });
  var ta = el("textarea", { rows: "1", maxlength: String(MAX_CHARS), placeholder: "Асуултаа бичнэ үү…", "aria-label": "Мессеж" });
  var sendBtn = el("button", { type: "submit", text: "Илгээх" });
  var form = el("form", { class: "ugai-f" }, [ta, sendBtn]);
  var box = el("div", { id: "ugai-box", role: "dialog", "aria-label": "Үгийн гүүр AI туслах", hidden: "" }, [
    el("div", { class: "ugai-hd" }, [
      el("div", null, [el("b", { text: "Үгийн гүүр AI туслах" }), el("small", { text: "Ном, үнэ, хүргэлт, HSK-ийн талаар асуугаарай" })]),
      el("button", { class: "ugai-x", type: "button", "aria-label": "Хаах", text: "×", onclick: close }),
    ]),
    log, form,
    el("div", { class: "ugai-note", text: "AI алдаа гаргаж болно. Чатыг Google Gemini боловсруулдаг тул хувийн мэдээлэл бүү бичээрэй. Төлбөр, захиалгын төлөвийг Facebook хуудсаар лавлана уу." }),
  ]);
  document.body.appendChild(fab); document.body.appendChild(box);

  function save() { try { sessionStorage.setItem(STORE, JSON.stringify(history.slice(-MAX_KEEP))); } catch (e) {} }
  function scroll() { log.scrollTop = log.scrollHeight; }
  function addMsg(role, text) {
    var n = el("div", { class: "ugai-m " + (role === "user" ? "ugai-u" : "ugai-a") });
    role === "user" ? (n.textContent = text) : richText(n, text);
    log.appendChild(n); scroll(); return n;
  }
  function chips() {
    var qs = ["HSK 1–4 ном хэдэн үгтэй вэ?", "Аль номоос эхлэх вэ?", "Хүргэлт хэд вэ?", "Яаж захиалах вэ?"];
    var c = el("div", { class: "ugai-chips" }, qs.map(function (q) { return el("button", { type: "button", text: q, onclick: function () { c.remove(); send(q); } }); }));
    log.appendChild(c);
  }
  function renderAll() {
    log.replaceChildren();
    addMsg("assistant", "Сайн байна уу! Би «Үгийн гүүр»-ийн AI туслах. Номын агуулга, үнэ, хүргэлт, захиалга, HSK-ийн талаар асуугаарай.");
    history.forEach(function (m) { addMsg(m.role, m.content); });
    if (!history.length) chips();
  }

  function open() { box.hidden = false; fab.hidden = true; fab.setAttribute("aria-expanded", "true"); if (!log.childNodes.length) renderAll(); setTimeout(function () { ta.focus(); scroll(); }, 30); }
  function close() { box.hidden = true; fab.hidden = false; fab.setAttribute("aria-expanded", "false"); fab.focus(); }
  fab.addEventListener("click", open);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) close(); });

  function setBusy(b) { busy = b; sendBtn.disabled = b; ta.disabled = b; }

  function showError(text, retryText) {
    var n = el("div", { class: "ugai-m ugai-err" }, [text]);
    if (retryText) n.appendChild(el("button", { type: "button", text: "Дахин оролдох", onclick: function () { n.remove(); request(); } }));
    log.appendChild(n); scroll();
  }

  function send(text) {
    text = String(text || "").trim();
    if (!text || busy) return;
    if (text.length > MAX_CHARS) { showError("Мессеж хэт урт байна (" + MAX_CHARS + " тэмдэгтээс богино)."); return; }
    history.push({ role: "user", content: text }); save();
    addMsg("user", text); ta.value = ""; ta.style.height = "";
    request();
  }

  function request() {
    setBusy(true);
    var dots = el("div", { class: "ugai-m ugai-a ugai-dots", "aria-label": "Хариулт бичиж байна" }, [el("span"), el("span"), el("span")]);
    log.appendChild(dots); scroll();
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
    fetch(URL_, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history.slice(-SEND_LAST) }),
      signal: ctrl ? ctrl.signal : undefined,
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; });
    }).then(function (res) {
      clearTimeout(timer); dots.remove(); setBusy(false);
      if (res.ok && res.j && res.j.reply) {
        history.push({ role: "assistant", content: res.j.reply }); save();
        addMsg("assistant", res.j.reply);
        if (res.j.usage && typeof res.j.usage.cost_usd === "number") {
          convCost += res.j.usage.cost_usd;
          if (window.UGIIN_GUUR_AI_DEBUG) console.log("[ugai] энэ мессеж $" + res.j.usage.cost_usd + ", яриа нийт $" + convCost.toFixed(5), res.j.usage);
        }
      } else {
        var msg = (res.j && res.j.message) || "Алдаа гарлаа. Түр хүлээгээд дахин оролдоно уу.";
        // Хоосон/хэт урт мессеж бол түүхээс хасна; бусад алдаанд дахин оролдох боломж үлдээнэ.
        if (res.status === 400 || res.status === 413) { history.pop(); save(); showError(msg); }
        else showError(msg, res.j && res.j.error === "daily" ? false : true);
      }
      ta.focus();
    }).catch(function () {
      clearTimeout(timer); dots.remove(); setBusy(false);
      showError("Холболт тасарлаа эсвэл хариу удааширлаа. Интернэтээ шалгаад дахин оролдоно уу.", true);
    });
  }

  form.addEventListener("submit", function (e) { e.preventDefault(); send(ta.value); });
  ta.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(ta.value); } });
  ta.addEventListener("input", function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; });
})();
