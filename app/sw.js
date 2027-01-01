// Spectrum Home Ed app: network first, so families always get the latest version,
// with a cached copy of the app shell for when the connection drops.
const CACHE = "she-app-v44";
const SHELL = ["./", "./index.html", "./state-guides.js", "./support.js", "./speech-words.js", "./speech-text.js", "./voice.js", "./play.js", "./count.js", "./planner-data.js", "./config.js", "./manifest.json", "./icon-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("she-app-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return; // never touch Supabase, Stripe or fonts
  e.respondWith(fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then(m => m || (r.mode === "navigate" ? caches.match("./index.html") : Response.error()))));
});
