#!/usr/bin/env python3
"""Verify every department manager is bound to exactly one private repo.

Checks, without network access:
  * roster has a `repo` field for every manager and no stray `repo` elsewhere
  * every roster repo appears in company/departments/repos.json
  * the charter of each department names that same repo
  * no two managers share a repo (isolation)

Exit code 0 = consistent, 1 = drift found. Never prints secret values.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    roster = json.loads((ROOT / "company/roster.json").read_text())
    repos = json.loads((ROOT / "company/departments/repos.json").read_text())

    problems: list[str] = []
    agents = roster["agents"]

    declared = {r["manager"]: r["repo"] for r in repos["repos"]}
    if len(set(declared.values())) != len(declared):
        problems.append("repos.json assigns the same repo to two managers")

    for manager, repo in declared.items():
        entry = agents.get(manager)
        if entry is None:
            problems.append(f"{manager}: listed in repos.json but missing from roster")
            continue
        if entry.get("repo") != repo:
            problems.append(f"{manager}: roster repo {entry.get('repo')!r} != repos.json {repo!r}")

        slug = repo.split("/")[-1]
        charter = ROOT / "company/departments" / slug / "CHARTER.md"
        if not charter.exists():
            problems.append(f"{manager}: charter missing at {charter.relative_to(ROOT)}")
        elif repo not in charter.read_text():
            problems.append(f"{manager}: charter {slug} does not name {repo}")

    for aid, entry in agents.items():
        if entry.get("repo") and aid not in declared:
            problems.append(f"{aid}: has a repo but is not a declared department manager")

    for p in problems:
        print(f"FAIL {p}")
    if problems:
        print(f"\n{len(problems)} problem(s) found")
        return 1

    print(f"OK {len(declared)} managers, each bound to one private repo; charters agree")
    return 0


if __name__ == "__main__":
    sys.exit(main())
