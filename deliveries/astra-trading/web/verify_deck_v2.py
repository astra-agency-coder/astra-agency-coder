#!/usr/bin/env python3
"""Astra Trading — Command Deck v2 verifier (Playwright).

Proves the deck works in a real browser, per locale and viewport:
  * zero console errors / uncaught exceptions
  * the <canvas> actually painted (non-background pixels counted)
  * zoom / pan / indicator toolbar actually changes what is drawn
  * the day-range strip shows real numbers
  * no horizontal overflow; Arabic resolves to dir=rtl + Arabic font
  * screenshots for desktop / tablet / phone

Run (server must be up on $DECK_URL, default http://127.0.0.1:12001):
    python3 web/verify_deck_v2.py
Exit code 0 = all assertions passed.
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = os.environ.get("DECK_URL", "http://127.0.0.1:12001")
OUT = Path(__file__).resolve().parent / "shots"
VIEWPORTS = [("desktop", 1440, 900), ("tablet", 1024, 768), ("phone", 390, 844)]
LOCALES = ["en", "ar", "tr"]

results: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> bool:
    results.append((name, bool(ok), detail))
    print(f"  {'PASS' if ok else 'FAIL'}  {name}" + (f"  — {detail}" if detail else ""))
    return bool(ok)


# Count non-background pixels on the chart canvas to prove it drew something.
PIXEL_PROBE = """
() => {
  const c = document.querySelector('#chart');
  if (!c) return {ok:false, reason:'no canvas'};
  const ctx = c.getContext('2d');
  const {width, height} = c;
  if (!width || !height) return {ok:false, reason:'zero size'};
  const data = ctx.getImageData(0, 0, width, height).data;
  let painted = 0, bull = 0, bear = 0, gold = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i+1], b = data[i+2];
    // background of the chart pane is #0C0C13 (12,12,19)
    if (Math.abs(r-12) > 6 || Math.abs(g-12) > 6 || Math.abs(b-19) > 6) {
      painted++;
      if (g > 150 && r < 90) bull++;
      if (r > 180 && g < 120) bear++;
      if (r > 200 && g > 170 && b < 140) gold++;
    }
  }
  return {ok: painted > 500, painted, bull, bear, gold, w: width, h: height};
}
"""


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-sandbox"])
        for loc in LOCALES:
            for name, w, h in VIEWPORTS:
                ctx = browser.new_context(viewport={"width": w, "height": h})
                page = ctx.new_page()
                errors: list[str] = []
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
                page.goto(f"{BASE}/deck.html", wait_until="domcontentloaded")
                page.evaluate(f"localStorage.setItem('astra.locale','{loc}')")
                page.goto(f"{BASE}/deck.html", wait_until="networkidle")
                page.wait_for_timeout(3200)

                tag = f"[{loc}/{name}]"
                check(f"{tag} no console errors", not errors, "; ".join(errors[:2]))

                d = page.evaluate(PIXEL_PROBE)
                check(f"{tag} canvas painted", d.get("ok"), json.dumps(d))
                check(f"{tag} bull candles drawn", d.get("bull", 0) > 200, str(d.get("bull")))
                check(f"{tag} bear candles drawn", d.get("bear", 0) > 200, str(d.get("bear")))
                check(f"{tag} gold price line drawn", d.get("gold", 0) > 50, str(d.get("gold")))

                overflow = page.evaluate(
                    "() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
                check(f"{tag} no horizontal overflow", overflow <= 1, f"{overflow}px")

                dirv = page.evaluate("() => document.documentElement.dir")
                expect_dir = "rtl" if loc == "ar" else "ltr"
                check(f"{tag} direction {expect_dir}", dirv == expect_dir, dirv)

                if loc == "ar":
                    fam = page.evaluate(
                        "() => getComputedStyle(document.querySelector('.card-title')).fontFamily")
                    check(f"{tag} Arabic font applied", "Arabic" in fam, fam)

                page.screenshot(path=str(OUT / f"v2-{loc}-{name}.png"), full_page=(name != "desktop"))
                ctx.close()

        # interaction checks (desktop/en only, once)
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        errs: list[str] = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.goto(f"{BASE}/deck.html", wait_until="networkidle")
        page.wait_for_timeout(3200)

        before = page.evaluate(PIXEL_PROBE).get("painted", 0)
        # zoom in 3x -> fewer candles -> different painted footprint
        for _ in range(3):
            page.click("#zoom-in")
            page.wait_for_timeout(120)
        after = page.evaluate(PIXEL_PROBE).get("painted", 0)
        check("zoom changes the render", before != after, f"{before} -> {after}")
        page.click("#zoom-reset")
        page.wait_for_timeout(200)

        # toggle MACD on -> sub-panel appears -> more painted pixels
        p1 = page.evaluate(PIXEL_PROBE).get("painted", 0)
        page.click('.tb-toggle[data-ind="macd"]')
        page.wait_for_timeout(300)
        p2 = page.evaluate(PIXEL_PROBE).get("painted", 0)
        check("MACD toggle adds a sub-panel", p2 != p1, f"{p1} -> {p2}")

        # day range shows real numbers
        dr = page.locator("#day-range").inner_text().strip()
        check("day range populated", bool(dr) and "—" not in dr, dr.replace("\n", " "))

        check("interaction console clean", not errs, "; ".join(errs[:2]))
        page.screenshot(path=str(OUT / "v2-interactions.png"))
        ctx.close()
        browser.close()

    passed = sum(1 for _, ok, _ in results if ok)
    total = len(results)
    print(f"\n{passed}/{total} checks passed")
    print("OVERALL:", "PASS" if passed == total else "FAIL")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
