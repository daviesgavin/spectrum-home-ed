// Spectrum Home Ed: settings and helpers for the generate-plan function (split out to keep each file small enough to deploy).
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Learning areas by state. Keep in sync with app/frameworks.js.
export const FRAMEWORKS: Record<string, { name: string; regulator: string; areas: string[] }> = {
  WA: { name: "Western Australian Curriculum", regulator: "Department of Education WA (home education moderator)", areas: ["English", "Mathematics", "Science", "HASS", "Health and Physical Education", "The Arts", "Technologies", "Languages"] },
  NSW: { name: "NSW syllabuses (NESA)", regulator: "the NSW Department of Education Home Schooling Directorate", areas: ["English", "Mathematics", "Science and Technology", "HSIE", "Creative Arts", "PDHPE", "Languages"] },
  VIC: { name: "Victorian Curriculum 2.0", regulator: "Victorian Registration and Qualifications Authority (VRQA)", areas: ["English", "Mathematics", "Science", "Humanities", "Health and Physical Education", "The Arts", "Technologies", "Languages"] },
  QLD: { name: "Australian Curriculum v9 (as used in Queensland)", regulator: "Home Education Unit, Queensland Department of Education", areas: ["English", "Mathematics", "Science", "HASS", "Health and Physical Education", "The Arts", "Technologies", "Languages"] },
  SA: { name: "Australian Curriculum v9", regulator: "Department for Education SA (home education exemption)", areas: ["English", "Mathematics", "Science", "HASS", "Health and Physical Education", "The Arts", "Technologies", "Languages"] },
  TAS: { name: "Australian Curriculum v9", regulator: "Office of the Education Registrar, Tasmania", areas: ["English", "Mathematics", "Science", "HASS", "Health and Physical Education", "The Arts", "Technologies", "Languages"] },
  ACT: { name: "Australian Curriculum v9", regulator: "ACT Education Directorate (home education liaison)", areas: ["English", "Mathematics", "Science", "HASS", "Health and Physical Education", "The Arts", "Technologies", "Languages"] },
  NT: { name: "Australian Curriculum v9", regulator: "the NT Department of Education and Training (Home Education unit)", areas: ["English", "Mathematics", "Science", "HASS", "Health and Physical Education", "The Arts", "Technologies", "Languages"] },
};

export const SUPPORT: Record<string, string> = {
  high: "High support needs: likely nonverbal or minimally speaking, may need hand-over-hand help, very short attention windows. Lessons 5-10 minutes, functional and sensory-friendly.",
  moderate: "Moderate support needs: some functional communication, follows short visual routines. Lessons 10-15 minutes with visual supports.",
  low: "Low support needs: communicates in sentences, can follow multi-step instructions with support. Lessons 15-25 minutes.",
  advanced: "Advanced learner on the spectrum: may be working at or above year level in some areas, needs interest-led depth and social/emotional support. Lessons 20-40 minutes.",
};

// What each state's written program should contain. Researched from official pages, 28 Oct 2026 (see app/state-guides.js for sources).
export const COMMON_AREAS = "For each learning area: what we'll work on this year at the child's level, example activities linked to their interests, and specific resources.";
export const PROGRAM_DOCS: Record<string, { doc: string; sections: [string, string][] }> = {
  WA: { doc: "education program", sections: [
    ["About my child", "Strengths, interests, how they communicate and learn best, current level in literacy and numeracy (general terms)."],
    ["Goals for this year", "3 to 5 observable goals."],
    ["Learning areas", `Cover each Western Australian Curriculum learning area. ${COMMON_AREAS}`],
    ["How learning is adjusted", "Adjustments for sensory, communication and regulation needs; how lessons are kept short and interest-led."],
    ["Wellbeing, social interaction and physical activity", "Social and emotional support, social interaction and community involvement, physical activity and health."],
    ["Learning routine and time", "Typical week, recommended learning time, where learning happens."],
    ["Recording and evaluating progress", "How progress is recorded and reviewed, evidence kept for the moderator."]] },
  NSW: { doc: "education plan", sections: [
    ["My child's current strengths and needs", "Strengths, interests, how they communicate and learn, current learning needs in general terms, and how the plan meets them."],
    ["Education plan by key learning area", `Based on the NESA syllabuses, choosing the parts that suit the child's needs, age or stage, so NESA syllabus learning is identifiable. K-6 key learning areas: English, Mathematics, Science and Technology, HSIE (including content about Australia), Creative Arts (art and music), PDHPE. Years 7-10: English, Mathematics, Science, one HSIE syllabus, plus two from Creative Arts, PDHPE, Languages or Technology. ${COMMON_AREAS}`],
    ["Time allocated to learning", "Typical week and approximate share of time per key learning area. As a primary guide about half the time is English and Mathematics (Mathematics at least 20%), with Science and Technology, HSIE, PDHPE and Creative Arts about 8% each; explain any adjustment for the child's needs."],
    ["Supervising and recording learning", "Who supervises learning, and the system for recording learning, progress and achievement (for example photos, journals, checklists, a digital portfolio)."],
    ["Learning environment and resources", "Where learning happens, a space to concentrate when needed, community venues used, and the resources available."]] },
  VIC: { doc: "learning plan", sections: [
    ["Child details", "Name and date of birth (leave a [date of birth] placeholder)."],
    ["Overview", "Where learning takes place, general schedule, how learning outcomes are recorded, any learning area exemptions being considered."],
    ["Considering my child's needs", "Optional: a brief, general summary of needs, strengths and supports. No medical information."],
    ["Learning plan by learning area", `Show how the program substantially addresses all 8 learning areas: English, Mathematics, Humanities and social sciences, Sciences, Health and physical education, The arts, Languages, ICT and design and technology. ${COMMON_AREAS}`]] },
  QLD: { doc: "educational program summary", sections: [
    ["My child's needs and background", "Strengths, interests, communication, learning history in general terms."],
    ["Goals for the year", "3 to 5 goals."],
    ["Planned learning activities", `${COMMON_AREAS}`],
    ["How I will track progress", "Records, evidence and review."],
    ["Learning environment and wellbeing", "How the learning environment supports wellbeing, regulation and social connection."]] },
  SA: { doc: "12-month learning program", sections: [
    ["About my child", "Strengths, interests, needs in general terms."],
    ["Three learning goals", "Exactly 3 goals for the next 12 months, which can combine functional life skills, therapy and academic goals."],
    ["Learning areas", `All 8 Australian Curriculum learning areas. ${COMMON_AREAS}`],
    ["Monitoring and assessment", "How progress is monitored and assessed, with literacy and numeracy evidence."],
    ["Learning environment", "Primarily at home; describe the space and routine."],
    ["Social interaction", "Planned social interaction, adapted to the child."]] },
  TAS: { doc: "Home Education Program (HEP)", sections: [
    ["Diverse Learning Needs", "The child's learning needs (diagnosis only in general terms) and how the program responds to them."],
    ["Research", "How the parent has researched home education approaches, resources and the child's needs, and how planning and evaluation will work."],
    ["Pedagogy", "How the parent educates the child: approach, routine and why it suits this child."],
    ["Literacy", "Literacy plan at the child's level, including communication (AAC, signs, symbols count) as a tool for learning and expression."],
    ["Numeracy", "Numeracy plan at the child's level, using numbers and mathematical ideas in daily life."],
    ["Range of Learning Areas", `Opportunities to explore interests, passions, curiosity and talents across learning areas. ${COMMON_AREAS}`],
    ["Wellbeing", "Physical, emotional and sensory wellbeing, age-appropriate within the family's values."],
    ["Interpersonal Skills", "Regular, adapted opportunities for social interaction."],
    ["Future Directions", "Only if the child is 13 or over; otherwise write 'Not applicable (under 13)'."],
    ["Evaluation", "How learning is recorded, assessed and evaluated, and how that informs the program."]] },
  ACT: { doc: "Statement of Intent", sections: [
    ["About my child", "Strengths, interests, aptitudes, how they communicate and learn, and their needs in general terms."],
    ["Educational opportunities", `The learning opportunities offered, by learning area or theme. ${COMMON_AREAS}`],
    ["Strategies to encourage learning", "The teaching strategies used to encourage this child to learn (for example interest-led activities, visual supports, play, real-life tasks)."],
    ["Developing the whole child", "How the approach develops the child's spiritual, emotional, physical, social and intellectual needs and abilities, and values their individual needs, interests and aptitudes."],
    ["Preparing for independence and citizenship", "How the approach prepares the child to become an independent and effective local and global citizen, pitched at their level (for example self-care, choice-making, community participation)."],
    ["Records and reporting", "How learning is recorded through the year for the yearly Home Education Report (intellectual including literacy and numeracy, social and emotional, physical progress)."]] },
  NT: { doc: "home education program draft", sections: [
    ["About my child", "Strengths, interests, needs, and any learning adjustments recommended by a health practitioner (in general terms)."],
    ["Program by subject", `For each Australian Curriculum learning area: the content to be covered, the assessment tasks, and the resources. ${COMMON_AREAS}`],
    ["Assessment and evidence", "How each assessment task is done and recorded, matching the subjects above, and the evidence kept (work samples, photos, videos, audio, artwork)."],
    ["Learning environment and routine", "The dedicated learning space, resources and weekly routine."]] },
};

// What each state's yearly report or renewal summary needs to show
export const REPORT_NOTES: Record<string, string> = {
  NSW: "For NSW renewal, this is the progress overview: cover each key learning area, saying where progress was made and where it wasn't yet.",
  ACT: "For the ACT Home Education Report, make sure it covers progress intellectually (including literacy and numeracy), socially and emotionally, and physically.",
  TAS: "For a Tasmanian renewal HESP, this is the summary of the past registration year: what happened and what learning was achieved, with a short evaluation of how the program met the child's needs in Literacy, Numeracy, Range of Learning Areas and Wellbeing.",
  QLD: "For the Queensland yearly report, describe the child's educational progress over the registration year.",
  SA: "For the South Australian annual review, give literacy and numeracy evidence first.",
};

// Goal plan (IEP/ILP style) for professional accounts
export const GOAL_DOC: { doc: string; sections: [string, string][] } = { doc: "goal plan", sections: [
  ["About the student", "Strengths, interests, how they communicate and learn best, current levels in general terms."],
  ["Priority goals", "3 to 5 long-term goals for the period, each specific and observable, across communication, learning, social-emotional and independence as relevant."],
  ["Short-term objectives", "For each priority goal, 2 or 3 measurable steps with the success criteria (for example 4 out of 5 opportunities, with a visual prompt)."],
  ["Adjustments and supports", "Teaching, environment, communication, sensory and assessment adjustments, and how often they're needed."],
  ["Strategies and responsibilities", "Key strategies for each goal and which role does what (teacher, education assistant, therapist, family)."],
  ["Monitoring and review", "How progress data is collected, how often it's checked, and a review date placeholder."]] };

// Recommended weekly learning time (keep in sync with app/planner-data.js). NSW guidance suggests about 15 hours a week for primary.
export const GROUP: Record<string, string> = { "English": "eng", "Mathematics": "math", "Languages": "lang" };
export function recommended(age: number | null, areas: string[]) {
  let stage: string, weekly: number;
  if (age != null && age <= 5) { stage = "Early years"; weekly = 600; }
  else if (age == null || age <= 12) { stage = "Primary"; weekly = 900; }
  else if (age <= 17) { stage = "Secondary"; weekly = 1200; }
  else { stage = "Adult life skills"; weekly = 900; }
  const w: Record<string, number> = {}; let rest = 1; const others: string[] = [];
  for (const a of areas) { const g = GROUP[a]; if (g === "eng") { w[a] = .3; rest -= .3; } else if (g === "math") { w[a] = .2; rest -= .2; } else if (g === "lang") { w[a] = .03; rest -= .03; } else others.push(a); }
  for (const a of others) w[a] = rest / others.length;
  const targets = Object.fromEntries(areas.map((a) => [a, Math.round(weekly * w[a] / 5) * 5]));
  return { stage, weekly, perDay: Math.round(weekly / 5), targets };
}

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

export function ageFrom(birthYear?: number | null) {
  if (!birthYear) return null;
  return new Date().getFullYear() - birthYear;
}

export function extractJson(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("No JSON in model reply");
  return JSON.parse(text.slice(start, end + 1));
}

// Models sometimes return arrays as JSON strings, or wrap the object in an extra key. Accept both.
export function arr(v: unknown): any[] {
  if (Array.isArray(v)) return v;
  if (typeof v === "string") {
    const t = v.trim();
    if (t.startsWith("[")) { try { const p = JSON.parse(t); if (Array.isArray(p)) return p; } catch { /* ignore */ } }
    return t ? t.split(/\n+|;\s*/).map((x) => x.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").trim()).filter(Boolean) : [];
  }
  return [];
}
export function obj(v: any): any {
  if (typeof v === "string") { try { v = JSON.parse(v); } catch { return {}; } }
  // Unwrap a lone wrapper such as { plan: {...} }, but never a lone list such as { sections: [...] }: that's the real result
  if (v && typeof v === "object" && !Array.isArray(v) && !("lessons" in v) && !("title" in v) && Object.keys(v).length === 1 && !Array.isArray(Object.values(v)[0])) return obj(Object.values(v)[0]);
  return v ?? {};
}

export function clean(plan: any, areas: string[]) {
  const asStr = (v: unknown, max = 600) => (typeof v === "string" ? v.slice(0, max) : "");
  const days = arr(plan?.days).map(obj).slice(0, 7);
  return {
    title: asStr(plan?.title, 120) || "Weekly plan",
    summary: asStr(plan?.summary, 800),
    focus_goals: arr(plan?.focus_goals).map((g: unknown) => asStr(g, 200)).filter(Boolean).slice(0, 6),
    days: days.map((d: any) => ({
      day: asStr(d?.day, 20),
      regulation: asStr(d?.regulation, 300),
      lessons: arr(d?.lessons ?? d?.activities).map(obj).slice(0, 12).map((l: any) => ({
        title: asStr(l?.title, 120),
        areas: arr(l?.areas).filter((a: unknown) => typeof a === "string" && areas.includes(a)).slice(0, 3),
        minutes: Math.max(3, Math.min(120, Number(l?.minutes) || 10)),
        goal: asStr(l?.goal, 300),
        hook: asStr(l?.hook, 300),
        materials: asStr(l?.materials, 300),
        steps: arr(l?.steps).map((s: unknown) => asStr(s, 300)).filter(Boolean).slice(0, 8),
        communication: asStr(l?.communication, 300),
        adjustments: asStr(l?.adjustments, 300),
        evidence: asStr(l?.evidence, 200),
        teach: asStr(l?.teach, 1200),
        key_words: arr(l?.key_words).map((w: unknown) => asStr(w, 40)).filter(Boolean).slice(0, 6),
      })),
    })),
  };
}

// Abuse protection: a one-way scrambled code of the connection (IP) and of the device ID the app sends. Raw IPs are never stored.
export async function scramble(service: string, v: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("she-abuse:" + service), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(v));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
export async function abuseCodes(req: Request, service: string, dev: unknown) {
  let ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || "";
  if (ip.includes(":")) ip = ip.split(":").slice(0, 4).join(":"); // IPv6: one household's network, not one phone's changing address
  const d = typeof dev === "string" && /^[A-Za-z0-9-]{8,64}$/.test(dev) ? dev : "";
  return { ip: ip ? await scramble(service, "ip:" + ip) : null, dev: d ? await scramble(service, "dev:" + d) : null };
}

// ---------- Difficulty: how recent lessons went, by learning area ----------
// plans: [{ id, content }]; logs: [{ plan_id, lesson_key: "day-lesson", rating: H|P|I|skipped }]
export function areaResults(plans: any[], logs: any[]) {
  const byId = new Map(plans.map((p) => [p.id, p]));
  const out: Record<string, { H: number; P: number; I: number; S: number }> = {};
  for (const l of logs) {
    const p = byId.get(l.plan_id); if (!p || !l.rating) continue;
    const [d, k] = String(l.lesson_key).split("-").map(Number);
    const lesson = p.content?.days ? p.content.days?.[d]?.lessons?.[k] : p.content?.lessons?.[k];
    for (const a of (Array.isArray(lesson?.areas) ? lesson.areas : [])) {
      const r = (out[a] = out[a] || { H: 0, P: 0, I: 0, S: 0 });
      if (l.rating === "H") r.H++; else if (l.rating === "P") r.P++; else if (l.rating === "I") r.I++; else if (l.rating === "skipped") r.S++;
    }
  }
  return out;
}
// "up" when most lessons were done independently, "down" when most needed full help or were skipped
export function areaTrend(r: { H: number; P: number; I: number; S: number }) {
  const rated = r.H + r.P + r.I;
  if (rated >= 3 && r.I / rated >= 0.7) return "up";
  if ((rated >= 3 && r.H / rated >= 0.5) || (r.S >= 2 && r.S >= rated)) return "down";
  return "same";
}
export const CHALLENGE: Record<string, string> = {
  "-2": "much easier than their working level: smaller steps, more modelling and visual support, fewer demands",
  "-1": "a little easier than their working level",
  "1": "a little harder than their working level: extend the skill, fewer prompts",
  "2": "noticeably harder than their working level: stretch tasks, more independence, deeper content",
};
export function difficultyNote(stats: ReturnType<typeof areaResults>, auto: boolean, challenge: number) {
  const lines: string[] = [];
  const c = Math.max(-2, Math.min(2, Math.round(Number(challenge) || 0)));
  if (c) lines.push(`- Parent's difficulty setting: make the lessons ${CHALLENGE[String(c)]}.${auto ? " This takes priority over the results below." : ""}`);
  if (auto) {
    const parts = Object.entries(stats).map(([a, r]) => {
      const t = areaTrend(r), rated = r.H + r.P + r.I;
      if (t === "up") return `${a}: ${r.I} of ${rated} recent lessons done independently, so step up a little (harder task, fewer prompts, extend the skill)`;
      if (t === "down") return `${a}: ${rated ? `${r.H} of ${rated} recent lessons needed full help${r.S ? ` and ${r.S} were skipped` : ""}` : `${r.S} recent lessons were skipped`}, so ease off a little (smaller steps, more modelling, shorter tasks)`;
      return "";
    }).filter(Boolean);
    if (parts.length) lines.push(`- How recent lessons went (last 4 weeks), adjust these learning areas:\n  ${parts.join("\n  ")}\n  Keep other areas at the same level. Make changes gradual, one small step.`);
  }
  return lines.join("\n");
}
