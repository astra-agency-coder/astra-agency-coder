"""Astra Trading — technical indicator math.

Pure Python, no third-party dependency. numpy is deliberately *not* required
(it is not imported at all), so this module always works — there is nothing to
degrade from.

Conventions
-----------
* Every function takes a **chronological** (oldest → newest) sequence and
  returns a list of exactly the same length as the input.
* Warm-up values are ``None`` — never 0 and never a guess. A value is ``None``
  until the indicator is genuinely defined for that bar.
* Wilder smoothing (RSI, ATR) is seeded with the simple average of the first
  ``period`` values and then smoothed with ``alpha = 1 / period``; EMA is seeded
  the same way but smoothed with ``alpha = 2 / (period + 1)`` (TA-Lib default).
* Missing input (``None``/NaN) is forward-filled for the math but the output at
  that index stays ``None`` — a gap must never be reported as a real value.
"""
from __future__ import annotations

import math
from typing import Any, Sequence

__all__ = ["ema", "sma", "rsi", "macd", "atr", "volume_ma"]


def _is_num(x: Any) -> bool:
    return isinstance(x, (int, float)) and not isinstance(x, bool) and math.isfinite(x)


def _ffill(values: Sequence[Any]) -> list[float | None]:
    """Coerce to floats, forward-filling gaps with the last valid value.

    Leading gaps have nothing to fill from, so they stay ``None``.
    """
    out: list[float | None] = []
    last: float | None = None
    for v in values or []:
        if _is_num(v):
            last = float(v)
        out.append(last)
    return out


def _mask_gaps(out: list[float | None], raw: Sequence[Any]) -> list[float | None]:
    """Null out any index whose *input* was not a finite number.

    Gaps are forward-filled so the recursion can carry on, but a gap must never
    be reported back to the caller as a real value.
    """
    for i, v in enumerate(raw or []):
        if i < len(out) and not _is_num(v):
            out[i] = None
    return out


def _smooth_seeded(series: Sequence[float | None], period: int,
                   alpha: float) -> list[float | None]:
    """Seed = mean of the first `period` consecutive values, then recursive.

    Works on a series that may contain ``None`` gaps: the seed is placed after
    the first run of `period` consecutive valid values, gaps in the middle leave
    ``None`` in the output (the recursion resumes from the last real value).
    """
    n = len(series)
    out: list[float | None] = [None] * n

    start: int | None = None
    run = 0
    for i in range(n):
        if series[i] is None:
            run = 0
            continue
        run += 1
        if run >= period:
            start = i - period + 1
            break
    if start is None:
        return out

    seed = sum(series[start:start + period]) / period  # type: ignore[arg-type]
    out[start + period - 1] = seed
    prev = seed
    for i in range(start + period, n):
        v = series[i]
        if v is None:
            continue
        prev = alpha * v + (1 - alpha) * prev
        out[i] = prev
    return out


def _check_period(period: int) -> None:
    if not isinstance(period, int) or period < 1:
        raise ValueError(f"period must be a positive integer, got {period!r}")


# --------------------------------------------------------------------------- #
# moving averages
# --------------------------------------------------------------------------- #
def sma(values: Sequence[float], period: int) -> list[float | None]:
    """Simple moving average. ``out[i]`` is the mean of the last `period` values.

    Example: sma([1,2,3,4,5], 3) == [None, None, 2.0, 3.0, 4.0]
    """
    _check_period(period)
    filled = _ffill(values)
    n = len(filled)
    out: list[float | None] = [None] * n
    window: list[float] = []
    for i in range(n):
        v = filled[i]
        if v is None:
            window = []
            continue
        window.append(v)
        if len(window) > period:
            window.pop(0)
        if len(window) == period:
            out[i] = sum(window) / period
    return _mask_gaps(out, values)


def volume_ma(volumes: Sequence[float], period: int = 20) -> list[float | None]:
    """Simple moving average of volume (identical math to :func:`sma`)."""
    return sma(volumes, period)


def ema(values: Sequence[float], period: int) -> list[float | None]:
    """Exponential moving average (TA-Lib convention).

    Seeded with the SMA of the first `period` values; then
    ``ema[i] = k*v[i] + (1-k)*ema[i-1]`` with ``k = 2 / (period + 1)``.

    Example: ema([1,2,3,4,5], 3) == [None, None, 2.0, 3.0, 4.0]
      k = 2/(3+1) = 0.5
      ema[2] = (1+2+3)/3            = 2.0   (seed)
      ema[3] = 0.5*4 + 0.5*2        = 3.0
      ema[4] = 0.5*5 + 0.5*3        = 4.0
    """
    _check_period(period)
    return _mask_gaps(_smooth_seeded(_ffill(values), period, 2.0 / (period + 1)), values)


# --------------------------------------------------------------------------- #
# momentum
# --------------------------------------------------------------------------- #
def rsi(values: Sequence[float], period: int = 14) -> list[float | None]:
    """Wilder's Relative Strength Index.

    Price changes start at index 1, so the first RSI value lands at index
    `period`. Average gain/loss are seeded with the mean of the first `period`
    changes and then smoothed with ``alpha = 1/period``.

    A flat window (no gains, no losses) is reported as 50; a window with gains
    but no losses is 100. Both are the standard limiting values.
    """
    _check_period(period)
    filled = _ffill(values)
    n = len(filled)
    out: list[float | None] = [None] * n
    if n < 2:
        return out

    gains: list[float | None] = [None] * (n - 1)
    losses: list[float | None] = [None] * (n - 1)
    for i in range(1, n):
        prev, cur = filled[i - 1], filled[i]
        if prev is None or cur is None:
            continue
        d = cur - prev
        gains[i - 1] = d if d > 0 else 0.0
        losses[i - 1] = -d if d < 0 else 0.0

    avg_gain = _smooth_seeded(gains, period, 1.0 / period)
    avg_loss = _smooth_seeded(losses, period, 1.0 / period)
    for i in range(1, n):
        g, l = avg_gain[i - 1], avg_loss[i - 1]  # noqa: E741
        if g is None or l is None:
            continue
        if l == 0:
            out[i] = 100.0 if g > 0 else 50.0
        else:
            rs = g / l
            out[i] = 100.0 - 100.0 / (1.0 + rs)
    return _mask_gaps(out, values)


def macd(values: Sequence[float], fast: int = 12, slow: int = 26,
         signal: int = 9) -> tuple[list[float | None], list[float | None], list[float | None]]:
    """MACD line, signal line and histogram.

    ``macd = ema(fast) - ema(slow)``; ``signal = ema(macd, signal)``;
    ``hist = macd - signal``. Each series is ``None`` during its own warm-up.
    """
    _check_period(fast)
    _check_period(slow)
    _check_period(signal)
    if fast >= slow:
        raise ValueError("macd requires fast < slow")

    filled = _ffill(values)
    n = len(filled)
    ema_fast = _smooth_seeded(filled, fast, 2.0 / (fast + 1))
    ema_slow = _smooth_seeded(filled, slow, 2.0 / (slow + 1))

    macd_line: list[float | None] = [None] * n
    for i in range(n):
        if ema_fast[i] is not None and ema_slow[i] is not None:
            macd_line[i] = ema_fast[i] - ema_slow[i]  # type: ignore[operator]

    signal_line = _smooth_seeded(macd_line, signal, 2.0 / (signal + 1))
    hist: list[float | None] = [None] * n
    for i in range(n):
        if macd_line[i] is not None and signal_line[i] is not None:
            hist[i] = macd_line[i] - signal_line[i]  # type: ignore[operator]
    return (_mask_gaps(macd_line, values), _mask_gaps(signal_line, values),
            _mask_gaps(hist, values))


# --------------------------------------------------------------------------- #
# volatility
# --------------------------------------------------------------------------- #
def _hlc(candle: Any) -> tuple[float | None, float | None, float | None]:
    """Pull (high, low, close) out of a Candle object or a dict."""
    if isinstance(candle, dict):
        h, l, c = candle.get("h"), candle.get("l"), candle.get("c")  # noqa: E741
    else:
        h = getattr(candle, "h", None)
        l = getattr(candle, "l", None)  # noqa: E741
        c = getattr(candle, "c", None)
    return (float(h) if _is_num(h) else None,
            float(l) if _is_num(l) else None,
            float(c) if _is_num(c) else None)


def atr(candles: Sequence[Any], period: int = 14) -> list[float | None]:
    """Wilder's Average True Range.

    ``TR = max(high-low, |high-prev_close|, |low-prev_close|)``. The first TR is
    undefined (no previous close), so with period `p` the first ATR lands at
    index `p`. Accepts Candle objects or ``{h,l,c}`` dicts.
    """
    _check_period(period)
    n = len(candles or [])
    tr: list[float | None] = [None] * n
    valid: list[bool] = [False] * n
    prev_close: float | None = None
    for i, cand in enumerate(candles or []):
        h, l, c = _hlc(cand)  # noqa: E741
        if h is not None and l is not None and c is not None:
            valid[i] = True
            if prev_close is not None:
                tr[i] = max(h - l, abs(h - prev_close), abs(l - prev_close))
        prev_close = c if c is not None else prev_close
    out = _smooth_seeded(tr, period, 1.0 / period)
    for i in range(n):
        if not valid[i]:
            out[i] = None
    return out
