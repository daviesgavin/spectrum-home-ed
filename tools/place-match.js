// Suburb matching: exact start, then a word inside the name, then close spellings ("Did you mean").
// places: [[name, postcode, state, lat, lng], ...]. Returns { items, fuzzy }.
function shePlaceMatch(P, raw, max, pref) {
  max = max || 8;
  if (pref === undefined) { try { var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    pref = { "Australia/Perth": "WA", "Australia/Sydney": "NSW", "Australia/Melbourne": "VIC", "Australia/Brisbane": "QLD", "Australia/Adelaide": "SA",
      "Australia/Hobart": "TAS", "Australia/Darwin": "NT", "Australia/Canberra": "ACT", "Australia/Lindeman": "QLD", "Australia/Broken_Hill": "NSW" }[tz] || ""; } catch (e) { pref = ""; } }
  var norm = function (s) { return String(s).toLowerCase().replace(/[’'`.]/g, "").replace(/[-/]/g, " ")
    .replace(/\bmount\b/g, "mt").replace(/\bsaint\b/g, "st").replace(/\bpoint\b/g, "pt").replace(/\bport\b/g, "port").replace(/\s+/g, " ").trim(); };
  var q = norm(raw); if (q.length < 2) return { items: [], fuzzy: false };
  if (!P._n) { P._n = P.map(function (p) { return norm(p[0]); });
    // delivery centres and PO box postcodes aren't suburbs people live in
    P._skip = P.map(function (p, k) { var pc = +p[1];
      return / (dc|bc|mc|gpo)$/.test(P._n[k]) || /\bgpo\b/.test(P._n[k]) || (pc >= 1000 && pc <= 1999) || (pc >= 8000 && pc <= 9999)
        || (pc >= 5800 && pc <= 5999) || (pc >= 6800 && pc <= 6999) || (pc >= 7800 && pc <= 7999) || (pc >= 900 && pc <= 999) || (pc >= 200 && pc <= 299); }); }
  var N = P._n, i, out = [];
  if (/^\d{3,4}$/.test(q)) { for (i = 0; i < P.length && out.length < 80; i++) if (P[i][1].indexOf(q) === 0) out.push(P[i]); return { items: out.slice(0, max), fuzzy: false }; }
  var S = P._skip, home = function (k) { return P[k][2] === pref ? 0 : 1; };
  var rank = function (a, b) { return (N[a] === q ? 0 : 1) - (N[b] === q ? 0 : 1) || home(a) - home(b) || N[a].length - N[b].length || N[a].localeCompare(N[b]); };
  var uniq = function (list) { var seen = {}, r = []; for (var j = 0; j < list.length && r.length < max; j++) { var k = list[j], key = N[k] + "|" + P[k][2]; if (!seen[key]) { seen[key] = 1; r.push(P[k]); } } return r; };
  var idx = [];
  for (i = 0; i < N.length; i++) if (!S[i] && N[i].indexOf(q) === 0) idx.push(i);
  idx.sort(rank);
  if (idx.length < max) { var more = [];
    for (i = 0; i < N.length; i++) if (!S[i] && N[i].indexOf(q) !== 0 && N[i].indexOf(" " + q) > 0) more.push(i);
    more.sort(rank); idx = idx.concat(more); }
  var homeHit = !pref || idx.some(function (k) { return P[k][2] === pref; });
  if (idx.length && (homeHit || q.length < 5)) return { items: uniq(idx), fuzzy: false };
  if (q.length < 3) return { items: uniq(idx), fuzzy: false };
  // Close spellings: Damerau-Levenshtein against the start of the name (allowing one letter more or less)
  var lim = q.length <= 4 ? 1 : 2, best = [];
  var dl = function (a, b, cap) { var m = a.length, n = b.length, d = [], r, c;
    if (Math.abs(m - n) > cap) return cap + 1;
    for (r = 0; r <= m; r++) { d[r] = [r]; } for (c = 0; c <= n; c++) d[0][c] = c;
    for (r = 1; r <= m; r++) { var lo = cap + 1;
      for (c = 1; c <= n; c++) { var cost = a[r - 1] === b[c - 1] ? 0 : 1;
        var v = Math.min(d[r - 1][c] + 1, d[r][c - 1] + 1, d[r - 1][c - 1] + cost);
        if (r > 1 && c > 1 && a[r - 1] === b[c - 2] && a[r - 2] === b[c - 1]) v = Math.min(v, d[r - 2][c - 2] + 1);
        d[r][c] = v; if (v < lo) lo = v; }
      if (lo > cap) return cap + 1; }
    return d[m][n]; };
  for (i = 0; i < N.length; i++) { if (S[i]) continue; var name = N[i], s = cap(name);
    function cap(nm) { var b = lim + 1, L = q.length, k;
      for (k = Math.max(1, L - 1); k <= L + 1; k++) { if (k > nm.length + 0) { if (k === nm.length + 1) break; }
        var part = nm.slice(0, k); var dd = dl(q, part, lim); if (dd < b) b = dd; }
      // also try each later word in the name ("rcoks" -> Quinns Rocks)
      var w = nm.split(" "); for (var j = 1; j < w.length; j++) { var dd2 = dl(q, w[j].slice(0, L), lim); if (dd2 < b) b = dd2; }
      return b; }
    if (s <= lim) best.push([s, i]); }
  best.sort(function (a, b) { return a[0] - b[0] || home(a[1]) - home(b[1]) || N[a[1]].length - N[b[1]].length || N[a[1]].localeCompare(N[b[1]]); });
  var fz = best.map(function (x) { return x[1]; });
  if (idx.length) { // exact matches exist, but none in the home state: show close home-state spellings first, then the exact ones
    var homeFz = fz.filter(function (k) { return P[k][2] === pref; });
    if (!homeFz.length) return { items: uniq(idx), fuzzy: false };
    return { items: uniq(homeFz.concat(idx)), fuzzy: true }; }
  return { items: uniq(fz), fuzzy: fz.length > 0 };
}
if (typeof module !== "undefined") module.exports = shePlaceMatch;
