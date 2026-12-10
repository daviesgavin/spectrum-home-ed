/* Spectrum Talk: ready-made phrase sets, shared by the board and the Spectrum Home Ed app.
   Each phrase: [group, emoji, words]. Groups: core, go, food, watch, feel, play. */
window.SHE_BOARD_SETS = (() => {
  const sets = [
    { id: "core", name: "Core words", blurb: "The small, powerful words used all day long. A good start for children learning to use a board or AAC device.", p: [
      ["core","👉","I want"],["core","➕","more"],["core","✋","stop"],["core","🟢","go"],["core","🙋","help"],["core","✅","finished"],["core","👍","yes"],["core","👎","no"],
      ["core","❤️","I like it"],["core","🚫","I don't like it"],["core","👀","look"],["core","🙂","my turn"],["core","🫵","your turn"],["core","🔁","again"],["core","📂","open"],
      ["core","🍽️","eat"],["core","🥤","drink"],["core","🧸","play"],["core","⬆️","up"],["core","⬇️","down"],["core","📥","in"],["core","📤","out"],["core","❓","where?"],["core","🤔","what's that?"]] },
    { id: "snack", name: "Snack time", blurb: "Requesting and choosing at snack and meal times.", p: [
      ["food","🥤","I want a drink"],["food","➕","More please"],["food","✅","I'm finished"],["food","🍪","Can I have a biscuit?"],["food","🫙","Open it please"],["food","🍎","I want some fruit"],["food","😋","Yummy!"],["food","🙅","No thank you"]] },
    { id: "feel", name: "Feelings and help", blurb: "Telling someone how they feel or what they need.", p: [
      ["feel","⏸️","I need a break"],["feel","😀","I'm happy"],["feel","😢","I'm sad"],["feel","😠","I'm angry"],["feel","🔊","It's too loud"],["feel","🙋","Help me please"],["feel","🥱","I'm tired"],["feel","🤕","It hurts"],["feel","🤗","I need a hug"],["feel","🚽","I need the toilet"]] },
    { id: "play", name: "Play and people", blurb: "Turn-taking, joining in and greetings.", p: [
      ["play","👋","Hello!"],["play","👋","Goodbye!"],["play","🙂","My turn"],["play","🫵","Your turn"],["play","🧸","Play with me"],["play","🌳","Let's go outside"],["play","👀","Watch me!"],["play","🎉","I did it!"]] }
  ];
  const enc = o => { const b = new TextEncoder().encode(JSON.stringify(o)); let t = ""; b.forEach(x => t += String.fromCharCode(x)); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const link = (phrases, from, base) => (base || "https://spectrumhomeed.com/board/") + "#add=" + enc({ f: String(from || "").slice(0, 60), p: phrases.slice(0, 60) });
  return { sets, link, enc };
})();
