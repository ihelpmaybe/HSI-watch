"""Build public/og.png at 1200x630 (dark + HEX mark + HSI Watch wordmark)."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "og.png"
MARK = ROOT / "public" / "brand" / "HEXagon.svg"

W, H = 1200, 630
BG = (0, 0, 0)
ACCENT = (255, 45, 133)  # HEX pink-ish
TEXT = (232, 232, 232)

img = Image.new("RGB", (W, H), BG)
draw = ImageDraw.Draw(img)

# Soft radial-ish bars (no white flash)
for i, a in enumerate((18, 12, 8)):
    y0 = 80 + i * 40
    draw.rectangle((0, y0, W, y0 + 2), fill=(a, a, a))

# Prefer rasterizing SVG via cairo-free path: draw a hex from the PNG brand if present.
png_mark = ROOT / "public" / "brand" / "pls.png"
mark_path = png_mark if png_mark.exists() else None
if mark_path:
    mark = Image.open(mark_path).convert("RGBA")
    mark.thumbnail((220, 220), Image.Resampling.LANCZOS)
    x = (W - mark.width) // 2
    y = 140
    img.paste(mark, (x, y), mark)
else:
    # Fallback hexagon
    cx, cy, r = W // 2, 250, 110
    pts = [
        (cx + int(r * __import__("math").cos(a)), cy + int(r * __import__("math").sin(a)))
        for a in [__import__("math").radians(-90 + 60 * i) for i in range(6)]
    ]
    draw.polygon(pts, outline=ACCENT, width=6)

try:
    font_lg = ImageFont.truetype("arialbd.ttf", 56)
    font_sm = ImageFont.truetype("arial.ttf", 28)
except OSError:
    font_lg = ImageFont.load_default()
    font_sm = font_lg

title = "HSI WATCH"
sub = "Ethereum & PulseChain · watch-only · not financial advice"


def center_text(text: str, y: int, font, fill):
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    draw.text(((W - tw) / 2, y), text, font=font, fill=fill)


center_text(title, 420, font_lg, ACCENT)
center_text(sub, 500, font_sm, TEXT)

OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT, "PNG", optimize=True)
print("wrote", OUT, img.size)
