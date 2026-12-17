#!/usr/bin/env python3
"""Rotate each manager's deploy key and prove real repository access.

The private halves were absent from the runtime secret store, so every key
already registered on GitHub was orphaned: the public half was on GitHub but
nobody held the private half, and this image also lacks openssh-client. This
replaces each key with a freshly generated one, stores the private half in the
runtime secret store, registers the public half on the manager's own repo, and
then proves access by cloning.

    python3 ops/rotate_dept_keys.py --dry-run
    python3 ops/rotate_dept_keys.py
    python3 ops/rotate_dept_keys.py --only astra-cto --verify
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "ops"))
sys.path.insert(0, str(ROOT / "ops" / "integrations"))
import github  # noqa: E402
import secrets as secret_store  # noqa: E402
from provision_access import (  # noqa: E402
    ensure_keypair, key_paths, key_secret_name, ssh_env,
)
from provision_repos import DEPARTMENTS  # noqa: E402

WORK = Path.home() / ".astra" / "work"
OWNER = "astra-agency-coder"


def reset_local(manager: str) -> None:
    priv, pub = key_paths(manager)
    for p in (priv, pub):
        if p.exists():
            p.unlink()


def install(manager: str, slug: str) -> dict:
    reset_local(manager)
    priv, pubkey = ensure_keypair(manager)
    stored = secret_store.put(key_secret_name(manager), priv.read_text(),
                              f"deploy key for {manager} -> {slug}")

    removed = []
    for k in github.list_deploy_keys(OWNER, slug):
        if k.get("title") == f"astra-{manager}":
            github.delete_deploy_key(OWNER, slug, k["id"])
            removed.append(k["id"])
    github.add_deploy_key(OWNER, slug, f"astra-{manager}", pubkey, read_only=False)
    return {"manager": manager, "repo": slug, "secret_stored": stored,
            "old_keys_removed": removed}


def verify(manager: str, slug: str) -> dict:
    priv, _ = key_paths(manager)
    d = WORK / slug
    if d.exists():
        subprocess.run(["rm", "-rf", str(d)], check=False)
    d.parent.mkdir(parents=True, exist_ok=True)
    clone = subprocess.run(
        ["git", "clone", "--depth", "1", f"git@github.com:{OWNER}/{slug}.git", str(d)],
        capture_output=True, text=True, env={**__import__("os").environ, **ssh_env(priv)},
    )
    if clone.returncode != 0:
        return {"manager": manager, "clone": "FAILED",
                "detail": (clone.stdout + clone.stderr).strip()[-200:]}

    # Prove write access with a real, disposable commit on the manager's repo.
    probe = d / "work" / manager / ".access-probe"
    probe.parent.mkdir(parents=True, exist_ok=True)
    probe.write_text(f"deploy-key access verified for {manager}\n")
    env = {**__import__("os").environ, **ssh_env(priv)}
    subprocess.run(["git", "config", "user.email", f"{manager}@astra-agency.dev"], cwd=d, check=False)
    subprocess.run(["git", "config", "user.name", manager], cwd=d, check=False)
    subprocess.run(["git", "add", "-A"], cwd=d, check=False, env=env)
    subprocess.run(["git", "commit", "-m", "chore: verify deploy-key access"], cwd=d,
                   capture_output=True, text=True, env=env)
    push = subprocess.run(["git", "push", "origin", "HEAD:main"], cwd=d,
                          capture_output=True, text=True, env=env)
    if push.returncode != 0:
        push = subprocess.run(["git", "push", "origin", "HEAD"], cwd=d,
                              capture_output=True, text=True, env=env)
    return {"manager": manager, "clone": "ok", "push": "ok" if push.returncode == 0 else "FAILED",
            "detail": (push.stdout + push.stderr).strip()[-160:]}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--verify", action="store_true")
    a = ap.parse_args()

    targets = {m: s for _d, (m, s, _p) in DEPARTMENTS.items()}
    if a.only:
        if a.only not in targets:
            sys.exit(f"unknown manager {a.only!r}")
        targets = {a.only: targets[a.only]}

    results = []
    for manager, slug in targets.items():
        if a.dry_run:
            results.append({"manager": manager, "repo": slug, "action": "would-rotate"})
            continue
        r = install(manager, slug)
        if a.verify:
            r.update(verify(manager, slug))
        results.append(r)
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
