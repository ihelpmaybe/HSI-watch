"""Split src/styles.css into styles/{base,panels,alpha,chrome}.css on rule boundaries.

Cuts (line numbers inclusive, 1-based):
  base.css   L1-393   — tokens, reset, layout shell, topbar, toolbar, chips, banners
  panels.css L394-916 — deal/auction panels, compares, grids, primary-play, owned intro
  alpha.css  L917-1378 — alpha home, stakes/moves cards, RPC prefs, address rows
  chrome.css L1379-end — bottom nav, help view, menu button, app drawer
"""
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "src"
src = root / "styles.css"
text = src.read_text(encoding="utf-8")
if text.lstrip().startswith("@import") and "styles/base" in text:
    raise SystemExit("already split")

lines = text.splitlines(keepends=True)
cuts = [
    ("styles/base.css", 1, 393),
    ("styles/panels.css", 394, 916),
    ("styles/alpha.css", 917, 1378),
    ("styles/chrome.css", 1379, len(lines)),
]
(root / "styles").mkdir(exist_ok=True)
for name, a, b in cuts:
    chunk = "".join(lines[a - 1 : b])
    first = next((ln for ln in chunk.splitlines() if ln.strip()), "")
    if first.startswith((" ", "\t")) and not first.lstrip().startswith(("/*", "*")):
        raise SystemExit(f"{name} mid-rule: {first!r}")
    (root / name).write_text(f"/* from styles.css L{a}-{b} */\n" + chunk, encoding="utf-8")
    print(name, len(chunk.splitlines()), first[:50])

src.write_text(
    "\n".join(
        [
            '@import url("./styles/base.css");',
            '@import url("./styles/panels.css");',
            '@import url("./styles/alpha.css");',
            '@import url("./styles/chrome.css");',
            "",
        ]
    ),
    encoding="utf-8",
)
print("ok")