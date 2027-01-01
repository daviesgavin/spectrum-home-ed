/* Spectrum Home Ed: natural voice for the games.
   Every fixed phrase the games say is a recorded clip (app/voice/*.mp3, Piper "cori" voice, public-domain training audio).
   Clips are joined smoothly with Web Audio. Text a parent writes (story pages, photo names, their own routines)
   falls back to the best voice on the device, with numbers like "2s" read as "twos". */
(function () {
  const SP = window.SHE_SPEECH; if (!SP) return;
  const BASE = (document.currentScript && document.currentScript.src ? document.currentScript.src.replace(/[^/]*$/, "") : "") + "voice/";
  let manifest = null, manifestP = null, ctx = null, gen = 0, sources = [], maxLen = 7;
  const buffers = new Map();
  const loadManifest = () => manifestP || (manifestP = fetch(BASE + "manifest.json").then(r => r.ok ? r.json() : {}).then(m => { manifest = m; maxLen = Math.max(1, ...Object.keys(m).map(k => k.split(" ").length)); return m; }).catch(() => (manifest = {})));
  const getCtx = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } return ctx; };
  /* iPad silent switch: ask for "playback" audio (like a video app) so the games still talk in silent mode */
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}
  let tagDone = false; const SILENT = "data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMQAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAADAAABZwAMjIyMjIyMjJFRUVFRUVFRVhYWFhYWFhYampqampqampqfX19fX19fX2QkJCQkJCQkKKioqKioqKiorW1tbW1tbW1yMjIyMjIyMja2tra2tra2trt7e3t7e3t7f//////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDNwAAAAAAAAWcHqGxZwAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=";
  const unlock = () => { const c = getCtx(); if (c && c.state === "suspended") c.resume().catch(() => {});
    if (!tagDone) { tagDone = true; try { const a = new Audio(SILENT); a.setAttribute("playsinline", ""); a.volume = 0.01; const p = a.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} } };
  ["pointerdown", "touchend", "keydown"].forEach(ev => addEventListener(ev, unlock, { passive: true }));
  /* if this device can't load or decode the clips quickly, switch to the device voice for the session */
  let broken = false; const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms))]);
  const decode = (c, ab) => within(new Promise((ok, no) => { try { const p = c.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); } catch (e) { no(e); } }), 2500);
  const buffer = key => { if (buffers.has(key)) return buffers.get(key); const h = manifest && manifest[key]; if (!h) return Promise.resolve(null);
    const c = getCtx(); if (!c) return Promise.resolve(null);
    const p = within(fetch(BASE + h + ".mp3"), 6000).then(r => { if (!r.ok) throw new Error("clip"); return r.arrayBuffer(); }).then(ab => decode(c, ab))
      .catch(e => { buffers.delete(key); if (e && /slow|decod|Encoding/i.test(String(e.message || e.name || e))) broken = true; return null; });
    buffers.set(key, p); return p; };

  /* split a segment into recorded phrases, longest match first; null if any word has no recording */
  function tokens(seg) { const w = SP.key(seg).split(" ").filter(Boolean), out = []; let i = 0;
    while (i < w.length) { let hit = null; for (let n = Math.min(maxLen, w.length - i); n >= 1; n--) { const k = w.slice(i, i + n).join(" "); if (manifest[k]) { hit = k; i += n; break; } } if (!hit) return null; out.push(hit); }
    return out; }

  /* device voice fallback: choose the most natural voice available */
  let dv = null;
  const rank = v => { const n = (v.name + " " + (v.voiceURI || "")).toLowerCase(); let s = 0;
    if (/^en-au/i.test(v.lang)) s += 30; else if (/^en-(gb|nz|ie)/i.test(v.lang)) s += 22; else if (/^en/i.test(v.lang)) s += 10; else return -1;
    if (/premium|enhanced|natural|neural|online/.test(n)) s += 40; if (/google/.test(n)) s += 20; if (/siri/.test(n)) s += 35;
    if (/karen|lee|catherine|matilda|serena|daniel|kate|sonia|libby|natasha|william/.test(n)) s += 12;
    if (/espeak|compact|fred|albert|zarvox|trinoids|whisper|bad news|bells|boing|bubbles|cellos|jester|organ|superstar|wobble|junior|ralph|kathy|bahh|deranged|hysterical/.test(n)) s -= 60;
    if (v.localService === false) s += 5; return s; };
  const pick = () => { try { const vs = speechSynthesis.getVoices(); dv = vs.map(v => [rank(v), v]).filter(x => x[0] >= 0).sort((a, b) => b[0] - a[0])[0]?.[1] || null; } catch (e) {} };
  if ("speechSynthesis" in window) { pick(); try { speechSynthesis.addEventListener("voiceschanged", pick); } catch (e) {} }
  const device = (text, myGen) => new Promise(done => { try { if (myGen !== gen) return done(); const u = new SpeechSynthesisUtterance(text); u.lang = dv ? dv.lang : "en-AU"; if (dv) u.voice = dv;
    u.rate = 0.95; u.pitch = 1.05; let fin = false; const end = () => { if (!fin) { fin = true; done(); } }; u.onend = end; u.onerror = end; setTimeout(end, 800 + text.length * 110); speechSynthesis.speak(u); } catch (e) { done(); } });

  function stop() { gen++; sources.forEach(s => { try { s.stop(); } catch (e) {} }); sources = []; try { speechSynthesis.cancel(); } catch (e) {} }

  async function say(text) {
    stop(); const myGen = gen; const segs = SP.segments(text); if (!segs.length) return;
    await loadManifest(); if (myGen !== gen) return;
    const plan = segs.map(s => ({ text: s, toks: tokens(s), pause: /,$/.test(s) ? 0.16 : 0.24 }));
    const c = getCtx();
    if (!c || broken || !plan.some(p => p.toks)) { for (const p of plan) { await device(p.text, myGen); if (myGen !== gen) return; } return; }
    unlock();
    for (let i = 0; i < plan.length; i++) {
      const p = plan[i]; if (myGen !== gen) return;
      if (!p.toks) { await device(p.text, myGen); continue; }
      const bufs = await Promise.all(p.toks.map(buffer)); if (myGen !== gen) return;
      if (bufs.some(b => !b)) { await device(p.text, myGen); continue; }
      let t = c.currentTime + 0.03;
      for (const b of bufs) { const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 1; s.buffer = b; s.connect(g).connect(c.destination); s.start(t); sources.push(s); t += b.duration + 0.015; }
      await new Promise(r => setTimeout(r, Math.max(0, (t - c.currentTime + p.pause) * 1000)));
    }
  }
  /* warm up: fetch the clips a game is about to need */
  async function preload(texts) { await loadManifest(); const keys = new Set(); (texts || []).forEach(t => SP.segments(t).forEach(s => (tokens(s) || []).forEach(k => keys.add(k))));
    const list = [...keys]; for (let i = 0; i < list.length; i += 6) await Promise.all(list.slice(i, i + 6).map(buffer)); }
  window.SHE_VOICE = { say, stop, preload, ready: loadManifest, ctx: getCtx, get usingClips(){ return !broken && !!getCtx(); }, covered: t => { if (!manifest) return null; return SP.segments(t).every(s => tokens(s)); } };
})();
