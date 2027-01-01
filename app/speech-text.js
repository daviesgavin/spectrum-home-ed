/* Spectrum Home Ed: how game text is turned into speech. Shared by the voice player in the app and the
   script that records the voice clips, so both agree on every phrase. "2s" is said "twos", "=" is "equals". */
(function (root) {
  const ONES = ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
  const TENS = ["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
  const PL = { one: "ones", two: "twos", three: "threes", four: "fours", five: "fives", six: "sixes", seven: "sevens", eight: "eights", nine: "nines", ten: "tens", eleven: "elevens", twelve: "twelves", twenty: "twenties" };
  function words(n) { n = Math.floor(n); if (n < 0) return "minus " + words(-n); if (n < 20) return ONES[n]; if (n < 100) return TENS[n / 10 | 0] + (n % 10 ? " " + ONES[n % 10] : "");
    if (n < 1000) { const h = ONES[n / 100 | 0] + " hundred", r = n % 100; return r ? h + " and " + words(r) : h; } return String(n); }
  function spoken(text) {
    return String(text || "")
      .replace(/\b(\d+)s\b/g, (m, d) => { const w = words(+d), last = w.split(" ").pop(); return w.replace(/\S+$/, PL[last] || last + "s"); })
      .replace(/\s*=\s*/g, " equals ").replace(/\s*×\s*/g, " times ")
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}★☆]/gu, "").replace(/\s+/g, " ").trim();
  }
  function key(seg) { return spoken(seg).toLowerCase().replace(/\d+/g, d => words(+d)).replace(/['’]/g, "").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim(); }
  function segments(text) { return spoken(text).split(/(?<=[.!?,;:])\s+|(?<=[.!?])(?=\S)/).map(s => s.trim()).filter(s => key(s)); }
  const api = { words, spoken, key, segments };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SHE_SPEECH = api;
})(typeof window !== "undefined" ? window : globalThis);
