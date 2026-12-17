#!/usr/bin/env python3
"""Build example/index.html from tools/example-plan.json (a real plan the app made, toileting lessons removed).
Run: python3 tools/build-example.py"""
import json, html, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = json.load(open(os.path.join(root, "tools", "example-plan.json")))
e = lambda s: html.escape(str(s or ""), quote=True)
hm = lambda m: (lambda m: f"{m//60}h{(' ' + str(m%60) + 'm') if m%60 else ''}" if m >= 60 else f"{m}m")(round(m))
cov = {a: 0 for a in p["areas"]}
for d in p["days"]:
    for l in d["lessons"]:
        a = [x for x in l.get("areas", []) if x in cov]
        for x in a: cov[x] += (l.get("minutes") or 0) / len(a)
cov_full = p.get("_coverage_full") or cov
tg = p.get("targets") or {}

def lesson(l):
    dl = ""
    for k, lab in [("goal", "Goal"), ("hook", "Hook"), ("materials", "You'll need")]:
        if l.get(k): dl += f"<dt>{lab}</dt><dd>{e(l[k])}</dd>"
    if l.get("steps"): dl += "<dt>Steps</dt><dd><ol>" + "".join(f"<li>{e(s)}</li>" for s in l["steps"]) + "</ol></dd>"
    for k, lab in [("communication", "Communication"), ("adjustments", "Adjustments"), ("evidence", "Evidence")]:
        if l.get(k): dl += f"<dt>{lab}</dt><dd>{e(l[k])}</dd>"
    return f"""<article class="lesson"><div class="lhead"><h4>{e(l['title'])}</h4><span class="chip">{e(l.get('minutes'))} min</span></div>
<div class="chips">{''.join(f'<span class="chip area">{e(a)}</span>' for a in l.get('areas', []))}</div><dl>{dl}</dl>
<div class="hpi" aria-hidden="true"><span>How did it go?</span><b>Full help</b><b>Prompted</b><b class="on">Independent</b><b>Skipped</b></div></article>"""

days = "".join(f"""<section class="day" id="d{i}" data-d="{i}"><h3>{e(d['day'])}</h3>
{f'<p class="reg"><b>Regulation:</b> {e(d["regulation"])}</p>' if d.get('regulation') else ''}{''.join(lesson(l) for l in d['lessons'])}</section>""" for i, d in enumerate(p["days"]))
tabs = "".join(f'<a href="#d{i}" data-day="{i}" role="tab" aria-selected="{str(i == 0).lower()}">{e(d["day"][:3])}</a>' for i, d in enumerate(p["days"]))
total = sum(len(d["lessons"]) for d in p["days"])
bars = "".join(f"""<div class="bar"><span>{e(a)}</span><div class="track"><i style="width:{min(100, round(100 * n / max(tg.get(a) or n or 1, 1)))}%"></i></div><b>{hm(n)}{f' <small>of {hm(tg[a])}</small>' if tg.get(a) else ''}</b></div>""" for a, n in cov_full.items())
goals = "".join(f"<li>{e(g)}</li>" for g in p.get("focus_goals", []))

page = f"""<!doctype html>
<html lang="en-AU"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>A real example week: home learning plan for a nonverbal autistic 10-year-old | Spectrum Home Ed</title>
<meta name="description" content="See a real weekly home learning plan Spectrum Home Ed made for Huey, a nonverbal autistic 10-year-old in WA: lessons built around McDonald's, Bunnings, Millionaire and his swing, mapped to the WA Curriculum.">
<link rel="canonical" href="https://spectrumhomeed.com/example/">
<link rel="icon" href="../icon.png"><link rel="apple-touch-icon" href="../icon.png">
<meta property="og:type" content="article"><meta property="og:url" content="https://spectrumhomeed.com/example/">
<meta property="og:title" content="A real week of lessons, made for Huey">
<meta property="og:description" content="The actual plan Spectrum Home Ed made for a nonverbal autistic 10-year-old, built around the things he loves. No sign-up needed to look.">
<meta property="og:image" content="https://spectrumhomeed.com/social/example-og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Baloo+2:wght@600;800&display=swap">
<style>
:root{{--bg:#f5f7f6;--surface:#fff;--ink:#16323a;--muted:#4e6870;--line:#d6e0df;--accent:#1f7a8c;--accent-ink:#fff;--a1:#f2a65a;--a2:#e7c95b;--a3:#7cc49a;--a4:#5fb3c9;--a5:#7f8fd6;--a6:#c487c9;--tint:#ddf0f5;--warm:#fdeedd;
--display:"Baloo 2","Trebuchet MS",system-ui,sans-serif;--body:"Atkinson Hyperlegible",system-ui,-apple-system,"Segoe UI",sans-serif}}
@media (prefers-color-scheme: dark){{:root{{--bg:#0f1c20;--surface:#162a30;--ink:#e6f0f0;--muted:#a3babd;--line:#28414a;--accent:#5cc3d6;--accent-ink:#0f1c20;--tint:#183139;--warm:#3a2a1a;color-scheme:dark}}}}
*{{box-sizing:border-box}}html{{scroll-padding-top:120px}}
body{{margin:0;background:var(--bg);color:var(--ink);font-family:var(--body);font-size:17px;line-height:1.55}}
.wrap{{max-width:880px;margin:0 auto;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}}
a{{color:var(--accent)}}h1,h2,h3,h4{{font-family:var(--display);line-height:1.12;margin:0;text-wrap:balance}}
h1{{font-size:clamp(34px,6vw,52px);font-weight:800}}h2{{font-size:clamp(26px,4vw,34px);font-weight:800}}h3{{font-size:28px;font-weight:800}}h4{{font-size:21px;font-weight:800}}
p{{margin:0}}.stack{{display:flex;flex-direction:column;gap:16px}}.muted{{color:var(--muted)}}.small{{font-size:15px}}
header{{position:sticky;top:0;z-index:10;background:var(--bg);border-bottom:1px solid var(--line)}}
.nav{{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-block:12px}}
.brand{{display:flex;align-items:center;gap:8px;font-family:var(--display);font-weight:800;font-size:19px;color:var(--ink);text-decoration:none;white-space:nowrap}}
.bars{{display:flex;align-items:flex-end;gap:3px;height:22px}}.bars i{{width:5px;border-radius:3px;display:block}}
.btn{{display:inline-block;padding:12px 20px;border-radius:14px;font-weight:700;text-decoration:none;border:2px solid var(--accent);font-size:16px}}
.btn.primary{{background:var(--accent);color:var(--accent-ink)}}.btn.ghost{{color:var(--accent)}}.btn.sm{{padding:7px 14px;font-size:15px;border-radius:12px;white-space:nowrap}}
.eyebrow{{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}}
.lead{{color:var(--muted);font-size:19px}}
.card{{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:22px}}
.note{{background:var(--warm);border-radius:14px;padding:14px 16px;font-size:15px}}
.why{{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}}
.why div{{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px 16px;font-size:15px}}.why b{{display:block;font-size:16px}}
ul.goals{{margin:0;padding-left:22px;display:flex;flex-direction:column;gap:6px}}
.bar{{display:grid;grid-template-columns:minmax(120px,190px) 1fr auto;gap:10px;align-items:center;font-size:15px}}
.track{{height:10px;background:var(--line);border-radius:6px;overflow:hidden}}.track i{{display:block;height:100%;background:var(--a3);border-radius:6px}}
.bar small{{color:var(--muted);font-weight:400}}
.tabs{{position:sticky;top:61px;z-index:5;background:var(--bg);display:flex;gap:8px;padding:10px 0;overflow-x:auto}}
.tabs a{{flex:1;text-align:center;padding:9px 12px;border-radius:12px;border:2px solid var(--line);font-weight:800;text-decoration:none;color:var(--ink);min-width:58px}}
.tabs a[aria-selected=true]{{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}}
.day{{display:flex;flex-direction:column;gap:14px;padding-top:8px}}
.js .day:not(.show){{display:none}}
.reg{{background:var(--tint);border-radius:14px;padding:12px 16px;font-size:15px}}
.lesson{{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:18px 20px;display:flex;flex-direction:column;gap:10px}}
.lhead{{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}}
.chips{{display:flex;flex-wrap:wrap;gap:6px}}.chip{{font-size:13px;font-weight:700;padding:3px 10px;border-radius:999px;background:var(--tint);white-space:nowrap}}
dl{{margin:0;display:grid;grid-template-columns:130px 1fr;gap:6px 14px;font-size:16px}}dt{{font-weight:700;color:var(--muted)}}dd{{margin:0}}dd ol{{margin:0;padding-left:20px}}
@media (max-width:560px){{dl{{grid-template-columns:1fr;gap:2px}}dd{{margin-bottom:8px}}.bar{{grid-template-columns:1fr auto}}.bar .track{{grid-column:1/-1;grid-row:2}}}}
.hpi{{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:14px;color:var(--muted)}}.hpi b{{border:1px solid var(--line);border-radius:10px;padding:4px 10px;font-weight:700}}.hpi b.on{{background:var(--a3);border-color:var(--a3);color:#123}}
.cta{{background:var(--surface);border:2px solid var(--accent);border-radius:20px;padding:26px;display:flex;flex-direction:column;gap:14px}}
.row{{display:flex;flex-wrap:wrap;gap:12px;align-items:center}}
footer{{border-top:1px solid var(--line);padding:28px 0 48px;font-size:14px;color:var(--muted);margin-top:56px}}
</style></head>
<body>
<header><div class="wrap nav"><a class="brand" href="../"><span class="bars" aria-hidden="true"><i style="height:10px;background:var(--a1)"></i><i style="height:14px;background:var(--a2)"></i><i style="height:18px;background:var(--a3)"></i><i style="height:22px;background:var(--a4)"></i><i style="height:18px;background:var(--a5)"></i><i style="height:14px;background:var(--a6)"></i></span>Spectrum Home Ed</a>
<a class="btn primary sm" href="../app/#/signup/family">Start free</a></div></header>
<main class="wrap stack" style="gap:36px;padding-top:36px">
<div class="stack">
  <p class="eyebrow">A real example · no sign-up needed</p>
  <h1>A real week of lessons, made for Huey</h1>
  <p class="lead">Huey is 10, autistic and nonverbal, and he's the reason Spectrum Home Ed exists. He loves McDonald's, Bunnings, Who Wants to Be a Millionaire and his swing. This is the weekly plan the app made for him from his profile. Every lesson uses something he loves, and every goal maps to the WA Curriculum.</p>
  <p class="note">This is the app's own wording. We've only taken out his toileting lessons and goal, to keep them private. Your child's plan is built from your child's profile, so it will look completely different.</p>
</div>
<div class="why">
  <div><b>Built around what they love</b>McDonald's orders, Millionaire answer buttons and Bunnings buckets become reading, maths and music.</div>
  <div><b>Written for nonverbal kids</b>Every lesson says how to model words, and accepts points, signs, scripts and devices.</div>
  <div><b>Short and doable</b>5 to 25 minute sessions, with a regulation tip to start each day.</div>
  <div><b>Ready for your moderator</b>Each lesson notes the evidence to keep, and the week adds up time in every learning area.</div>
</div>
<div class="card stack">
  <h2>{e(p['title'])}</h2>
  <p>{e(p.get('summary'))}</p>
  <h3 style="font-size:21px">This week's focus goals</h3><ul class="goals">{goals}</ul>
</div>
<div class="card stack">
  <div class="row" style="justify-content:space-between"><h3 style="font-size:21px">Learning time by area</h3><span class="small muted">{e(p.get('framework'))} · whole week</span></div>
  {bars}
  <p class="small muted">The app checks every plan against a recommended weekly time for each learning area, adjusted for the child.</p>
</div>
<div class="stack" style="gap:0">
  <h2>The week, day by day</h2>
  <nav class="tabs" role="tablist" aria-label="Days">{tabs}</nav>
  {days}
</div>
<div class="cta">
  <h2>Make one for your child</h2>
  <p>Tell the app your child's age, your state, how they communicate and what they love. Your first personalised week is free, and the phrase board and support worker directory are free for everyone.</p>
  <div class="row"><a class="btn primary" href="../app/#/signup/family">Start free as a parent</a><a class="btn ghost" href="../app/#/signup/pro">I'm a teacher or therapist</a><a href="../">Back to the home page</a></div>
</div>
</main>
<footer><div class="wrap stack" style="gap:8px"><p>Spectrum Home Ed is a parent-made resource. It isn't affiliated with or endorsed by any education department or the NDIS. Plans are a starting point: check them, change them, and follow your state's requirements and your child's therapists.</p>
<p><a href="../">Home</a> · <a href="../app/#/help">Help</a> · <a href="../terms.html">Terms of Use</a> · <a href="../privacy.html">Privacy Policy</a></p></div></footer>
<script>
document.documentElement.classList.add("js");
(function(){{var tabs=[].slice.call(document.querySelectorAll(".tabs a")),days=[].slice.call(document.querySelectorAll(".day"));
function show(i,scroll){{tabs.forEach(function(t,k){{t.setAttribute("aria-selected",k===i)}});days.forEach(function(d,k){{d.classList.toggle("show",k===i)}});
if(scroll)document.querySelector(".tabs").scrollIntoView({{block:"start"}});}}
tabs.forEach(function(t,i){{t.addEventListener("click",function(ev){{ev.preventDefault();show(i,true);history.replaceState(null,"","#d"+i)}})}});
var m=location.hash.match(/^#d(\\d)$/);show(m?+m[1]:0,false);}})();
</script>
</body></html>"""
open(os.path.join(root, "example", "index.html"), "w").write(page)
print("built example/index.html", total, "lessons")
