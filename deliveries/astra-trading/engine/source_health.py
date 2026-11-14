"""Astra Trading — data-source health tracker.

`engine/market.py` is the network layer and is deliberately left untouched;
instead the API records the outcome of every source call here and exposes a
snapshot for ``GET /api/health/sources``. The tracker is a process-wide
singleton so the deck sees real provenance: which upstream answered, how fast,
and how many times in a row it has failed.

No network, no dependencies — safe to import from anywhere (including tests).
"""
from __future__ import annotations

import threading
import time
from datetime import datetime, timezone
from typing import Any, Callable

__all__ = ["SourceHealth", "TRACKER"]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


class SourceHealth:
    """Per-source success/failure counters and a snapshot view."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._state: dict[str, dict[str, Any]] = {}

    # ---------------------------------------------------------------- record
    def register(self, name: str) -> dict[str, Any]:
        """Seed a source so it appears in the snapshot before its first call."""
        with self._lock:
            st = self._state.setdefault(name, {
                "name": name, "ok": None, "latency_ms": None,
                "last_ok_iso": None, "last_fail_iso": None,
                "last_checked_iso": None, "consecutive_failures": 0,
                "total_ok": 0, "total_fail": 0, "last_error": None,
            })
            return dict(st)

    def record(self, name: str, ok: bool, latency_ms: float | None = None,
               error: Any = None) -> dict[str, Any]:
        iso = _now_iso()
        with self._lock:
            st = self._state.setdefault(name, {
                "name": name, "ok": None, "latency_ms": None,
                "last_ok_iso": None, "last_fail_iso": None,
                "last_checked_iso": None, "consecutive_failures": 0,
                "total_ok": 0, "total_fail": 0, "last_error": None,
            })
            st["ok"] = bool(ok)
            st["latency_ms"] = round(float(latency_ms), 1) if latency_ms is not None else None
            st["last_checked_iso"] = iso
            if ok:
                st["last_ok_iso"] = iso
                st["consecutive_failures"] = 0
                st["total_ok"] += 1
                st["last_error"] = None
            else:
                st["last_fail_iso"] = iso
                st["consecutive_failures"] += 1
                st["total_fail"] += 1
                st["last_error"] = str(error)[:200] if error else None
            return dict(st)

    # --------------------------------------------------------------- helpers
    def call(self, name: str, fn: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
        """Run `fn`, time it, record success/failure, and re-raise on error."""
        t0 = time.perf_counter()
        try:
            result = fn(*args, **kwargs)
        except Exception as e:  # noqa: BLE001 — every failure is health data
            self.record(name, False, (time.perf_counter() - t0) * 1000.0, error=e)
            raise
        self.record(name, True, (time.perf_counter() - t0) * 1000.0)
        return result

    def snapshot(self) -> list[dict[str, Any]]:
        with self._lock:
            return [dict(v) for v in sorted(self._state.values(), key=lambda s: s["name"])]

    def reset(self) -> None:
        with self._lock:
            self._state.clear()


# Process-wide tracker used by the API.
TRACKER = SourceHealth()
