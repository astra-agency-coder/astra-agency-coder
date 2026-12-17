#!/usr/bin/env python3
"""Audit the AYZR ecosystem: what exists, what is real code, what is a stub.

Reports per project: file counts, real code volume, declared dependencies,
backend routes the app calls, and which spec features are present. Written to
be re-runnable so the audit can be regenerated after every phase.
"""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ECO = ROOT / "dev" / "ecosystem"

PROJECTS = {
    "AYZR User Mobile": ("applications/AYZR_USER_MOBILE", "Flutter (Dart)"),
    "AYZR Analyst": ("applications/AYZR_ANALYST", "Flutter (Dart)"),
    "AYZR Support": ("applications/AYZR_SUPPORT", "Flutter (Dart)"),
    "AYZR User Web": ("applications/AYZR_USER_WEB", "Vanilla JS PWA"),
    "AYZR Command Center": ("applications/AYZR_COMMAND_CENTER", "Node + static web"),
    "AYZR FX Official Website": ("websites/AYZR_FX_OFFICIAL_WEBSITE", "Static multi-locale"),
    "AYZR Central Backend": ("backend/AYZR_CENTRAL_BACKEND", "Node.js (no framework)"),
}

SKIP = {".git", "node_modules", "build", ".dart_tool", "__pycache__", "dist"}

SPEC_FEATURES = {
    "guest access": r"\bguest\b",
    "news": r"\bnews\b|newsFeed|/news",
    "academy/education": r"academy|education|lesson|course",
    "subscription": r"subscription|subscribe|plan\b|tier",
    "banner": r"\bbanner",
    "help center": r"faq|help_?center|helpCenter",
    "notifications": r"notification",
    "community": r"community|social",
    "vip chat": r"vip_?chat|vipChat|vip/chat",
    "ai analysis": r"ai_?analysis|aiAnalysis|/ai/",
    "localization": r"localization|l10n|locale|i18n",
    "dark/light theme": r"theme_?mode|ThemeMode|darkMode|data-theme",
}


def walk(d: Path):
    for p in d.rglob("*"):
        if p.is_file() and not any(s in p.parts for s in SKIP):
            yield p


def code_stats(d: Path, exts: dict[str, str]) -> dict:
    out = {"files": 0, "loc": 0, "by_ext": Counter()}
    for p in walk(d):
        if p.suffix in exts:
            out["files"] += 1
            out["by_ext"][p.suffix] += 1
            try:
                out["loc"] += sum(1 for _ in p.open("r", errors="ignore"))
            except OSError:
                pass
    out["by_ext"] = dict(out["by_ext"])
    return out


def grep_features(d: Path, exts: tuple[str, ...]) -> dict[str, bool]:
    blob = []
    for p in walk(d):
        if p.suffix in exts:
            try:
                blob.append(p.read_text(errors="ignore"))
            except OSError:
                pass
    text = "\n".join(blob)
    return {name: bool(re.search(pat, text, re.I)) for name, pat in SPEC_FEATURES.items()}


def backend_routes() -> list[str]:
    """Collect route literals from every gateway module."""
    gw = ECO / "backend/AYZR_CENTRAL_BACKEND/src/gateway"
    routes: set[str] = set()
    for p in gw.glob("*.js"):
        src = p.read_text(errors="ignore")
        for m in re.finditer(r"""['"](/(?:auth|api|analyst|staff|public|market|ai|banners|recommendations|support|ws)[^'"\s]*)['"]""", src):
            routes.add(m.group(1))
    return sorted(routes)


def api_calls(d: Path, exts: tuple[str, ...]) -> list[str]:
    """Endpoint paths an app actually references in its source."""
    calls: set[str] = set()
    for p in walk(d):
        if p.suffix in exts:
            try:
                src = p.read_text(errors="ignore")
            except OSError:
                continue
            for m in re.finditer(r"""['"`](/(?:auth|api|analyst|staff|public|market|ai|banners|recommendations|support)[a-z0-9/_{}$.-]*)""", src):
                calls.add(m.group(1))
    return sorted(calls)


def main() -> None:
    report = {"projects": {}, "backend": {}, "gaps": {}}
    exts_map = {
        "Flutter (Dart)": {".dart": "dart"},
        "Vanilla JS PWA": {".html": "html", ".js": "js"},
        "Node + static web": {".js": "js", ".html": "html"},
        "Static multi-locale": {".html": "html", ".js": "js", ".css": "css"},
        "Node.js (no framework)": {".js": "js"},
    }
    for name, (rel, tech) in PROJECTS.items():
        d = ECO / rel
        if not d.exists():
            report["projects"][name] = {"present": False, "tech": tech}
            continue
        exts = exts_map[tech]
        st = code_stats(d, exts)
        rep = {
            "present": True, "tech": tech, "path": rel,
            "files": st["files"], "loc": st["loc"], "by_ext": st["by_ext"],
            "features": grep_features(d, tuple(exts)),
            "api_calls": api_calls(d, tuple(exts)),
        }
        for marker, label in (("pubspec.yaml", "flutter"), ("package.json", "node"),
                              ("manifest.webmanifest", "pwa")):
            f = d / marker
            if f.exists():
                if label == "flutter":
                    txt = f.read_text(errors="ignore")
                    rep["flutter_deps"] = len(re.findall(r"^\s{2}[a-z_]+:", txt, re.M))
                elif label == "node":
                    try:
                        rep["node_deps"] = list(json.loads(f.read_text()).get("dependencies", {}))
                    except Exception:
                        pass
                else:
                    rep["pwa"] = True
        report["projects"][name] = rep

    report["backend"]["routes"] = backend_routes()
    report["backend"]["route_count"] = len(report["backend"]["routes"])
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
