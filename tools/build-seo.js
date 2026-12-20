// Builds crawlable state pages, sitemap.xml and robots.txt from app/state-guides.js and app/support.js.
// Run: node tools/build-seo.js   (re-run after changing a state guide or support entry)
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
global.window = {};
require(path.join(root, "app/state-guides.js"));
require(path.join(root, "app/support.js"));
const G = window.SHE_GUIDES, S = window.SHE_BENEFITS;
const SITE = "https://spectrumhomeed.com";
const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ORDER = ["WA", "NSW", "VIC", "QLD", "SA", "TAS", "ACT", "NT"];
const META = {
  WA: { slug: "wa", term: "home schooling", doc: "education program", curr: "WA Curriculum" },
  NSW: { slug: "nsw", term: "home schooling", doc: "education plan", curr: "NESA syllabuses" },
  VIC: { slug: "vic", term: "home schooling", doc: "learning plan", curr: "Victorian Curriculum" },
  QLD: { slug: "qld", term: "home education", doc: "summary of the educational program", curr: "Australian Curriculum" },
  SA: { slug: "sa", term: "home education", doc: "learning program", curr: "Australian Curriculum" },
  TAS: { slug: "tas", term: "home education", doc: "Home Education Program (HEP)", curr: "the Registrar's Standards" },
  ACT: { slug: "act", term: "home education", doc: "Statement of Intent", curr: "Australian Curriculum (optional)" },
  NT: { slug: "nt", term: "home education", doc: "home education program", curr: "Australian Curriculum" }
};
const today = new Date().toISOString().slice(0, 10);
const nav = k => ORDER.map(x => x === k ? `<b>${x}</b>` : `<a href="../${META[x].slug}/">${x}</a>`).join(" · ");
const item = x => `<li><b>${esc(x.title)}</b>${x.amount ? ` (${esc(x.amount)})` : ""}: ${esc(x.who || x.how)}${x.extra ? " " + esc(x.extra) : ""}${x.phone ? ` Phone ${esc(x.phone)}.` : ""} <a href="${esc(x.link)}" rel="noopener">Official page</a></li>`;

for (const k of ORDER) {
  const g = G[k], m = META[k], name = g.name;
  const title = `${m.term[0].toUpperCase() + m.term.slice(1)} in ${name} for autistic and disabled children | Spectrum Home Ed`;
  const desc = `How ${m.term} works in ${name} for autistic, nonverbal and high-support children: registration steps with ${g.authority.split(",")[0]}, your ${m.doc}, deadlines, funding, Companion Card and support.`;
  const url = `${SITE}/home-education/${m.slug}/`;
  const steps = g.steps.map(s => `<li><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`).join("\n");
  const faq = [
    [`How do I register for ${m.term} in ${name}?`, g.overview],
    [`What document do I send in ${name}?`, `Your ${m.doc}. Spectrum Home Ed drafts it from your child's profile, and you check it and make it your own before sending.`],
    [`Can my autistic or nonverbal child be home educated in ${name}?`, `Yes. ${name} lets parents register to home educate, and programs can be adjusted to a child's needs, abilities and disability.`]
  ];
  const ld = [
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Spectrum Home Ed", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: `Home education in ${name}`, item: url }] },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }
  ];
  const html = `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../../icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Baloo+2:wght@600;800&display=swap">
<link rel="stylesheet" href="../../legal.css">
<style>.steps{padding-left:20px}.steps h3{margin-top:18px}.cta{display:inline-block;margin-top:16px;padding:14px 22px;border-radius:14px;background:var(--accent);color:#fff;font-weight:700;text-decoration:none}.states{margin-top:14px;font-size:15px}</style>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<header><div class="wrap nav">
  <a class="brand" href="../../"><span class="bars" aria-hidden="true"><i style="height:10px;background:var(--a1)"></i><i style="height:14px;background:var(--a2)"></i><i style="height:18px;background:var(--a3)"></i><i style="height:22px;background:var(--a4)"></i><i style="height:18px;background:var(--a5)"></i><i style="height:14px;background:var(--a6)"></i></span>Spectrum Home Ed</a>
  <a class="small" href="../../app/">Sign in</a>
</div></header>
<main class="wrap">
  <p class="states"><a href="../">All states</a> · Other states: ${nav(k)}</p>
  <h1>${esc(m.term[0].toUpperCase() + m.term.slice(1))} in ${esc(name)} for autistic and disabled children</h1>
  <p class="muted">Checked against official pages on ${esc(g.verified)}. Rules change, so always confirm with ${esc(g.authority.split(",")[0])}.</p>
  <div class="summary">
    <h2>The short version</h2>
    <p>${esc(g.overview)}</p>
    <ul>
      <li><b>Who registers you:</b> ${esc(g.authority)}</li>
      <li><b>What you send:</b> your ${esc(m.doc)}</li>
      <li><b>Curriculum:</b> ${esc(m.curr)}</li>
    </ul>
    <a class="cta" href="../../app/#/signup">Start free with Spectrum Home Ed</a>
  </div>
  ${g.caution ? `<p><b>Please note:</b> ${esc(g.caution)}</p>` : ""}
  <h2>Step by step</h2>
  <ol class="steps">
${steps}
  </ol>
  <h2>How Spectrum Home Ed helps in ${esc(name)}</h2>
  <ul>
    <li>A checklist of these steps with your own deadlines and reminders</li>
    <li>Your ${esc(m.doc)}, drafted from your child's profile</li>
    <li>Weekly lesson plans built around your child's interests, mapped to the ${esc(m.curr)}</li>
    <li>Photo and video evidence, learning time by area, and progress reports in the format ${esc(name)} looks for</li>
    <li>Spectrum Talk, a free phrase board for nonverbal children</li>
  </ul>
  <h2>Free entry for the person with your child</h2>
  <p>${esc(S.cardNote)}</p>
  <ul>${(S.cards[k] || []).map(item).join("")}</ul>
  <h2>Money and support in ${esc(name)}</h2>
  <ul>${(S.states[k] || []).map(item).join("")}</ul>
  <h2>Australia-wide payments and support</h2>
  <ul>${S.federal.map(item).join("")}</ul>
  <p class="muted">Amounts and rules change. Checked ${esc(S.checked)}. General information, not legal or financial advice.</p>
  <h2>Contacts and official sources</h2>
  <ul>${(g.contact || []).map(c => `<li><a href="${esc(c[1])}" rel="noopener">${esc(c[0])}</a></li>`).join("")}${(g.sources || []).map(s => `<li><a href="${esc(s[1])}" rel="noopener">${esc(s[0])}</a></li>`).join("")}</ul>
  <h2>Common questions</h2>
  ${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("\n  ")}
  <p><a class="cta" href="../../app/#/signup">Start free</a></p>
  <h2>Need a hand at home?</h2>
  <p>Families can search our free <a href="../../#carers">support worker directory</a> for respite, outings and help with home schooling, from support workers near you who understand autism. You make the final checks, including their Working with Children Check.</p>
</main>
<footer><div class="wrap"><a href="../../">Home</a> · <a href="../../terms.html">Terms of Use</a> · <a href="../../privacy.html">Privacy Policy</a> · <a href="../../app/#/help">Help</a> · <a href="mailto:hello@spectrumhomeed.com">Contact us</a></div></footer>
<script src="../../track.js" defer></script>
</body>
</html>
`;
  const dir = path.join(root, "home-education", m.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}
const urls = [["", "1.0"], ["home-education/", "0.9"], ["install/", "0.6"], ["example/", "0.8"], ["support-workers/", "0.8"], ...ORDER.map(k => [`home-education/${META[k].slug}/`, "0.8"]), ["board/", "0.7"], ["tools/", "0.7"], ["privacy.html", "0.3"], ["terms.html", "0.3"]];
fs.writeFileSync(path.join(root, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, p]) => `  <url><loc>${SITE}/${u}</loc><lastmod>${today}</lastmod><priority>${p}</priority></url>`).join("\n")}
</urlset>
`);
fs.writeFileSync(path.join(root, "robots.txt"), `User-agent: *
Allow: /
Disallow: /app/
Disallow: /supabase/
Disallow: /tools/

Sitemap: ${SITE}/sitemap.xml
`);
console.log("built", ORDER.length, "state pages, sitemap.xml, robots.txt");
