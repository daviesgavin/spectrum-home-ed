/* Spectrum Home Ed: skip counting and times tables pack for Play on screen.
   Six tablet-first games with original illustrated scenes: Count-along, Pop in order, Ducks in rows,
   Missing number train, Frog hops and Number grid. Count by 1 to 12. Plugs into SHE_PLAY (play.js). */
(() => {
  const P = window.SHE_PLAY; if (!P || !P.register) return; const K = P.kit;
  const esc = s => K.esc(s), shuffle = K.shuffle, rnd = n => Math.random() * n | 0;

  /* ---------- sound effects (all switch off with the Sound setting) ---------- */
  let ac = null; const A = () => (ac = ac || (window.SHE_VOICE && SHE_VOICE.ctx()) || new (window.AudioContext || window.webkitAudioContext)());
  const tone = (f, d, len, type = "sine", vol = 0.15, f2) => { try { const a = A(), t = a.currentTime + d, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + 0.05); } catch(e){} };
  const FX = {
    tick(){ if (K.soundOn) tone(1050, 0, 0.07, "triangle", 0.18); },
    pop(){ if (!K.soundOn) return; try { const a = A(), t = a.currentTime, n = a.sampleRate * 0.12, buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 4); const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = "bandpass"; f.frequency.value = 1400; g.gain.value = 0.6; s.buffer = buf; s.connect(f).connect(g).connect(a.destination); s.start(t); } catch(e){} tone(600, 0, 0.12, "sine", 0.1, 1400); },
    quack(){ if (!K.soundOn) return; try { const a = A(); [0, 0.17].forEach(d => { const t = a.currentTime + d, o = a.createOscillator(), f = a.createBiquadFilter(), f2 = a.createBiquadFilter(), g = a.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(330, t + 0.13); f.type = "bandpass"; f.frequency.setValueAtTime(1300, t); f.frequency.linearRampToValueAtTime(800, t + 0.13); f.Q.value = 5;
      f2.type = "lowpass"; f2.frequency.value = 2600; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.0, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(f).connect(f2).connect(g).connect(a.destination); o.start(t); o.stop(t + 0.18); }); } catch(e){} },
    whistle(){ if (!K.soundOn) return; tone(880, 0, 0.5, "sine", 0.16); tone(1108, 0, 0.5, "sine", 0.12); tone(880, 0.55, 0.35, "sine", 0.14); tone(1108, 0.55, 0.35, "sine", 0.1); },
    boing(){ if (K.soundOn) tone(220, 0, 0.22, "sine", 0.16, 660); },
    chug(){ if (K.soundOn) tone(140, 0, 0.09, "triangle", 0.18, 90); },
    up(){ if (K.soundOn) tone(500, 0, 0.18, "sine", 0.12, 900); }
  };
  const say = t => K.say(t);

  /* ---------- artwork: original SVG, shared gradients defined once ---------- */
  const PAL = { red: ["#ff9a9a", "#ff5a5f", "#c92a2a"], orange: ["#ffc078", "#ff922b", "#d9480f"], yellow: ["#fff3a0", "#ffd43b", "#e0a800"], green: ["#c0eb75", "#51cf66", "#2b8a3e"],
    blue: ["#a5d8ff", "#4dabf7", "#1864ab"], purple: ["#d0bfff", "#9775fa", "#5f3dc4"], pink: ["#ffc9de", "#f783ac", "#c2255c"], teal: ["#96f2d7", "#38d9a9", "#087f5b"] };
  const COLS = Object.keys(PAL);
  let defsDone = false;
  const defs = () => { if (defsDone) return; defsDone = true; const d = document.createElement("div");
    d.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
      ${COLS.map(c => `<radialGradient id="cb-${c}" cx="35%" cy="28%" r="78%"><stop offset="0" stop-color="${PAL[c][0]}"/><stop offset=".55" stop-color="${PAL[c][1]}"/><stop offset="1" stop-color="${PAL[c][2]}"/></radialGradient>
        <linearGradient id="cl-${c}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PAL[c][0]}"/><stop offset=".5" stop-color="${PAL[c][1]}"/><stop offset="1" stop-color="${PAL[c][2]}"/></linearGradient>`).join("")}
      <radialGradient id="cd-body" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#fff6b8"/><stop offset=".5" stop-color="#ffd43b"/><stop offset="1" stop-color="#f08c00"/></radialGradient>
      <linearGradient id="cd-beak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffa94d"/><stop offset="1" stop-color="#e8590c"/></linearGradient>
      <radialGradient id="cf-body" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#d3f9d8"/><stop offset=".5" stop-color="#51cf66"/><stop offset="1" stop-color="#2b8a3e"/></radialGradient>
      <radialGradient id="cf-pad" cx="45%" cy="40%" r="70%"><stop offset="0" stop-color="#b2f2bb"/><stop offset=".6" stop-color="#40c057"/><stop offset="1" stop-color="#2b8a3e"/></radialGradient>
      <linearGradient id="ct-boiler" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74c0fc"/><stop offset=".5" stop-color="#1c7ed6"/><stop offset="1" stop-color="#1864ab"/></linearGradient>
      <linearGradient id="ct-cab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8787"/><stop offset=".5" stop-color="#f03e3e"/><stop offset="1" stop-color="#c92a2a"/></linearGradient>
      <radialGradient id="cs-sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff9db"/><stop offset=".6" stop-color="#ffe066"/><stop offset="1" stop-color="#fcc419"/></radialGradient>
    </defs></svg>`; document.body.appendChild(d.firstChild); };

  const ART = {
    balloon: (c, num, big) => `<svg viewBox="0 0 100 150" class="cbal" aria-hidden="true"><path d="M50 108 C56 120 43 130 51 148" stroke="#7b8a94" stroke-width="1.8" fill="none"/>
      <ellipse cx="50" cy="53" rx="39" ry="47" fill="url(#cb-${c})"/><path d="M43 99 L57 99 L50 109 Z" fill="${PAL[c][2]}"/>
      <ellipse cx="35" cy="32" rx="8" ry="14" fill="#fff" opacity=".5" transform="rotate(-24 35 32)"/><ellipse cx="33" cy="52" rx="3" ry="5" fill="#fff" opacity=".35"/>
      ${num !== undefined ? `<text x="50" y="${big ? 66 : 64}" text-anchor="middle" font-family="Baloo 2, Trebuchet MS, sans-serif" font-weight="800" font-size="${String(num).length > 2 ? 30 : 38}" fill="#fff" stroke="${PAL[c][2]}" stroke-width="1.2" paint-order="stroke">${num}</text>` : ""}</svg>`,
    bunch: (n, k) => { const per = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / per), r = Math.min(24, 92 / (per * 2)); let out = "", strings = "", i = 0;
      for (let row = 0; row < rows; row++) { const cnt = Math.min(per, n - row * per), y = r * 1.2 + 2 + row * r * 1.85, x0 = 50 - (cnt - 1) * r;
        for (let j = 0; j < cnt; j++, i++) { const x = x0 + j * r * 2, c = COLS[(i + k) % COLS.length];
          strings += `<path d="M${x} ${y + r * 1.18} Q${(x + 50) / 2} ${(y + 126) / 2 + 6} 50 126" stroke="#8d9aa3" stroke-width="1" fill="none"/>`;
          out += `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.18}" fill="url(#cb-${c})"/><path d="M${x - r * .16} ${y + r * 1.15} L${x + r * .16} ${y + r * 1.15} L${x} ${y + r * 1.32}Z" fill="${PAL[c][2]}"/><ellipse cx="${x - r * .35}" cy="${y - r * .42}" rx="${r * .2}" ry="${r * .34}" fill="#fff" opacity=".5" transform="rotate(-24 ${x - r * .35} ${y - r * .42})"/>`; } }
      return `<svg viewBox="0 0 100 135" aria-hidden="true">${strings}${out}<path d="M50 126 l-7 -4 l0 8 Z M50 126 l7 -4 l0 8 Z" fill="#f06595"/><circle cx="50" cy="126" r="2.5" fill="#d6336c"/></svg>`; },
    duck: () => `<svg viewBox="0 0 120 100" aria-hidden="true"><ellipse cx="60" cy="91" rx="50" ry="7" fill="#fff" opacity=".35"/>
      <path d="M14 58 Q2 36 20 38 Q27 47 32 52 Z" fill="url(#cd-body)"/><path d="M16 58 Q18 90 62 90 Q104 90 106 62 Q102 47 80 50 L40 50 Q20 48 16 58Z" fill="url(#cd-body)"/>
      <path d="M38 62 Q60 50 80 62 Q64 80 42 72 Z" fill="#f5b700" opacity=".85"/><path d="M44 64 Q58 58 72 64" stroke="#f08c00" stroke-width="1.5" fill="none" opacity=".6"/>
      <circle cx="86" cy="36" r="21" fill="url(#cd-body)"/><path d="M103 33 Q120 35 118 42 Q107 47 100 43 Z" fill="url(#cd-beak)"/><path d="M101 40 Q110 41 117 40" stroke="#c2410c" stroke-width="1" fill="none"/>
      <circle cx="93" cy="30" r="4.3" fill="#212529"/><circle cx="94.6" cy="28.4" r="1.5" fill="#fff"/><ellipse cx="88" cy="43" rx="5" ry="3" fill="#ffa8a8" opacity=".6"/></svg>`,
    frog: () => `<svg viewBox="0 0 120 100" aria-hidden="true"><ellipse cx="20" cy="80" rx="18" ry="10" fill="#2f9e44"/><ellipse cx="100" cy="80" rx="18" ry="10" fill="#2f9e44"/>
      <ellipse cx="60" cy="64" rx="41" ry="31" fill="url(#cf-body)"/><ellipse cx="60" cy="75" rx="25" ry="16" fill="#d8f5a2"/>
      <circle cx="37" cy="30" r="17" fill="url(#cf-body)"/><circle cx="83" cy="30" r="17" fill="url(#cf-body)"/><circle cx="37" cy="28" r="11" fill="#fff"/><circle cx="83" cy="28" r="11" fill="#fff"/>
      <circle cx="39" cy="29" r="5.5" fill="#212529"/><circle cx="85" cy="29" r="5.5" fill="#212529"/><circle cx="41" cy="26.5" r="2" fill="#fff"/><circle cx="87" cy="26.5" r="2" fill="#fff"/>
      <path d="M40 61 Q60 77 80 61" stroke="#2b8a3e" stroke-width="3.2" fill="none" stroke-linecap="round"/><ellipse cx="32" cy="59" rx="6" ry="4" fill="#ffa8a8" opacity=".7"/><ellipse cx="88" cy="59" rx="6" ry="4" fill="#ffa8a8" opacity=".7"/>
      <ellipse cx="42" cy="93" rx="11" ry="5" fill="#2f9e44"/><ellipse cx="78" cy="93" rx="11" ry="5" fill="#2f9e44"/></svg>`,
    pad: label => `<svg viewBox="0 0 120 70" aria-hidden="true"><ellipse cx="60" cy="40" rx="58" ry="26" fill="#1c6e8c" opacity=".25"/><path d="M60 36 L117 28 A57 27 0 1 1 106 17 Z" fill="url(#cf-pad)"/>
      <path d="M60 36 L30 24 M60 36 L22 42 M60 36 L48 58 M60 36 L84 58 M60 36 L100 46" stroke="#2b8a3e" stroke-width="1.4" opacity=".5"/>
      ${label !== undefined ? `<text x="58" y="47" text-anchor="middle" font-family="Baloo 2, Trebuchet MS, sans-serif" font-weight="800" font-size="${String(label).length > 2 ? 24 : 28}" fill="#fff" stroke="#1b5e20" stroke-width="3" paint-order="stroke">${label}</text>` : ""}</svg>`,
    stone: () => `<svg viewBox="0 0 60 36" aria-hidden="true"><ellipse cx="30" cy="22" rx="27" ry="11" fill="#1c6e8c" opacity=".25"/><ellipse cx="30" cy="18" rx="26" ry="12" fill="#adb5bd"/><ellipse cx="24" cy="14" rx="10" ry="4" fill="#dee2e6"/></svg>`,
    wheel: (cx, cy, r) => `<g class="ctw" style="transform-origin:${cx}px ${cy}px"><circle cx="${cx}" cy="${cy}" r="${r}" fill="#495057" stroke="#212529" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="${r * .3}" fill="#adb5bd"/>
      ${[0, 45, 90, 135].map(a => `<line x1="${cx - r * .85 * Math.cos(a * Math.PI / 180)}" y1="${cy - r * .85 * Math.sin(a * Math.PI / 180)}" x2="${cx + r * .85 * Math.cos(a * Math.PI / 180)}" y2="${cy + r * .85 * Math.sin(a * Math.PI / 180)}" stroke="#ced4da" stroke-width="2.5"/>`).join("")}</g>`,
    engine: () => `<svg viewBox="0 0 170 130" aria-hidden="true"><rect x="4" y="12" width="74" height="12" rx="5" fill="#343a40"/><rect x="10" y="22" width="62" height="78" rx="8" fill="url(#ct-cab)"/>
      <rect x="21" y="32" width="40" height="30" rx="6" fill="#d0ebff" stroke="#fff" stroke-width="3"/><rect x="66" y="46" width="92" height="54" rx="22" fill="url(#ct-boiler)"/>
      <rect x="92" y="46" width="6" height="54" fill="#1864ab" opacity=".5"/><rect x="120" y="46" width="6" height="54" fill="#1864ab" opacity=".5"/>
      <rect x="128" y="18" width="18" height="32" rx="4" fill="#343a40"/><rect x="121" y="10" width="32" height="11" rx="5" fill="#495057"/><circle cx="158" cy="70" r="8" fill="#ffe066" stroke="#fab005" stroke-width="2"/>
      <rect x="4" y="96" width="160" height="10" rx="4" fill="#343a40"/><polygon points="150,104 170,122 138,122" fill="#fab005"/>${ART.wheel(40, 108, 18)}${ART.wheel(100, 112, 14)}${ART.wheel(134, 112, 14)}</svg>`,
    carriage: (c, num) => `<svg viewBox="0 0 140 130" aria-hidden="true"><rect x="-2" y="88" width="14" height="6" rx="2" fill="#495057"/><rect x="6" y="28" width="128" height="70" rx="12" fill="url(#cl-${c})"/>
      <rect x="6" y="28" width="128" height="12" rx="6" fill="#fff" opacity=".25"/><rect x="22" y="40" width="96" height="50" rx="10" fill="#fff" ${num === "?" ? 'stroke="#f08c00" stroke-width="3" stroke-dasharray="7 5"' : ""}/>
      <text class="ctn" x="70" y="78" text-anchor="middle" font-family="Baloo 2, Trebuchet MS, sans-serif" font-weight="800" font-size="${String(num).length > 2 ? 32 : 40}" fill="${num === "?" ? "#f08c00" : "#17323a"}">${num}</text>
      <rect x="2" y="94" width="136" height="8" rx="3" fill="#343a40"/>${ART.wheel(36, 110, 14)}${ART.wheel(104, 110, 14)}</svg>`,
    clouds: () => `<div class="ccl" aria-hidden="true">${[[6, 10, 1], [58, 4, .8], [30, 20, .6]].map(([x, y, s], i) => `<svg viewBox="0 0 200 90" style="left:${x}%;top:${y}%;width:${s * 22}vmin;animation-delay:${-i * 17}s"><g fill="#fff"><circle cx="55" cy="55" r="30"/><circle cx="95" cy="40" r="38"/><circle cx="140" cy="52" r="30"/><rect x="40" y="55" width="120" height="30" rx="15"/></g></svg>`).join("")}</div>`,
    sun: () => `<svg class="csun" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#ffd43b" stroke-width="5" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = i * 30 * Math.PI / 180; return `<line x1="${50 + 34 * Math.cos(a)}" y1="${50 + 34 * Math.sin(a)}" x2="${50 + 46 * Math.cos(a)}" y2="${50 + 46 * Math.sin(a)}"/>`; }).join("")}</g><circle cx="50" cy="50" r="27" fill="url(#cs-sun)"/></svg>`,
    hills: () => `<svg class="chills" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 55 Q70 15 150 45 T300 35 T400 40 V100 H0Z" fill="#b2f2bb"/><path d="M0 72 Q110 40 230 66 T400 60 V100 H0Z" fill="#69db7c"/><path d="M0 88 Q140 70 280 86 T400 84 V100 H0Z" fill="#40c057"/></svg>`,
    reeds: side => `<svg class="creeds ${side}" viewBox="0 0 60 120" aria-hidden="true"><path d="M10 120 Q14 60 8 10 M24 120 Q26 70 30 20 M40 120 Q38 80 46 40" stroke="#2f9e44" stroke-width="5" fill="none" stroke-linecap="round"/><rect x="26" y="14" width="9" height="30" rx="4.5" fill="#8d5524"/><rect x="42" y="34" width="8" height="24" rx="4" fill="#8d5524"/></svg>`
  };

  /* ---------- styles ---------- */
  const css = `
.sc{position:relative;flex:1 1 0;min-height:0;overflow:hidden;color:#17323a}
.sc-sky{background:linear-gradient(#7cc8f7 0%,#bfe6ff 55%,#eaf8ff 100%)}
.sc-pond{background:linear-gradient(#8fd3ff 0%,#cdeeff 20%,#5cc0e3 20.5%,#2f93bf 100%)}
.sc-meadow{background:linear-gradient(#7cc8f7 0%,#d6f0ff 60%)}
.sc-river{background:linear-gradient(#8fd3ff 0%,#cdeeff 16%,#4fb6dc 16.5%,#2a86b3 100%)}
.sc-grid{background:radial-gradient(circle at 30% 20%,#f3f0ff,#e7f5ff 60%,#e6fcf5)}
.sc-pond::after,.sc-river::after{content:"";position:absolute;left:0;right:0;bottom:0;top:20%;background:repeating-linear-gradient(0deg,rgba(255,255,255,0) 0 26px,rgba(255,255,255,.12) 26px 29px);pointer-events:none;animation:cwave 6s linear infinite}
.sc-river::after{top:16.5%}
@keyframes cwave{to{background-position:0 58px}}
.ccl svg{position:absolute;opacity:.92;animation:ccloud 60s linear infinite}
@keyframes ccloud{0%{transform:translateX(-12vw)}50%{transform:translateX(12vw)}100%{transform:translateX(-12vw)}}
.csun{position:absolute;right:3%;top:3%;width:clamp(56px,11vmin,110px);animation:cspin 40s linear infinite}
@keyframes cspin{to{transform:rotate(360deg)}}
.chills{position:absolute;left:0;right:0;bottom:0;width:100%;height:46%}
.creeds{position:absolute;bottom:0;height:34%;z-index:1}.creeds.l{left:0}.creeds.r{right:0;transform:scaleX(-1)}
.cq{position:absolute;left:50%;top:clamp(8px,2vmin,18px);transform:translateX(-50%);background:rgba(255,255,255,.92);border-radius:999px;padding:clamp(6px,1.2vmin,12px) clamp(16px,3vmin,30px);font:800 clamp(20px,4.2vmin,40px)/1.15 var(--display);box-shadow:0 4px 14px rgba(0,0,0,.12);white-space:nowrap;z-index:5;max-width:94%;overflow:hidden;text-overflow:ellipsis}
.cq:empty{display:none}
.cbadge{position:absolute;right:clamp(8px,2vmin,20px);top:clamp(8px,2vmin,18px);width:clamp(70px,13vmin,128px);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff9db,#ffd43b 55%,#f59f00);box-shadow:0 6px 18px rgba(240,140,0,.35),inset 0 -6px 0 rgba(0,0,0,.08);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:6}
.cbadge small{font:700 clamp(11px,1.8vmin,16px) var(--body);color:#7a4a00}.cbadge b{font:800 clamp(28px,6vmin,58px)/1 var(--display);color:#5c3600}
.cbadge.bump{animation:cbump .4s}
@keyframes cbump{50%{transform:scale(1.18)}}
.cbar{display:flex;gap:clamp(10px,2vmin,20px);justify-content:center;align-items:center;flex-wrap:wrap;padding:clamp(10px,2vmin,18px) 12px max(14px,env(safe-area-inset-bottom));min-height:clamp(96px,17vmin,150px);background:var(--bg)}
.cnum{width:clamp(74px,14vmin,128px);height:clamp(74px,14vmin,128px);border:0;border-radius:clamp(18px,3vmin,28px);background:linear-gradient(#ffffff,#eef3f5);border-bottom:clamp(5px,.9vmin,8px) solid #c5d3d8;box-shadow:0 6px 16px rgba(0,0,0,.12);font:800 clamp(30px,6vmin,58px) var(--display);color:#17323a;transition:transform .12s,opacity .3s}
.cnum:active{transform:translateY(3px)}
.cnum.ok{background:linear-gradient(#8ce99a,#37b24d);border-bottom-color:#2b8a3e;color:#fff;transform:scale(1.08)}
.cnum.no{opacity:.25;animation:pgshake .4s}
.cnum.hint{animation:pgpulse 1s ease-in-out infinite}
.bunches{position:absolute;left:0;right:0;bottom:0;top:clamp(56px,11vmin,100px);display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:clamp(6px,1.4vmin,14px) clamp(4px,1vmin,10px);padding:8px}
.bunch{width:var(--bw,90px);display:flex;flex-direction:column;align-items:center}
.bunch svg{width:100%;overflow:visible;filter:drop-shadow(0 6px 8px rgba(0,0,0,.12))}
.bunch.in{animation:cfloat .7s cubic-bezier(.2,.9,.3,1.3) both}
.bunch.dance svg{animation:cdance .6s ease-in-out 2}
.btag{margin-top:2px;background:#fff;border-radius:999px;padding:1px 10px;font:800 clamp(14px,2.6vmin,24px) var(--display);box-shadow:0 2px 6px rgba(0,0,0,.12)}
@keyframes cfloat{from{transform:translateY(60px) scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes cdance{25%{transform:rotate(-6deg) translateY(-6px)}75%{transform:rotate(6deg) translateY(-6px)}}
.pbal{position:absolute;width:var(--pw,120px);border:0;background:none;padding:0;cursor:pointer;animation:cbob 3.2s ease-in-out infinite;filter:drop-shadow(0 8px 10px rgba(0,0,0,.15));}
.pbal svg{width:100%;display:block;pointer-events:none}
.pbal.rise{animation:crise .9s cubic-bezier(.2,.9,.3,1.2) both,cbob 3.2s ease-in-out .9s infinite}
.pbal.popped{animation:cpop .28s forwards;pointer-events:none}
.pbal.wig{animation:cwig .45s}
.pbal.hint svg{animation:cglow 1s ease-in-out infinite}
@keyframes cbob{50%{transform:translateY(-10px)}}
@keyframes crise{from{transform:translateY(70vh)}to{transform:none}}
@keyframes cpop{to{transform:scale(1.5);opacity:0}}
@keyframes cwig{25%{transform:rotate(-10deg)}75%{transform:rotate(10deg)}}
@keyframes cglow{50%{filter:drop-shadow(0 0 18px #fff) brightness(1.15)}}
.cbit{position:absolute;width:12px;height:12px;border-radius:50%;pointer-events:none;animation:cbit .7s ease-out forwards;z-index:9}
@keyframes cbit{to{transform:translate(var(--dx),var(--dy)) scale(.4);opacity:0}}
.cstrip{position:absolute;left:50%;transform:translateX(-50%);bottom:clamp(6px,1.4vmin,14px);display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96%;z-index:5}
.cstrip span{background:#fff;border-radius:12px;padding:2px 10px;font:800 clamp(15px,2.8vmin,26px) var(--display);box-shadow:0 2px 6px rgba(0,0,0,.12);animation:cfloat .4s both}
.crows{position:absolute;left:clamp(40px,7vmin,70px);right:clamp(40px,7vmin,70px);top:24%;bottom:2%;display:flex;flex-direction:column;justify-content:center;gap:clamp(2px,.8vmin,8px);z-index:2}
.crow{display:flex;align-items:center;justify-content:center;gap:2px}.dgrp{display:grid;grid-template-columns:repeat(var(--dc,10),var(--dw,70px));gap:0 2px;padding:2px 6px;border-radius:16px;background:rgba(255,255,255,.12)}
.crow .dk{width:var(--dw,70px);animation:cswim .9s cubic-bezier(.2,.9,.3,1.1) both,cbobs 2.4s ease-in-out infinite}
.crow .dk svg{width:100%;display:block}
.crow.hop .dk{animation:chop .5s ease-in-out 2}
.rtag{margin-left:10px;min-width:2.4em;text-align:center;background:#fff;border-radius:999px;padding:2px 10px;font:800 clamp(15px,3vmin,28px) var(--display);box-shadow:0 2px 6px rgba(0,0,0,.15);animation:cfloat .5s .5s both}
@keyframes cswim{from{transform:translateX(-100vw)}to{transform:none}}
@keyframes cbobs{50%{translate:0 -4px}}
@keyframes chop{50%{transform:translateY(-16px)}}
.ctip{position:absolute;left:50%;transform:translateX(-50%);top:clamp(58px,12vmin,96px);background:rgba(255,255,255,.85);border-radius:999px;padding:4px 14px;font:700 14px var(--body);white-space:nowrap;z-index:5}
@media (max-width:560px){.csun{display:none}}
.ctrack{position:absolute;left:0;right:0;bottom:13%;height:clamp(14px,2.6vmin,24px);background:repeating-linear-gradient(90deg,#8d5524 0 14px,transparent 14px 34px);z-index:1}
.ctrack::before,.ctrack::after{content:"";position:absolute;left:0;right:0;height:4px;background:#6c757d}.ctrack::before{top:2px}.ctrack::after{bottom:2px}
.ctrain{position:absolute;left:0;right:0;bottom:calc(13% + clamp(4px,1vmin,10px));display:flex;align-items:flex-end;justify-content:center;z-index:2}
.ctrain>div{width:var(--cw,110px)}.ctrain>div svg{width:100%;display:block;overflow:visible}.ctrain .eng{width:calc(var(--cw,110px) * 1.25)}
.ctrain.in{animation:ctin 2s cubic-bezier(.2,.8,.3,1) both}.ctrain.out{animation:ctout 1.8s cubic-bezier(.6,0,.9,.6) forwards}
.ctrain.moving .ctw{animation:cwheel .5s linear infinite}
@keyframes ctin{from{transform:translateX(-110vw)}to{transform:none}}@keyframes ctout{to{transform:translateX(120vw)}}@keyframes cwheel{to{transform:rotate(360deg)}}
.csmoke{position:absolute;right:calc(var(--cw,110px) * .08);bottom:100%;width:calc(var(--cw,110px) * .4);height:calc(var(--cw,110px) * .9);pointer-events:none}
.csmoke i{position:absolute;left:30%;bottom:0;width:40%;aspect-ratio:1;border-radius:50%;background:#f1f3f5;opacity:0;animation:cpuff 2.2s ease-out infinite}
.csmoke i:nth-child(2){animation-delay:.7s}.csmoke i:nth-child(3){animation-delay:1.4s}
@keyframes cpuff{0%{transform:translate(0,0) scale(.5);opacity:.9}100%{transform:translate(-20px,-90%) scale(1.8);opacity:0}}
.ctn.fill{animation:cbump .5s}
.cpath{position:absolute;left:0;right:0;top:44%;display:flex;align-items:center;justify-content:center;gap:clamp(2px,.6vmin,8px);z-index:2;padding:0 10px}
.cpath .pad{width:var(--pdw,90px);position:relative}.cpath .pad svg{width:100%;display:block}.cpath .st{width:calc(var(--pdw,90px) * .5)}.cpath .st svg{width:100%;display:block}
.cpath .pad.land svg{animation:cbump .5s}
.cfrog{position:absolute;width:var(--fw,90px);z-index:4;transition:left .34s ease-in-out,top .34s ease-in-out;pointer-events:none}.cfrog svg{width:100%;display:block;filter:drop-shadow(0 6px 6px rgba(0,0,0,.2))}
.cfrog.jump svg{animation:cjump .34s ease-in-out}
@keyframes cjump{50%{transform:translateY(-55%) scaleY(1.08)}}
.cgridw{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:clamp(6px,1.4vmin,14px)}
.cgrid{display:grid;grid-template-columns:repeat(10,var(--gt,40px));gap:clamp(2px,.5vmin,6px)}
.cgt{width:var(--gt,40px);height:var(--gt,40px);border:0;border-radius:calc(var(--gt,40px) * .22);background:#fff;box-shadow:0 2px 5px rgba(0,0,0,.08);font:800 calc(var(--gt,40px) * .4) var(--display);color:#5b6f76;padding:0;transition:transform .15s}
.cgt.lit{color:#fff;transform:scale(1.06);box-shadow:0 4px 10px rgba(0,0,0,.18)}
.cgt.no{animation:pgshake .4s}.cgt.hint{animation:pgpulse 1s ease-in-out infinite;color:#17323a}
.cgt.shine{animation:cshine .6s}
@keyframes cshine{50%{transform:scale(1.25);filter:brightness(1.2)}}
`;
  let styled = false; const style = () => { if (styled) return; styled = true; const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); defs(); };

  /* ---------- shared game plumbing ---------- */
  function tracker(level){ const t = { lv: Math.max(1, Math.min(6, level)), streak: 0, missRun: 0, trials: 0, first: 0 }; t.maxLv = t.lv;
    t.result = missed => { t.trials++; if (!missed) { t.first++; t.streak++; } else t.streak = 0; if (t.streak >= 3 && t.lv < 6) { t.lv++; t.streak = 0; t.maxLv = Math.max(t.maxLv, t.lv); }
      t.missRun = missed ? t.missRun + 1 : 0; if (t.missRun >= 2 && t.lv > 1) { t.lv--; t.missRun = 0; } }; return t; }
  function distract(c, N, k){ const out = [], cand = shuffle([c + N, c - N, c + 1, c - 1, c + 2 * N, c - 2 * N, c + 2, c - 2, c + N + 1, c + N - 1]);
    for (const x of cand) { if (out.length >= k) break; if (x > 0 && x !== c && !out.includes(x)) out.push(x); } return out; }
  function sparkle(el, n = 14){ const r = el.getBoundingClientRect(); for (let i = 0; i < n; i++) { const b = document.createElement("span"); b.className = "cbit"; b.style.background = PAL[COLS[i % COLS.length]][1];
    b.style.left = (r.left + r.width / 2) + "px"; b.style.top = (r.top + r.height / 2) + "px"; const a = Math.random() * 6.28, d = 60 + Math.random() * 110; b.style.setProperty("--dx", Math.cos(a) * d + "px"); b.style.setProperty("--dy", Math.sin(a) * d + "px");
    document.body.appendChild(b); setTimeout(() => b.remove(), 750); } }
  function frame(title, sceneClass, inner, bar = true){ return (S) => `<div class="pgtop">${S.exitBtn()}<div class="pgstars">${esc(title)}</div><button type="button" class="pgsay" data-say aria-label="Say it again">🔊</button></div>
    <div class="sc ${sceneClass}">${inner}</div>${bar ? `<div class="cbar"></div>` : ""}`; }
  function setup(opts, activity, title){
    style(); const t = tracker(opts.level); let relayout = () => {}, speakNow = "";
    const S = K.shell(() => { removeEventListener("resize", onR); opts.onDone && opts.onDone(); });
    const onR = () => relayout(); addEventListener("resize", onR);
    if (window.SHE_VOICE) { const n = opts.by; SHE_VOICE.preload([...Array.from({ length: 13 }, (_, i) => String(i * n)), `Let's count by ${n}s!`, `Great counting by ${n}s!`, "All done!", "What comes next?", "Which number is missing?", "How many ducks?", "Here come the ducks!", "Where will it land?", "What comes after", "Yes!"]).catch(() => {}); }
    const G = { S, t, N: opts.by, rounds: opts.rounds,
      render(sceneClass, inner, bar){ S.box.innerHTML = frame(title, sceneClass, inner, bar !== false)(S); S.wireExit(); S.box.querySelector("[data-say]").onclick = () => say(speakNow); G.sc = S.box.querySelector(".sc"); G.bar = S.box.querySelector(".cbar"); },
      onLayout(f){ relayout = f; f(); },
      prompt(text, spoken){ const q = S.box.querySelector(".cq"); if (q) q.textContent = text; speakNow = spoken === undefined ? text : spoken; if (speakNow) S.later(() => say(speakNow), 200); },
      ask(correct, onRight, { choices } = {}){
        const n = choices || Math.min(t.lv, 4), vals = shuffle([correct, ...distract(correct, G.N, n - 1)]); let missed = false, done = false;
        G.bar.innerHTML = vals.map(v => `<button type="button" class="cnum" data-v="${v}" aria-label="${v}">${v}</button>`).join("");
        const right = G.bar.querySelector(`[data-v="${correct}"]`); const h = S.later(() => { if (!done) right.classList.add("hint"); }, t.lv === 1 ? 2200 : 5500);
        G.bar.querySelectorAll(".cnum").forEach(b => b.onclick = () => { if (done || b.disabled) return;
          if (b === right) { done = true; clearTimeout(h); b.classList.remove("hint"); b.classList.add("ok"); t.result(missed); K.chime(); sparkle(b, 10); S.later(() => { G.bar.innerHTML = ""; }, 700); onRight(); }
          else { missed = true; b.classList.add("no"); b.disabled = true; right.classList.add("hint"); S.later(() => say(speakNow), 300); } }); },
      finish(){ S.clearTimers(); K.save({ child_id: opts.childId, activity, topic: `by ${G.N}`, trials: Math.min(100, t.trials), correct: Math.min(100, t.trials), first_try: Math.min(100, t.first), level: t.maxLv });
        S.box.innerHTML = `<div class="pgtop">${S.exitBtn()}<div></div><div></div></div><div class="sc sc-sky">${ART.clouds()}<div class="pgend" style="position:absolute;inset:0"><div class="big" style="width:clamp(110px,22vmin,200px)">${ART.balloon("pink", "★", true)}</div><h2>All done!</h2>
          <div class="pgstars" style="font-size:clamp(30px,6vmin,56px)">${"⭐".repeat(Math.max(1, Math.min(10, t.first || 1)))}</div><button type="button" class="pgbtn" data-again>Play again</button><button type="button" class="pgbtn alt" data-fin>Finished</button></div></div>`;
        S.wireExit(); say(`All done! Great counting by ${G.N}s!`); FX.up(); S.later(() => sparkle(S.box.querySelector(".big"), 20), 200);
        S.box.querySelector("[data-again]").onclick = () => { Object.assign(t, { trials: 0, first: 0, streak: 0, missRun: 0 }); G.start(); };
        S.box.querySelector("[data-fin]").onclick = () => S.close(); },
      done(){ return t.trials >= G.rounds; },
      max(){ return G.N * (t.lv <= 2 ? 5 : 10); } };
    return G;
  }
  const seqText = (N, M) => Array.from({ length: M }, (_, i) => (i + 1) * N).join(", ");

  /* ---------- 1. Count-along: bunches of balloons float in, the app counts, then leaves gaps to fill ---------- */
  function countAlong(opts){
    const G = setup(opts, "countalong", `Count by ${opts.by}s`), { S, t, N } = G; let k = 0, M = 5, B, tot, badge;
    const layout = () => { if (!B) return; const W = G.sc.clientWidth - 24, H = B.clientHeight - 16, cols = M <= 5 ? M : 5, rows = Math.ceil(M / cols);
      B.style.setProperty("--bw", Math.max(40, Math.min(W / cols - 12, (H / rows - 34) / 1.35, 170)) + "px"); };
    const add = () => { k++; const v = k * N, el = document.createElement("div"); el.className = "bunch in"; el.innerHTML = ART.bunch(N, k) + `<span class="btag">${v}</span>`; B.appendChild(el);
      tot.textContent = v; badge.classList.remove("bump"); void badge.offsetWidth; badge.classList.add("bump"); FX.up(); say(String(v)); };
    const step = () => {
      if (k >= M) { G.prompt(`You counted to ${M * N}!`, ""); B.querySelectorAll(".bunch").forEach((b, i) => S.later(() => b.classList.add("dance"), i * 120)); say(`${seqText(N, M)}! You counted by ${N}s!`); sparkle(badge, 24);
        return S.later(() => G.done() ? G.finish() : G.start(), 3500 + M * 650); }
      const gap = k >= 2 && (t.lv >= 3 || (k - 2) % 2 === 0);
      if (!gap) { G.prompt("", ""); add(); FX.tick(); return S.later(step, 1500); }
      G.prompt("What comes next?", `${k * N}. What comes next?`);
      G.ask((k + 1) * N, () => { G.prompt("", ""); add(); S.later(() => G.done() && k < M ? G.finish() : step(), 1500); });
    };
    G.start = () => { k = 0; M = t.lv <= 2 ? 5 : 10;
      G.render("sc-sky", `${ART.clouds()}<div class="cbadge"><small>Total</small><b>0</b></div><div class="cq"></div><div class="bunches"></div>`);
      B = G.sc.querySelector(".bunches"); badge = G.sc.querySelector(".cbadge"); tot = badge.querySelector("b"); G.onLayout(layout);
      G.prompt(`Let's count by ${N}s!`); S.later(step, 2000); };
    G.start();
  }

  /* ---------- 2. Pop in order: balloons with numbers, pop them in counting order ---------- */
  function popOrder(opts){
    const G = setup(opts, "pop", `Pop by ${opts.by}s`), { S, t, N } = G; let next = N, top = N, strip, els = [], missed = false, hintT = null;
    const slots = n => { const W = G.sc.clientWidth, H = G.sc.clientHeight - 70; let cols = 1, pw = 0;
      for (let c = 1; c <= n; c++) { const rows = Math.ceil(n / c), w = Math.min(W / c * 0.66, (H / rows) * 0.7 / 1.5, 180); if (w > pw + 2) { pw = w; cols = c; } }
      pw = Math.max(60, pw); const rows = Math.ceil(n / cols); G.sc.style.setProperty("--pw", pw + "px");
      return Array.from({ length: n }, (_, i) => { const c = i % cols, r = Math.floor(i / cols); const x = ((c + 0.5) / cols) * W - pw / 2 + (Math.random() * 16 - 8), y = 60 + ((r + 0.5) / rows) * H - pw * 0.75 + (Math.random() * 14 - 7);
        return [Math.max(4, Math.min(W - pw - 4, x)), Math.max(58, Math.min(G.sc.clientHeight - pw * 1.5 - 16, y))]; }); };
    let pos = [], nSlots = 0;
    const place = () => { const want = Math.max(count(), els.length); if (want !== nSlots) { nSlots = want; pos = slots(want); const order = shuffle([...Array(want).keys()]); els.forEach((e, i) => e.dataset.slot = order[i]); }
      else pos = slots(nSlots);
      const used = new Set(els.map(e => e.dataset.slot).filter(x => x !== undefined && x !== ""));
      els.forEach(e => { if (e.dataset.slot === undefined || e.dataset.slot === "") { const free = shuffle([...Array(nSlots).keys()].filter(k => !used.has(String(k)))); e.dataset.slot = free[0]; used.add(String(free[0])); }
        const q = pos[+e.dataset.slot]; e.style.left = q[0] + "px"; e.style.top = q[1] + "px"; }); };
    const count = () => t.lv <= 1 ? 1 : Math.min(t.lv + 1, 6);
    const fill = () => { const want = count(); while (els.length < want && top <= G.max()) { const v = top; top += N; const b = document.createElement("button"); b.type = "button"; b.className = "pbal rise"; b.dataset.v = v; b.setAttribute("aria-label", String(v));
        b.style.animationDelay = `0s, ${Math.random() * 2}s`; b.innerHTML = ART.balloon(COLS[rnd(COLS.length)], v); b.onclick = () => tap(b); G.sc.appendChild(b); els.push(b); } place(); };
    const ask = () => { missed = false; clearTimeout(hintT);
      G.prompt(t.lv <= 2 ? `Pop ${next}` : next === N ? `Count by ${N}s. Pop the first one` : `What comes after ${next - N}?`, t.lv <= 2 ? `Pop ${next}` : next === N ? `Count by ${N}s. Pop the first number.` : `What comes after ${next - N}?`);
      hintT = S.later(() => { const r = els.find(e => +e.dataset.v === next); r && r.classList.add("hint"); }, t.lv === 1 ? 2200 : 5500); };
    const tap = b => { const v = +b.dataset.v;
      if (v !== next) { missed = true; b.classList.remove("wig"); void b.offsetWidth; b.classList.add("wig"); const r = els.find(e => +e.dataset.v === next); r && r.classList.add("hint"); S.later(() => say(t.lv <= 2 ? `Pop ${next}` : `What comes after ${next - N}?`), 300); return; }
      clearTimeout(hintT); b.classList.add("popped"); FX.pop(); sparkle(b, 16); say(String(v)); t.result(missed); els = els.filter(e => e !== b); S.later(() => b.remove(), 320);
      const s = document.createElement("span"); s.textContent = v; strip.appendChild(s); next += N;
      if (next > G.max()) { G.prompt(`You popped to ${v}!`, ""); S.later(() => say(`${seqText(N, v / N)}! Brilliant popping!`), 700); return S.later(() => G.done() ? G.finish() : G.start(), 3000 + (v / N) * 600); }
      if (G.done()) return S.later(() => G.finish(), 1200);
      S.later(() => { fill(); ask(); }, 650); };
    G.start = () => { next = N; top = N; els = []; nSlots = 0;
      G.render("sc-sky", `${ART.clouds()}${ART.sun()}<div class="cq"></div><div class="cstrip"></div>`, false); strip = G.sc.querySelector(".cstrip");
      G.onLayout(place); fill(); ask(); };
    G.start();
  }

  /* ---------- 3. Ducks in rows: rows of ducks swim in, count the rows, then How many ducks? ---------- */
  function ducks(opts){
    const G = setup(opts, "ducks", `Ducks in ${opts.by}s`), { S, t, N } = G; let R = 2, rowsEl;
    const layout = () => { if (!rowsEl) return; const W = rowsEl.clientWidth - 80, H = rowsEl.clientHeight; let best = { dw: 0, cols: N };
      for (const cols of [N, Math.ceil(N / 2), Math.ceil(N / 3)]) { const lines = Math.ceil(N / cols), dw = Math.min(W / cols - 2, (H / (R * lines)) * 1.1 - 4, 110); if (dw > best.dw + 4) best = { dw, cols }; }
      rowsEl.style.setProperty("--dw", Math.max(22, best.dw) + "px"); rowsEl.style.setProperty("--dc", best.cols); };
    const q = () => {
      const maxR = Math.max(2, Math.min(t.lv <= 2 ? 3 : t.lv <= 4 ? 5 : 7, Math.floor(144 / N))); R = 2 + rnd(maxR - 1);
      G.render("sc-pond", `${ART.clouds()}${ART.reeds("l")}${ART.reeds("r")}<div class="cq"></div><div class="crows"></div>`); rowsEl = G.sc.querySelector(".crows"); G.onLayout(layout);
      const talk = t.lv <= 3; G.prompt("Here come the ducks!");
      for (let r = 1; r <= R; r++) S.later(() => { const row = document.createElement("div"); row.className = "crow";
        row.innerHTML = `<div class="dgrp">${Array.from({ length: N }, (_, i) => `<div class="dk" style="animation-delay:${i * 60}ms, ${Math.random() * 2}s">${ART.duck()}</div>`).join("")}</div><span class="rtag">${talk ? r * N : "?"}</span>`;
        rowsEl.appendChild(row); FX.quack(); if (talk) S.later(() => say(String(r * N)), 500); }, 1400 + r * 1700);
      S.later(() => { G.prompt("How many ducks?"); G.ask(R * N, () => {
        rowsEl.querySelectorAll(".rtag").forEach((x, i) => { x.textContent = (i + 1) * N; }); rowsEl.querySelectorAll(".crow").forEach((x, i) => S.later(() => x.classList.add("hop"), i * 150));
        FX.quack(); G.prompt(`${R} rows of ${N} = ${R * N}`, ""); say(`${R} rows of ${N}. That makes ${R * N}!`);
        S.later(() => G.done() ? G.finish() : q(), 4200); }); }, 1400 + R * 1700 + 1400);
    };
    G.start = q; q();
  }

  /* ---------- 4. Missing number train ---------- */
  function train(opts){
    const G = setup(opts, "train", `Train in ${opts.by}s`), { S, t, N } = G; let tr, Kc = 4;
    const layout = () => { if (!tr) return; const W = G.sc.clientWidth - 20, H = G.sc.clientHeight, cw = Math.max(48, Math.min(W / (Kc + 1.35), H * 0.42, 170)); tr.style.setProperty("--cw", cw + "px");
      const tip = G.sc.querySelector(".ctip"); if (tip) tip.hidden = !(cw < 80 && H > W); };
    const q = () => {
      Kc = t.lv <= 2 ? 4 : t.lv <= 4 ? 5 : 6; const topMult = Math.max(Kc, t.lv <= 2 ? 6 : 12), start = 1 + rnd(topMult - Kc + 1), vals = Array.from({ length: Kc }, (_, i) => (start + i) * N);
      const miss = t.lv <= 2 ? Kc - 1 : t.lv <= 4 ? 1 + rnd(Kc - 1) : rnd(Kc), cols = shuffle(COLS);
      G.render("sc-meadow", `${ART.clouds()}${ART.sun()}${ART.hills()}<div class="ctrack"></div><div class="cq"></div><div class="ctip" hidden>📱↻ Turn sideways for a bigger train</div>
        <div class="ctrain in moving">${vals.map((v, i) => `<div class="car" data-i="${i}">${ART.carriage(cols[i % cols.length], i === miss ? "?" : v)}</div>`).join("")}<div class="eng" style="position:relative">${ART.engine()}<div class="csmoke"><i></i><i></i><i></i></div></div></div>`);
      tr = G.sc.querySelector(".ctrain"); G.onLayout(layout);
      for (let i = 0; i < 8; i++) S.later(FX.chug, i * 240);
      S.later(() => { tr.classList.remove("moving"); G.prompt("Which number is missing?"); G.ask(vals[miss], () => {
        const txt = tr.querySelector(`.car[data-i="${miss}"] .ctn`); txt.textContent = vals[miss]; txt.setAttribute("fill", "#2b8a3e"); txt.classList.add("fill");
        FX.whistle(); G.prompt(vals.join(", "), ""); say(vals.join(", ") + "!");
        S.later(() => { tr.classList.remove("in"); tr.classList.add("out", "moving"); for (let i = 0; i < 6; i++) S.later(FX.chug, i * 220); }, 2600);
        S.later(() => G.done() ? G.finish() : q(), 4500); }); }, 2100);
    };
    G.start = q; q();
  }

  /* ---------- 5. Frog hops along the lily pads ---------- */
  function frog(opts){
    const G = setup(opts, "frog", `Frog hops ${opts.by}s`), { S, t, N } = G; let p = 0, path, fr;
    const spots = () => [...path.children];
    const put = (el, anim) => { const r = el.getBoundingClientRect(), s = G.sc.getBoundingClientRect(), fw = fr.offsetWidth;
      if (!anim) fr.style.transition = "none"; fr.style.left = (r.left - s.left + r.width / 2 - fw / 2) + "px"; fr.style.top = (r.top - s.top - fw * 0.55) + "px"; if (anim) { fr.classList.remove("jump"); void fr.offsetWidth; fr.classList.add("jump"); } else requestAnimationFrame(() => requestAnimationFrame(() => { fr.style.transition = ""; })); };
    const layout = () => { if (!path) return; const W = G.sc.clientWidth - 20, n = N <= 6 ? N + 1 : 2, stones = N <= 6 ? 0 : N - 1, units = n + stones * 0.55;
      const pdw = Math.max(34, Math.min(W / units - 6, G.sc.clientHeight * 0.32, 150)); G.sc.style.setProperty("--pdw", pdw + "px"); G.sc.style.setProperty("--fw", (pdw * 0.8) + "px"); S.later(() => put(spots()[0]), 30); };
    const q = () => {
      const lbl = t.lv <= 3; const inner = N <= 6 ? Array.from({ length: N + 1 }, (_, i) => `<div class="pad" data-i="${i}">${ART.pad(i === 0 ? p : i === N ? "?" : lbl ? p + i : undefined)}</div>`).join("")
        : `<div class="pad" data-i="0">${ART.pad(p)}</div>${Array.from({ length: N - 1 }, (_, i) => `<div class="st" data-i="${i + 1}">${ART.stone()}</div>`).join("")}<div class="pad" data-i="${N}">${ART.pad("?")}</div>`;
      G.render("sc-river", `${ART.clouds()}${ART.reeds("l")}${ART.reeds("r")}<div class="cq"></div><div class="cpath">${inner}</div><div class="cfrog">${ART.frog()}</div>`);
      path = G.sc.querySelector(".cpath"); fr = G.sc.querySelector(".cfrog"); G.onLayout(layout);
      G.prompt(`Hop ${N}! Where will it land?`, p === 0 ? `The frog hops ${N}. Where will it land?` : `The frog is on ${p}. It hops ${N}. Where will it land?`);
      S.later(() => G.ask(p + N, () => { const sp = spots(); let i = 1;
        const hop = () => { put(sp[i], true); FX.boing(); if (N <= 6 && i < N) say(String(p + i)); i++;
          if (i <= N) S.later(hop, N <= 6 ? 700 : 380);
          else S.later(() => { const end = sp[N]; end.innerHTML = ART.pad(p + N); end.classList.add("land"); sparkle(end, 14); say(`${p + N}!`); p += N;
            if (p >= G.max()) { G.prompt(`The frog made it to ${p}!`, ""); S.later(() => say(`${seqText(N, p / N)}! Hop hop hooray!`), 900); S.later(() => { p = 0; G.done() ? G.finish() : q(); }, 3500 + (p / N) * 600); }
            else S.later(() => G.done() ? G.finish() : q(), 1800); }, 400); };
        hop(); }), 300);
    };
    G.start = () => { p = 0; q(); }; G.start();
  }

  /* ---------- 6. Number grid: tap each number in the count and watch the pattern appear ---------- */
  function grid(opts){
    const G = setup(opts, "grid", `Number grid by ${opts.by}s`), { S, t, N } = G; let next = N, missed = false, hintT, gEl, lit = 0;
    const layout = () => { if (!gEl) return; const sz = Math.min(G.sc.clientWidth, G.sc.clientHeight - 60) - 24; gEl.style.setProperty("--gt", Math.max(22, Math.floor((sz - 9 * 5) / 10)) + "px"); };
    const ask = () => { missed = false; clearTimeout(hintT); const txt = t.lv <= 2 ? `Tap ${next}` : next === N ? `Count by ${N}s. Tap the first number` : `What comes after ${next - N}?`;
      G.prompt(txt); hintT = S.later(() => gEl.querySelector(`[data-v="${next}"]`)?.classList.add("hint"), t.lv === 1 ? 1800 : 6000); };
    G.start = () => { next = N; lit = 0;
      G.render("sc-grid", `<div class="cq"></div><div class="cgridw" style="top:clamp(50px,10vmin,90px)"><div class="cgrid">${Array.from({ length: 100 }, (_, i) => `<button type="button" class="cgt" data-v="${i + 1}" aria-label="${i + 1}">${i + 1}</button>`).join("")}</div></div>`, false);
      gEl = G.sc.querySelector(".cgrid"); G.onLayout(layout);
      gEl.querySelectorAll(".cgt").forEach(b => b.onclick = () => { const v = +b.dataset.v; if (b.classList.contains("lit")) return;
        if (v !== next) { missed = true; b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); gEl.querySelector(`[data-v="${next}"]`).classList.add("hint"); return; }
        clearTimeout(hintT); b.classList.remove("hint"); b.classList.add("lit"); const c = PAL[COLS[lit % COLS.length]]; b.style.background = `linear-gradient(${c[0]},${c[1]} 60%,${c[2]})`; lit++;
        K.chime(); sparkle(b, 8); say(String(v)); t.result(missed); next += N;
        if (next > 100) { G.prompt("Look at the pattern!", ""); const all = [...gEl.querySelectorAll(".lit")]; all.forEach((x, i) => S.later(() => x.classList.add("shine"), 400 + i * 120));
          S.later(() => say(all.length <= 20 ? `${all.map(x => x.dataset.v).join(", ")}! Look at the pattern!` : "Look at the pattern you made!"), 500);
          return S.later(() => G.done() ? G.finish() : G.start(), 3500 + Math.min(all.length, 20) * 550); }
        if (G.done()) return S.later(() => G.finish(), 1200);
        S.later(ask, 600); });
      ask(); };
    G.start();
  }

  P.register("countalong", { label: "Count-along", icon: "🎈", blurb: "Count by 2s, 3s, 5s… then fill the gaps", run: countAlong });
  P.register("pop", { label: "Pop in order", icon: "💥", blurb: "Pop the balloons in counting order", run: popOrder });
  P.register("ducks", { label: "Ducks in rows", icon: "🦆", blurb: "Rows of ducks: how many altogether?", run: ducks });
  P.register("train", { label: "Missing number train", icon: "🚂", blurb: "Which number is missing from the train?", run: train });
  P.register("frog", { label: "Frog hops", icon: "🐸", blurb: "Where will the frog land?", run: frog });
  P.register("grid", { label: "Number grid", icon: "🔢", blurb: "Tap each number and see the pattern", run: grid });
})();
