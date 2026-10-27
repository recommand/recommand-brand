#!/usr/bin/env python3
"""
Build the font files in fonts/ from the upstream variable fonts.

  pip install fonttools brotli
  python3 scripts/build-fonts.py <SchibstedGrotesk[wght].ttf> <GeistMono[wght].ttf>

Upstream sources (both SIL Open Font License 1.1, no Reserved Font Name):
  https://github.com/google/fonts/tree/main/ofl/schibstedgrotesk
  https://github.com/google/fonts/tree/main/ofl/geistmono

Outputs:
  fonts/schibsted-grotesk.woff2   variable, wght 400-700, for the web
  fonts/geist-mono.woff2          variable, wght 400-600, for the web
  fonts/pdf/*.ttf                 static instances for react-pdf, which
                                  cannot select weights from a variable font

The weight range is cut to what the type scale uses (400, 500, 600; 700 kept
for headings in long-form content) to keep the files small. The fonts are
otherwise unmodified: unlike the previous brand typeface, Schibsted Grotesk
has no decorative ligatures in `liga` (only ff, fi, fl, ffi, ffl).
"""

from __future__ import annotations

import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "fonts"

FAMILIES = {
    "schibsted-grotesk": {
        "web_range": (400, 700),
        "pdf": {"SchibstedGrotesk-Regular": 400, "SchibstedGrotesk-Medium": 500, "SchibstedGrotesk-SemiBold": 600},
    },
    "geist-mono": {
        "web_range": (400, 600),
        "pdf": {"GeistMono-Regular": 400, "GeistMono-Medium": 500},
    },
}


def build(slug: str, source: Path) -> None:
    spec = FAMILIES[slug]
    lo, hi = spec["web_range"]

    web = instancer.instantiateVariableFont(TTFont(source), {"wght": (lo, hi)})
    web.flavor = "woff2"
    web.save(OUT / f"{slug}.woff2")

    (OUT / "pdf").mkdir(parents=True, exist_ok=True)
    for name, weight in spec["pdf"].items():
        static = instancer.instantiateVariableFont(TTFont(source), {"wght": weight}, updateFontNames=True)
        static.save(OUT / "pdf" / f"{name}.ttf")


def main() -> None:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    build("schibsted-grotesk", Path(sys.argv[1]))
    build("geist-mono", Path(sys.argv[2]))
    for f in sorted(OUT.rglob("*.*")):
        if f.suffix in (".woff2", ".ttf"):
            print(f"{f.relative_to(REPO)}  {f.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
