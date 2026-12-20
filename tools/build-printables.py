# Builds the free, no-sign-up printables in /printables/ (A4 PDFs plus a preview PNG of each first page).
# Run: python3 tools/build-printables.py   (needs reportlab, Pillow, the Noto Color Emoji font and pdftoppm)
# Speech sound word lists come from app/speech-words.js, so re-run after changing that file.
import json, os, re, subprocess, tempfile
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "printables")
os.makedirs(OUT, exist_ok=True)
pdfmetrics.registerFont(TTFont("Sans", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"))
pdfmetrics.registerFont(TTFont("Sans-Bold", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"))
EMOJI_FONT = ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", 109)

TEAL = HexColor("#1B3A40"); MUTED = HexColor("#4E6870"); ACCENT = HexColor("#1F7A8C"); LINE = HexColor("#C9D3D4")
BAR = [HexColor(c) for c in ["#F2A65A", "#E8C75A", "#7CC49A", "#5BB0C9", "#7F8FD4", "#C68AC9"]]
TMP = tempfile.mkdtemp()
_emoji = {}


def emoji_png(ch):
    if ch not in _emoji:
        im = Image.new("RGBA", (160, 160), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((80, 80), ch, font=EMOJI_FONT, embedded_color=True, anchor="mm")
        bbox = im.getbbox() or (0, 0, 160, 160)
        p = os.path.join(TMP, f"e{len(_emoji)}.png"); im.crop(bbox).save(p); _emoji[ch] = p
    return _emoji[ch]


def draw_emoji(c, ch, cx, cy, size):
    c.drawImage(emoji_png(ch), cx - size / 2, cy - size / 2, size, size, mask="auto", preserveAspectRatio=True, anchor="c")


def brand(c, W, H, title, sub=None):
    x = 18 * mm; y = H - 20 * mm
    for i, h in enumerate([4, 5.5, 7, 9, 7, 5.5]):
        c.setFillColor(BAR[i]); c.roundRect(x + i * 3.2 * mm, y, 2.2 * mm, h * mm, 1.1 * mm, stroke=0, fill=1)
    c.setFillColor(TEAL); c.setFont("Sans-Bold", 13); c.drawString(x + 21 * mm, y + 1.5 * mm, "Spectrum Home Ed")
    c.setFont("Sans-Bold", 26); c.drawString(18 * mm, H - 34 * mm, title)
    if sub:
        c.setFont("Sans", 12.5); c.setFillColor(MUTED); c.drawString(18 * mm, H - 41 * mm, sub)
    # footer
    seg = W / 6
    for i, col in enumerate(BAR):
        c.setFillColor(col); c.rect(i * seg, 0, seg, 3 * mm, stroke=0, fill=1)
    c.setFillColor(MUTED); c.setFont("Sans", 9.5)
    c.drawCentredString(W / 2, 7 * mm, "Free from Spectrum Home Ed · spectrumhomeed.com/tools · Print and share freely")


def card(c, x, y, w, h, ch, word, col, esize=None, fsize=14):
    c.setStrokeColor(col); c.setLineWidth(2); c.setFillColor(white)
    c.roundRect(x, y, w, h, 4 * mm, stroke=1, fill=1)
    es = esize or min(w, h) * 0.5
    draw_emoji(c, ch, x + w / 2, y + h * 0.58, es)
    c.setFillColor(TEAL); c.setFont("Sans-Bold", fsize); c.drawCentredString(x + w / 2, y + h * 0.13, word)


def dashed_box(c, x, y, w, h):
    c.setDash(6, 5); c.setStrokeColor(LINE); c.setLineWidth(1.5); c.roundRect(x, y, w, h, 3 * mm, stroke=1, fill=0); c.setDash()


# ---------- First/Then board ----------
ACTIVITIES = [("👟", "shoes on"), ("🚽", "toilet"), ("🪥", "brush teeth"), ("🛁", "bath"),
              ("🍽️", "eat"), ("🥤", "drink"), ("🚗", "car"), ("🛒", "shops"),
              ("🛝", "playground"), ("🏊", "swim"), ("📱", "tablet"), ("🎵", "music"),
              ("📖", "book"), ("📺", "TV"), ("🚶", "walk"), ("🛏️", "bed")]


def first_then():
    f = os.path.join(OUT, "first-then-board.pdf"); W, H = landscape(A4); c = canvas.Canvas(f, pagesize=(W, H))
    c.setTitle("First/Then board · Spectrum Home Ed"); c.setAuthor("Spectrum Home Ed")
    brand(c, W, H, "First / Then board", "Put the hard or new thing in First, and a favourite in Then. Picture cards are on the next page.")
    bw, bh, gap = 122 * mm, 136 * mm, 14 * mm; x0 = (W - 2 * bw - gap) / 2; y0 = 16 * mm
    for i, (lab, col) in enumerate([("FIRST", BAR[3]), ("THEN", BAR[2])]):
        x = x0 + i * (bw + gap)
        c.setFillColor(white); c.setStrokeColor(col); c.setLineWidth(4); c.roundRect(x, y0, bw, bh, 6 * mm, stroke=1, fill=1)
        c.setFillColor(col); c.roundRect(x, y0 + bh - 20 * mm, bw, 20 * mm, 6 * mm, stroke=0, fill=1); c.rect(x, y0 + bh - 20 * mm, bw, 8 * mm, stroke=0, fill=1)
        c.setFillColor(white); c.setFont("Sans-Bold", 30); c.drawCentredString(x + bw / 2, y0 + bh - 14 * mm, lab)
        dashed_box(c, x + 12 * mm, y0 + 12 * mm, bw - 24 * mm, bh - 44 * mm)
        c.setFillColor(LINE); c.setFont("Sans", 13); c.drawCentredString(x + bw / 2, y0 + bh / 2 - 16 * mm, "picture here")
    c.showPage()
    W2, H2 = A4; c.setPageSize(A4)
    brand(c, W2, H2, "Picture cards", "Cut out, laminate and add velcro dots. Draw your own on the blank cards.")
    cols, cw, ch_, g = 4, 40 * mm, 40 * mm, 4.5 * mm
    x0 = (W2 - cols * cw - (cols - 1) * g) / 2; ytop = H2 - 52 * mm
    items = ACTIVITIES + [(None, "")] * 4
    for i, (e, w) in enumerate(items):
        r, k = divmod(i, cols); x = x0 + k * (cw + g); y = ytop - (r + 1) * ch_ - r * g
        if e: card(c, x, y, cw, ch_, e, w, BAR[i % 6])
        else: dashed_box(c, x, y, cw, ch_)
    c.save(); return f


# ---------- Visual schedule ----------
MORNING = [("🛏️", "Get up"), ("🚽", "Toilet"), ("👕", "Get dressed"), ("🥣", "Breakfast"), ("🪥", "Brush teeth"), ("👟", "Shoes on")]


def schedule():
    f = os.path.join(OUT, "visual-schedule-morning.pdf"); W, H = A4; c = canvas.Canvas(f, pagesize=A4)
    c.setTitle("Morning visual schedule · Spectrum Home Ed"); c.setAuthor("Spectrum Home Ed")
    for page, (title, sub, steps) in enumerate([
            ("My morning", "Point to each step, then tick it or turn the card over when it's done.", MORNING),
            ("My day", "Make your own: draw or stick a picture in each box, top to bottom.", [(None, "")] * 6)]):
        brand(c, W, H, title, sub)
        rh, g = 33 * mm, 4.5 * mm; ytop = H - 52 * mm
        for i, (e, w) in enumerate(steps):
            y = ytop - (i + 1) * rh - i * g; col = BAR[i % 6]
            c.setFillColor(col); c.circle(26 * mm, y + rh / 2, 6 * mm, stroke=0, fill=1)
            c.setFillColor(white); c.setFont("Sans-Bold", 16); c.drawCentredString(26 * mm, y + rh / 2 - 5.5, str(i + 1))
            c.setFillColor(white); c.setStrokeColor(col); c.setLineWidth(2); c.roundRect(38 * mm, y, 125 * mm, rh, 4 * mm, stroke=1, fill=1)
            if e:
                draw_emoji(c, e, 58 * mm, y + rh / 2, 22 * mm)
                c.setFillColor(TEAL); c.setFont("Sans-Bold", 24); c.drawString(80 * mm, y + rh / 2 - 8, w)
            else:
                dashed_box(c, 42 * mm, y + 4 * mm, 34 * mm, rh - 8 * mm)
                c.setStrokeColor(LINE); c.setLineWidth(1); c.line(82 * mm, y + rh / 2 - 6, 156 * mm, y + rh / 2 - 6)
            c.setStrokeColor(TEAL); c.setLineWidth(2); c.roundRect(170 * mm, y + rh / 2 - 9 * mm, 18 * mm, 18 * mm, 3 * mm, stroke=1, fill=0)
        c.setFillColor(MUTED); c.setFont("Sans", 10); c.drawCentredString(179 * mm, ytop + 3 * mm, "Done")
        c.showPage()
    c.save(); return f


# ---------- Fine motor ----------
def path(c, pts, dashed=True, width=4, col=None):
    c.setStrokeColor(col or LINE); c.setLineWidth(width); c.setLineCap(1); c.setLineJoin(1)
    if dashed: c.setDash(9, 7)
    p = c.beginPath(); p.moveTo(*pts[0])
    for q in pts[1:]: p.lineTo(*q)
    c.drawPath(p, stroke=1, fill=0); c.setDash()


def start_dot(c, x, y):
    c.setFillColor(BAR[2]); c.circle(x, y, 3.5 * mm, stroke=0, fill=1)


def fine_motor():
    import math
    f = os.path.join(OUT, "tracing-and-cutting.pdf"); W, H = A4; c = canvas.Canvas(f, pagesize=A4)
    c.setTitle("Tracing and cutting practice · Spectrum Home Ed"); c.setAuthor("Spectrum Home Ed")
    x0, x1 = 30 * mm, W - 24 * mm
    lines = {
        "straight": lambda t: 0,
        "wavy": lambda t: 9 * mm * math.sin(t * 2 * math.pi * 3),
        "zigzag": lambda t: 9 * mm * (abs((t * 8) % 2 - 1) * 2 - 1),
        "bumps": lambda t: 9 * mm * abs(math.sin(t * math.pi * 4)),
    }
    # page 1: tracing lines
    brand(c, W, H, "Trace the lines", "Start at the green dot and follow the line to the end. Go slowly.")
    ys = [H - 75 * mm - i * 52 * mm for i in range(4)]
    for (name, fn), y in zip(lines.items(), ys):
        pts = [(x0 + (x1 - x0) * t / 200, y + fn(t / 200)) for t in range(201)]
        path(c, pts); start_dot(c, *pts[0])
    c.showPage()
    # page 2: shapes
    brand(c, W, H, "Trace the shapes", "Start at the green dot and go all the way round.")
    def shape_pts(kind, cx, cy, r):
        if kind == "circle": return [(cx + r * math.sin(a / 60 * 2 * math.pi), cy + r * math.cos(a / 60 * 2 * math.pi)) for a in range(61)]
        n = {"triangle": 3, "square": 4, "diamond": 4}[kind]; off = math.pi / 4 if kind == "square" else 0
        v = [(cx + r * math.sin(off + i * 2 * math.pi / n), cy + r * math.cos(off + i * 2 * math.pi / n)) for i in range(n)]
        return v + [v[0]]
    for i, kind in enumerate(["circle", "square", "triangle", "diamond"] * 2):
        r_, k = divmod(i, 2); cx = W / 2 + (k - 0.5) * 82 * mm; cy = H - 85 * mm - r_ * 58 * mm
        pts = shape_pts(kind, cx, cy, 23 * mm if i < 4 else 17 * mm); path(c, pts); start_dot(c, *pts[0])
    c.showPage()
    # page 3: cutting
    brand(c, W, H, "Cut along the lines", "Use safe scissors with an adult. Cut from the scissors to the end of each line.")
    for (name, fn), y in zip(list(lines.items())[:3], [H - 80 * mm, H - 150 * mm, H - 220 * mm]):
        pts = [(x0 + 8 * mm + (x1 - x0 - 8 * mm) * t / 200, y + fn(t / 200) * 1.4) for t in range(201)]
        path(c, pts, dashed=False, width=3.5, col=TEAL); draw_emoji(c, "✂️", x0 - 2 * mm, y, 12 * mm)
    c.showPage(); c.save(); return f


# ---------- Speech sounds ----------
def speech():
    js = open(os.path.join(ROOT, "app/speech-words.js"), encoding="utf-8").read()
    data = json.loads(subprocess.check_output(["node", "-e",
        "global.window={};require(process.argv[1]);process.stdout.write(JSON.stringify(window.SHE_SOUNDS))",
        os.path.join(ROOT, "app/speech-words.js")]))
    f = os.path.join(OUT, "speech-sound-word-lists.pdf"); W, H = A4; c = canvas.Canvas(f, pagesize=A4)
    c.setTitle("Speech sound word lists · Spectrum Home Ed"); c.setAuthor("Spectrum Home Ed")
    for s in data:
        blend = s["id"].endswith("bl")
        title = s["label"][0].upper() + s["label"][1:] if blend else f"Words with \u201c{s['label']}\u201d"
        brand(c, W, H, title, "Say each word together. Your child can point, sign, tap or say it. Stop while it's still fun.")
        y = H - 52 * mm; cols, cw, chh, g = 4, 41 * mm, 30 * mm, 4 * mm; x0 = (W - cols * cw - (cols - 1) * g) / 2
        for pi, pos in enumerate(["start", "middle", "end"]):
            words = s.get(pos) or []
            if not words: continue
            c.setFillColor(ACCENT); c.setFont("Sans-Bold", 13)
            c.drawString(x0, y - 4 * mm, {"start": "At the start", "middle": "In the middle", "end": "At the end"}[pos])
            y -= 8 * mm
            for i, (w, e) in enumerate(words):
                r, k = divmod(i, cols)
                card(c, x0 + k * (cw + g), y - (r + 1) * chh - r * g, cw, chh, e, w, BAR[(pi * 2 + i) % 6], esize=15 * mm, fsize=13)
            rows = (len(words) + cols - 1) // cols; y -= rows * chh + (rows - 1) * g + 6 * mm
        c.showPage()
    c.save(); return f


def preview(pdf):
    base = pdf[:-4] + "-preview"
    subprocess.run(["pdftoppm", "-png", "-r", "60", "-f", "1", "-l", "1", "-singlefile", pdf, base], check=True)
    return base + ".png"


if __name__ == "__main__":
    for fn in (first_then, schedule, fine_motor, speech):
        p = fn(); preview(p); print("built", os.path.relpath(p, ROOT), os.path.getsize(p) // 1024, "KB")
