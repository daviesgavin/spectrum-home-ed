/* Spectrum Home Ed: on-screen games and read-aloud stories, built for tablets first.
   Loaded before the main app script, which hands over its helpers with SHE_PLAY.use({ db, esc, $, view, banner, backTo, LIVE }).
   Based on practices with strong evidence for autistic learners: matching to sample, receptive picture identification,
   prompting with a time delay, errorless learning, immediate reinforcement and social narratives. No speaking needed. */
window.SHE_PLAY = (() => {
  let db, esc, $, view, banner, backTo, LIVE;
  const use = d => ({ db, esc, $, view, banner, backTo, LIVE } = d);
  const SWATCH = c => ({ svg: `<span class="pgsw" style="background:${c}"></span>` });
  const SHAPE = d => ({ svg: `<svg viewBox="0 0 100 100" class="pgshape" aria-hidden="true">${d}</svg>` });
  const TOPICS = {
    animals: { label: "Animals", icon: "🐶", art: "the ", items: [["dog","🐶"],["cat","🐱"],["cow","🐮"],["pig","🐷"],["horse","🐴"],["sheep","🐑"],["duck","🦆"],["chicken","🐔"],["fish","🐟"],["bird","🐦"],["frog","🐸"],["rabbit","🐰"],["kangaroo","🦘"],["koala","🐨"],["elephant","🐘"],["lion","🦁"],["monkey","🐵"],["bear","🐻"]] },
    food: { label: "Food and drink", icon: "🍎", art: "the ", items: [["apple","🍎"],["banana","🍌"],["grapes","🍇"],["strawberry","🍓"],["watermelon","🍉"],["bread","🍞"],["cheese","🧀"],["egg","🥚"],["pizza","🍕"],["chips","🍟"],["sausage","🌭"],["biscuit","🍪"],["ice cream","🍦"],["carrot","🥕"],["corn","🌽"],["milk","🥛"],["juice","🧃"],["water","💧"]] },
    vehicles: { label: "Things that go", icon: "🚗", art: "the ", items: [["car","🚗"],["bus","🚌"],["truck","🚚"],["train","🚆"],["plane","✈️"],["boat","⛵"],["bike","🚲"],["helicopter","🚁"],["tractor","🚜"],["fire truck","🚒"],["police car","🚓"],["ambulance","🚑"],["motorbike","🏍️"],["rocket","🚀"]] },
    things: { label: "Everyday things", icon: "🥤", art: "the ", items: [["ball","⚽"],["cup","🥤"],["spoon","🥄"],["book","📖"],["shoe","👟"],["hat","🧢"],["chair","🪑"],["bed","🛏️"],["phone","📱"],["key","🔑"],["toothbrush","🪥"],["bath","🛁"],["toilet","🚽"],["teddy","🧸"],["umbrella","☂️"],["glasses","👓"],["clock","🕐"],["scissors","✂️"]] },
    body: { label: "My body", icon: "✋", art: "", items: [["hand","✋"],["foot","🦶"],["eye","👁️"],["ear","👂"],["nose","👃"],["mouth","👄"],["tooth","🦷"],["leg","🦵"],["arm","💪"],["brain","🧠"]] },
    feelings: { label: "Feelings", icon: "😀", art: "", items: [["happy","😀"],["sad","😢"],["angry","😠"],["scared","😨"],["tired","😴"],["surprised","😮"],["sick","🤒"],["silly","🤪"],["loved","🥰"],["calm","😌"]] },
    colours: { label: "Colours", icon: "🎨", art: "", items: [["red",SWATCH("#e53935")],["blue",SWATCH("#1e63d6")],["yellow",SWATCH("#fdd835")],["green",SWATCH("#43a047")],["orange",SWATCH("#fb8c00")],["purple",SWATCH("#8e24aa")],["pink",SWATCH("#ec6fb0")],["black",SWATCH("#222")],["white",SWATCH("#fff")],["brown",SWATCH("#6d4c41")]] },
    shapes: { label: "Shapes", icon: "🔷", art: "the ", items: [["circle",SHAPE('<circle cx="50" cy="50" r="42"/>')],["square",SHAPE('<rect x="10" y="10" width="80" height="80" rx="4"/>')],["triangle",SHAPE('<polygon points="50,8 94,90 6,90"/>')],["star",SHAPE('<polygon points="50,5 61,38 96,38 68,58 79,92 50,72 21,92 32,58 4,38 39,38"/>')],["heart",SHAPE('<path d="M50 88 C20 66 6 50 6 32 A22 22 0 0 1 50 24 A22 22 0 0 1 94 32 C94 50 80 66 50 88Z"/>')],["rectangle",SHAPE('<rect x="4" y="26" width="92" height="48" rx="4"/>')],["diamond",SHAPE('<polygon points="50,4 92,50 50,96 8,50"/>')],["oval",SHAPE('<ellipse cx="50" cy="50" rx="44" ry="30"/>')]] }
  };
  const COUNT_PICS = ["🍎","⭐","🐶","🚗","🍪","⚽","🦆","🍓"];
  const GAMES = {
    find: { label: "Find it", icon: "👆", blurb: "Hear a word, tap the picture", topics: true },
    match: { label: "Match it", icon: "🧩", blurb: "Tap the picture that's the same", topics: true },
    count: { label: "How many?", icon: "🔢", blurb: "Count the pictures, tap the number", topics: false }
  };
  const PRAISE = ["Yes!", "You got it!", "Great finding!", "Awesome!", "Well done!", "Brilliant!"];

  const css = `
.pg{position:fixed;inset:0;z-index:60;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;height:100dvh;touch-action:manipulation;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;overflow:hidden}
.pgtop{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:max(10px,env(safe-area-inset-top)) 14px 6px}
.pgexit{position:relative;display:flex;align-items:center;gap:8px;border:2px solid var(--line);background:var(--surface);color:var(--muted);border-radius:999px;padding:8px 14px;font:700 15px var(--body);overflow:hidden}
.pgexit i{position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(31,122,140,.25);transition:width .1s linear}
.pgexit span{position:relative}
.pgstars{font-size:clamp(18px,3vmin,28px);letter-spacing:2px;white-space:nowrap;overflow:hidden}
.pgsay{border:0;background:var(--surface);border-radius:999px;width:clamp(52px,8vmin,72px);height:clamp(52px,8vmin,72px);font-size:clamp(24px,4vmin,36px);box-shadow:0 2px 8px rgba(0,0,0,.12)}
.pgq{text-align:center;padding:4px 16px 8px;display:flex;flex-direction:column;align-items:center;gap:6px}
.pgq h2{margin:0;font:800 clamp(28px,5.5vmin,56px)/1.1 var(--display)}
.pgsample{background:var(--surface);border-radius:28px;padding:clamp(10px,2vmin,20px) clamp(20px,4vmin,40px);box-shadow:0 4px 18px rgba(0,0,0,.08);font-size:clamp(64px,14vmin,150px);line-height:1;display:flex;gap:10px;flex-wrap:wrap;justify-content:center;max-width:94vw}
.pgsample.cnt{font-size:clamp(38px,8vmin,90px)}
.pggrid{flex:1;display:grid;gap:clamp(12px,2.4vmin,28px);padding:clamp(10px,2vmin,24px) clamp(14px,3vmin,40px) max(18px,env(safe-area-inset-bottom));align-content:center;justify-content:center;grid-template-columns:repeat(var(--cols),minmax(0,var(--size)))}
.pgc{aspect-ratio:1;border:4px solid transparent;background:var(--surface);border-radius:clamp(20px,3.5vmin,36px);box-shadow:0 4px 18px rgba(0,0,0,.1);display:flex;align-items:center;justify-content:center;font-size:calc(var(--size) * .55);line-height:1;padding:0;color:var(--ink);transition:transform .15s,opacity .35s,border-color .2s}
.pgc:active{transform:scale(.96)}
.pgc.num{font:800 calc(var(--size) * .5) var(--display)}
.pgc.ok{border-color:#43a047;transform:scale(1.06);box-shadow:0 0 0 8px rgba(67,160,71,.25)}
.pgc.no{opacity:.25;animation:pgshake .4s}
.pgc.hint{animation:pgpulse 1s ease-in-out infinite}
.pgsw{display:block;width:70%;height:70%;border-radius:50%;border:3px solid rgba(0,0,0,.15)}
.pgshape{width:72%;height:72%;fill:#1f7a8c}
.pgsample .pgsw{width:1em;height:1em}.pgsample .pgshape{width:1em;height:1em}
@keyframes pgshake{0%,100%{transform:translateX(0)}25%{transform:translateX(-10px)}75%{transform:translateX(10px)}}
@keyframes pgpulse{0%,100%{box-shadow:0 0 0 0 rgba(31,122,140,.5)}50%{box-shadow:0 0 0 18px rgba(31,122,140,0)}}
.pgburst{position:fixed;pointer-events:none;font-size:clamp(28px,5vmin,48px);animation:pgfly 1s ease-out forwards;z-index:61}
@keyframes pgfly{to{transform:translate(var(--dx),var(--dy)) scale(.6) rotate(var(--r));opacity:0}}
.pgend{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:20px}
.pgend h2{margin:0;font:800 clamp(36px,7vmin,72px) var(--display)}
.pgend .big{font-size:clamp(70px,16vmin,160px)}
.pgbtn{border:0;border-radius:22px;padding:clamp(14px,2.4vmin,22px) clamp(24px,4vmin,40px);font:800 clamp(20px,3.4vmin,32px) var(--display);background:var(--accent);color:var(--accent-ink,#fff);min-width:min(80vw,320px)}
.pgbtn.alt{background:var(--surface);color:var(--ink);border:2px solid var(--line)}
.pgstory{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(12px,3vmin,30px);padding:10px clamp(16px,5vw,80px);text-align:center}
.pgstory .pic{border:0;background:var(--surface);border-radius:36px;box-shadow:0 4px 18px rgba(0,0,0,.08);font-size:clamp(90px,26vmin,260px);line-height:1;padding:clamp(14px,3vmin,30px) clamp(24px,5vmin,50px)}
.pgstory p{margin:0;font:700 clamp(24px,4.6vmin,48px)/1.3 var(--body);max-width:30ch}
.pgnav{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:10px clamp(14px,3vmin,30px) max(18px,env(safe-area-inset-bottom))}
.pgnav button{border:0;border-radius:24px;min-width:clamp(90px,16vmin,160px);height:clamp(70px,12vmin,110px);font:800 clamp(22px,4vmin,36px) var(--display);background:var(--surface);color:var(--ink);box-shadow:0 2px 10px rgba(0,0,0,.1)}
.pgnav button.next{background:var(--accent);color:var(--accent-ink,#fff)}
.pgnav button:disabled{opacity:.3}
.pgdots{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}.pgdots i{width:12px;height:12px;border-radius:50%;background:var(--line)}.pgdots i.on{background:var(--accent)}
.plgames{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}
.plgame{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;border:2px solid var(--line);background:var(--surface);border-radius:20px;padding:18px;color:var(--ink);font:inherit;cursor:pointer}
.plgame[aria-pressed=true]{border-color:var(--accent);box-shadow:0 0 0 3px rgba(31,122,140,.2)}
.plgame .e{font-size:40px;line-height:1}.plgame b{font:800 22px var(--display)}
`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); };

  /* sound and speech */
  let soundOn = true, voice = null, ac = null;
  const pickVoice = () => { try { const vs = speechSynthesis.getVoices(); voice = vs.find(v => v.lang === "en-AU") || vs.find(v => /^en-(GB|NZ)/.test(v.lang)) || vs.find(v => /^en/.test(v.lang)) || null; } catch(e){} };
  if ("speechSynthesis" in window) { pickVoice(); try { speechSynthesis.onvoiceschanged = pickVoice; } catch(e){} }
  const say = t => { if (!soundOn) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "en-AU"; if (voice) u.voice = voice; u.rate = 0.85; u.pitch = 1.05; speechSynthesis.speak(u); } catch(e){} };
  const hush = () => { try { speechSynthesis.cancel(); } catch(e){} };
  const chime = () => { if (!soundOn) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime;
    [[660, 0], [880, .12], [1320, .24]].forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.18, t + d + .02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + .35); o.connect(g).connect(ac.destination); o.start(t + d); o.stop(t + d + .4); }); } catch(e){} };
  const burst = el => { const r = el.getBoundingClientRect(); for (let k = 0; k < 10; k++) { const s = document.createElement("span"); s.className = "pgburst"; s.textContent = ["⭐","🌟","✨","🎉"][k % 4];
    s.style.left = (r.left + r.width / 2 - 20) + "px"; s.style.top = (r.top + r.height / 2 - 20) + "px"; const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 160;
    s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d + "px"); s.style.setProperty("--r", (Math.random() * 360 | 0) + "deg"); document.body.appendChild(s); setTimeout(() => s.remove(), 1100); } };

  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pic = it => typeof it[1] === "string" ? esc(it[1]) : it[1].svg;

  /* full-screen shell with a hold-to-exit button, so a child can't leave by accident */
  function shell(onExit){
    style(); const box = document.createElement("div"); box.className = "pg"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true");
    document.body.appendChild(box); document.documentElement.style.overflow = "hidden";
    const close = () => { hush(); clearTimers(); box.remove(); document.documentElement.style.overflow = ""; removeEventListener("keydown", key); onExit && onExit(); };
    const timers = new Set(); const later = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers.clear(); };
    const key = e => { if (e.key === "Escape") close(); }; addEventListener("keydown", key);
    const exitBtn = () => `<button type="button" class="pgexit" data-exit aria-label="Hold to exit"><i></i><span>✕ Hold to exit</span></button>`;
    const wireExit = () => { const b = box.querySelector("[data-exit]"); if (!b) return; let t0 = 0, raf = 0;
      const stop = () => { cancelAnimationFrame(raf); t0 = 0; b.querySelector("i").style.width = "0"; };
      const tick = () => { const p = Math.min(1, (performance.now() - t0) / 1200); b.querySelector("i").style.width = (p * 100) + "%"; if (p >= 1) { stop(); close(); } else raf = requestAnimationFrame(tick); };
      b.addEventListener("pointerdown", e => { e.preventDefault(); t0 = performance.now(); raf = requestAnimationFrame(tick); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, stop));
      b.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") close(); }); };
    return { box, close, later, clearTimers, exitBtn, wireExit };
  }

  /* choose grid columns so cards are as big as the screen allows, in portrait or landscape */
  function layout(box, n){
    const g = box.querySelector(".pggrid"); if (!g) return; const W = g.clientWidth - 40, H = g.clientHeight - 30; let best = { s: 0, c: 1 };
    for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c); const s = Math.min((W - (c - 1) * 20) / c, (H - (rows - 1) * 20) / rows, 300); if (s > best.s) best = { s, c }; }
    g.style.setProperty("--cols", best.c); g.style.setProperty("--size", Math.max(90, Math.floor(best.s)) + "px");
  }

  /* one round of a tapping game */
  function game({ childId, kind, topic, level, rounds, onDone }){
    const T = TOPICS[topic] || TOPICS.animals; let lv = Math.max(1, Math.min(6, level)), i = 0, correct = 0, first = 0, streak = 0, missRun = 0, lastTarget = null, maxLv = lv;
    const S = shell(() => onDone && onDone(null));
    const stars = () => "⭐".repeat(correct) + "☆".repeat(Math.max(0, rounds - i));
    let resize = null;
    const next = () => {
      if (i >= rounds) return finish();
      let target, choices, prompt, speak, sampleHtml = "";
      if (kind === "count") {
        const max = lv <= 2 ? 3 : lv <= 4 ? 5 : 10; const nC = Math.min(Math.max(lv, 1), max); let n; do { n = 1 + (Math.random() * max | 0); } while (n === lastTarget && max > 1); lastTarget = n;
        const e = COUNT_PICS[Math.random() * COUNT_PICS.length | 0]; target = [String(n), String(n)];
        const others = shuffle(Array.from({ length: max }, (_, k) => k + 1).filter(k => k !== n)).slice(0, nC - 1).map(k => [String(k), String(k)]);
        choices = shuffle([target, ...others]); prompt = "How many?"; speak = "How many?"; sampleHtml = `<div class="pgsample cnt" aria-label="${n}">${Array(n).fill(esc(e)).join("")}</div>`;
      } else {
        let pool = T.items.filter(x => x[0] !== lastTarget); target = pool[Math.random() * pool.length | 0]; lastTarget = target[0];
        choices = shuffle([target, ...shuffle(T.items.filter(x => x[0] !== target[0])).slice(0, lv - 1)]);
        if (kind === "match") { prompt = "Find the same"; speak = "Find the same"; sampleHtml = `<div class="pgsample">${pic(target)}</div>`; }
        else { prompt = `Find ${T.art}${target[0]}`; speak = prompt; }
      }
      let missed = false, done = false;
      S.box.innerHTML = `<div class="pgtop">${S.exitBtn()}<div class="pgstars" aria-label="${correct} stars">${stars()}</div><button type="button" class="pgsay" data-say aria-label="Say it again">🔊</button></div>
        <div class="pgq"><h2>${esc(prompt)}</h2>${sampleHtml}</div>
        <div class="pggrid">${choices.map(c => `<button type="button" class="pgc${kind === "count" ? " num" : ""}" data-v="${esc(c[0])}" aria-label="${esc(c[0])}">${kind === "count" ? esc(c[0]) : pic(c)}</button>`).join("")}</div>`;
      S.wireExit(); layout(S.box, choices.length);
      S.box.querySelector("[data-say]").onclick = () => say(speak);
      const right = S.box.querySelector(`.pgc[data-v="${CSS.escape(target[0])}"]`);
      const hint = () => { if (!done) right.classList.add("hint"); };
      S.later(() => say(speak), 250); let hintT = S.later(hint, lv === 1 ? 2500 : 5000);
      S.box.querySelectorAll(".pgc").forEach(b => b.onclick = () => {
        if (done || b.classList.contains("no")) return;
        if (b === right) {
          done = true; clearTimeout(hintT); b.classList.remove("hint"); b.classList.add("ok"); burst(b); chime(); correct++; if (!missed) { first++; streak++; } else streak = 0;
          say(`${PRAISE[Math.random() * PRAISE.length | 0]} ${kind === "count" ? target[0] : kind === "match" ? "Same!" : target[0]}!`);
          if (streak >= 3 && lv < 6) { lv++; streak = 0; maxLv = Math.max(maxLv, lv); } missRun = missed ? missRun + 1 : 0;
          if (missRun >= 2 && lv > 1) { lv--; missRun = 0; }
          i++; S.later(next, 1500);
        } else {
          missed = true; b.classList.add("no"); b.disabled = true; hint(); S.later(() => say(speak), 350);
        }
      });
    };
    const finish = () => {
      S.clearTimers(); const rec = { child_id: childId, activity: kind, topic: kind === "count" ? null : topic, trials: rounds, correct, first_try: first, level: maxLv };
      if (db.addRow) db.addRow("play_sessions", rec).catch(() => {});
      S.box.innerHTML = `<div class="pgtop">${S.exitBtn()}<div></div><div></div></div><div class="pgend"><div class="big">🎉</div><h2>All done!</h2><div class="pgstars" style="font-size:clamp(30px,6vmin,56px)">${"⭐".repeat(Math.max(1, correct))}</div>
        <button type="button" class="pgbtn" data-again>Play again</button><button type="button" class="pgbtn alt" data-fin>Finished</button></div>`;
      S.wireExit(); say("All done! Great playing!"); const b = S.box.querySelector(".big"); setTimeout(() => burst(b), 200);
      S.box.querySelector("[data-again]").onclick = () => { i = 0; correct = 0; first = 0; streak = 0; missRun = 0; next(); };
      S.box.querySelector("[data-fin]").onclick = () => { S.close(); };
    };
    resize = () => layout(S.box, S.box.querySelectorAll(".pgc").length); addEventListener("resize", resize);
    const obs = new MutationObserver(() => { if (!document.body.contains(S.box)) { removeEventListener("resize", resize); obs.disconnect(); } }); obs.observe(document.body, { childList: true });
    next();
  }

  /* read-aloud social story: one page at a time, big picture, swipe or big buttons */
  function story(title, pages, opts = {}){
    const ps = (pages || []).filter(p => p && p.text); if (!ps.length) return; let i = 0, auto = opts.auto !== false;
    const S = shell(opts.onExit); let x0 = null;
    const show = () => {
      S.clearTimers(); hush(); const end = i >= ps.length, txt = end ? `The end. ${title}` : ps[i].text;
      S.box.innerHTML = `<div class="pgtop">${S.exitBtn()}<div class="pgdots" aria-hidden="true">${ps.map((_, k) => `<i class="${k <= i ? "on" : ""}"></i>`).join("")}</div><button type="button" class="pgsay" data-say aria-label="Read this page">🔊</button></div>
        ${end ? `<div class="pgend"><div class="big">⭐</div><h2>The end</h2><button type="button" class="pgbtn" data-again>Read it again</button><button type="button" class="pgbtn alt" data-fin>Finished</button></div>`
        : `<div class="pgstory"><button type="button" class="pic" data-say2 aria-label="Read this page">${esc(ps[i].picture || "📖")}</button><p>${esc(ps[i].text)}</p></div>
        <div class="pgnav"><button type="button" data-p ${i === 0 ? "disabled" : ""} aria-label="Back">◀</button><span class="small muted">${i + 1} of ${ps.length}</span><button type="button" class="next" data-n aria-label="Next">${i === ps.length - 1 ? "End ▶" : "Next ▶"}</button></div>`}`;
      S.wireExit();
      const read = () => say(txt);
      S.box.querySelector("[data-say]").onclick = read; const s2 = S.box.querySelector("[data-say2]"); if (s2) s2.onclick = read;
      const p = S.box.querySelector("[data-p]"), n = S.box.querySelector("[data-n]");
      if (p) p.onclick = () => { if (i > 0) { i--; show(); } };
      if (n) n.onclick = () => { i++; show(); };
      const a = S.box.querySelector("[data-again]"); if (a) a.onclick = () => { i = 0; show(); };
      const f = S.box.querySelector("[data-fin]"); if (f) f.onclick = () => S.close();
      if (auto) S.later(read, 300); else if (end) S.later(read, 300);
    };
    S.box.addEventListener("pointerdown", e => { x0 = e.clientX; });
    S.box.addEventListener("pointerup", e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) < 70 || e.target.closest(".pgexit")) return;
      if (dx < 0 && i < ps.length) { i++; show(); } else if (dx > 0 && i > 0) { i--; show(); } });
    show();
  }

  /* the Play page for a child */
  async function hub(childId){
    style(); const c = await db.child(childId);
    const auto = { "-2": 1, "-1": 2, "0": 2, "1": 3, "2": 4 }[String(c.challenge || 0)] || 2;
    let kind = "find", topic = "animals", lvPick = "auto", rounds = 10;
    let stories = []; if (LIVE) { try { stories = await db.list("social_stories", childId, "created_at"); } catch(e){} }
    let hist = []; try { hist = (await db.list("play_sessions", childId, "created_at")).slice(0, 8); } catch(e){}
    const GN = { find: "Find it", match: "Match it", count: "How many?" };
    const draw = () => {
      view.innerHTML = `<div class="stack">${banner()}${backTo(c)}
        <div class="stack" style="gap:6px"><h1>Play on screen</h1><p class="muted">Tap-and-learn games for a tablet or phone. No talking or reading needed: the app says each word out loud, and wrong taps just fade away. Pick a game, then hand over the tablet. To leave a game, hold the ✕ button for a second.</p></div>
        <section class="card stack"><h2>1. Choose a game</h2><div class="plgames">${Object.entries(GAMES).map(([k, g]) => `<button type="button" class="plgame" data-g="${k}" aria-pressed="${k === kind}"><span class="e">${g.icon}</span><b>${g.label}</b><span class="small muted">${g.blurb}</span></button>`).join("")}</div></section>
        ${GAMES[kind].topics ? `<section class="card stack"><h2>2. Choose pictures</h2><div class="chips pick">${Object.entries(TOPICS).map(([k, t]) => `<label class="chip"><input type="radio" name="pltopic" value="${k}"${k === topic ? " checked" : ""}> ${t.icon} ${esc(t.label)}</label>`).join("")}</div></section>` : ""}
        <section class="card stack"><h2>${GAMES[kind].topics ? "3" : "2"}. Start</h2>
          <div class="grid2"><label class="f">Pictures to choose from <small>Auto starts from ${esc(c.name)}'s difficulty setting, then adds a picture after 3 right in a row and takes one away if it gets hard</small>
            <select id="plLv"><option value="auto"${lvPick === "auto" ? " selected" : ""}>Auto (start with ${auto})</option>${[1, 2, 3, 4, 6].map(n => `<option value="${n}"${String(n) === lvPick ? " selected" : ""}>${n}${n === 1 ? " (can't get it wrong)" : ""}</option>`).join("")}</select></label>
            <label class="f">Turns <select id="plR">${[5, 10, 15].map(n => `<option${n === rounds ? " selected" : ""}>${n}</option>`).join("")}</select></label></div>
          <label class="row" style="gap:8px"><input type="checkbox" id="plSnd"${soundOn ? " checked" : ""}> Sound and talking</label>
          <div><button type="button" class="btn primary" id="plGo" style="font-size:20px;padding:14px 28px">▶ Play ${esc(GAMES[kind].label)}</button></div></section>
        ${LIVE ? `<section class="card stack"><h2>Read-aloud stories</h2>${stories.length ? `<p class="small muted">Your social stories, read out loud one page at a time. Swipe or tap the big buttons to turn the page.</p><div class="stack" style="gap:8px">${stories.map(s => `<div class="row" style="justify-content:space-between"><span>📖 ${esc(s.title)}</span><button type="button" class="btn small" data-story="${s.id}">▶ Read aloud</button></div>`).join("")}</div>` : `<p class="small muted">No stories yet. <a href="#/child/${childId}/stories">Make a social story</a> and it will show here, ready to read aloud.</p>`}</section>` : ""}
        <section class="card stack"><h2>Recent games</h2>${hist.length ? `<table class="small" style="width:100%;border-collapse:collapse"><thead><tr><th align="left">When</th><th align="left">Game</th><th align="left">Right first try</th><th align="left">Most pictures</th></tr></thead><tbody>${hist.map(h => `<tr><td>${new Date(h.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</td><td>${esc(GN[h.activity] || h.activity)}${h.topic && TOPICS[h.topic] ? ` · ${esc(TOPICS[h.topic].label)}` : ""}</td><td>${h.first_try} of ${h.trials}</td><td>${h.level}</td></tr>`).join("")}</tbody></table>` : `<p class="small muted">Finished games show here, so you can see progress over time.</p>`}</section>
      </div>`;
      view.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { kind = b.dataset.g; draw(); });
      view.querySelectorAll("input[name=pltopic]").forEach(r => r.onchange = () => { topic = r.value; });
      $("plLv").onchange = () => { lvPick = $("plLv").value; };
      $("plR").onchange = () => { rounds = +$("plR").value; };
      $("plSnd").onchange = () => { soundOn = $("plSnd").checked; };
      $("plGo").onclick = () => { try { speechSynthesis.speak(new SpeechSynthesisUtterance("")); } catch(e){}
        game({ childId, kind, topic, level: lvPick === "auto" ? auto : +lvPick, rounds, onDone: () => hub(childId) }); };
      view.querySelectorAll("[data-story]").forEach(b => b.onclick = () => { const s = stories.find(x => x.id === b.dataset.story); story(s.title, s.content?.pages || []); });
    };
    draw();
  }
  return { use, hub, story, game, TOPICS };
})();
