// Builds the list of phrases to record: node tools/voice-phrases.js > tools/voice-phrases.json
const S = require("../app/speech-text.js");
global.window = globalThis; require("../app/play.js"); const P = window.SHE_PLAY;
const out = new Map(); const add = (text) => { const k = S.key(text); if (k && !out.has(k)) out.set(k, S.spoken(text)); };
for (let n = 0; n <= 150; n++) add(S.words(n));
["Yes!", "You got it!", "Great finding!", "Awesome!", "Well done!", "Brilliant!", "Same!", "Find the same.", "How many?", "What comes first?", "What comes next?", "All done!", "Great playing!",
 "Here come the ducks!", "How many ducks?", "rows of", "Which number is missing?", "The frog hops", "The frog is on", "It hops", "Where will it land?", "Hop hop hooray!",
 "Look at the pattern!", "Look at the pattern you made!", "You did it!", "First,", "Then,", "Last,", "Pop", "Tap", "What comes after", "Brilliant popping!", "Pop the first number.",
 "Tap the first number.", "The end!", "That makes"].forEach(add);
for (let n = 1; n <= 12; n++) [`Let's count by ${n}s!`, `You counted by ${n}s!`, `Great counting by ${n}s!`, `Count by ${n}s.`, `The frog hops ${n}.`, `It hops ${n}.`].forEach(add);
for (let r = 2; r <= 8; r++) for (let n = 1; n <= 12; n++) add(`${r} rows of ${n}.`);
for (const T of Object.values(P.TOPICS)) for (const [w] of T.items) { add(`Find ${T.art}${w}.`); add(`That's ${T.art}${w}!`); }
for (const R of P.ROUTINES) { add(R.title + "."); for (const [, l] of R.steps) add(l + "."); }
console.log(JSON.stringify([...out].map(([key, text]) => ({ key, text })), null, 0));
