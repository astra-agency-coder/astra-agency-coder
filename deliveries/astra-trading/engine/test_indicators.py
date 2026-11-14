#!/usr/bin/env python3
"""Astra Trading — indicator math tests.

Hand-computed expected values on tiny series, with the arithmetic shown in the
comments so a reviewer can check the test itself, not just the code. No network.

Run: python3 test_indicators.py
"""
from __future__ import annotations

import math
import sys

from indicators import atr, ema, macd, rsi, sma, volume_ma

PASS, FAIL = 0, 0
FAILURES: list[str] = []


def check(name: str, cond: bool, detail: str = ""):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  PASS  {name}")
    else:
        FAIL += 1
        FAILURES.append(name)
        print(f"  FAIL  {name}  {detail}")


def close_to(got, want, tol=1e-6) -> bool:
    if got is None or want is None:
        return got is want
    return abs(got - want) <= tol


def seq_close_to(got: list, want: list, tol=1e-6) -> bool:
    if len(got) != len(want):
        return False
    return all(close_to(g, w, tol) for g, w in zip(got, want))


def candle(h, l, c, v=100):  # noqa: E741
    return {"h": h, "l": l, "c": c, "v": v}


def rejects(fn) -> bool:
    try:
        fn()
    except ValueError:
        return True
    return False


# --------------------------------------------------------------------------- #
print("== SMA ==")
# [1,2,3,4,5] period 3 -> means of the last 3: (1+2+3)/3=2, (2+3+4)/3=3, (3+4+5)/3=4
check("sma([1..5],3)", seq_close_to(sma([1, 2, 3, 4, 5], 3), [None, None, 2, 3, 4]),
      f"{sma([1,2,3,4,5],3)}")
check("sma shorter than period -> all None", seq_close_to(sma([1, 2], 3), [None, None]))
check("sma length preserved", len(sma([1, 2, 3, 4, 5, 6], 4)) == 6)
check("sma empty -> empty", sma([], 3) == [])

print("== EMA ==")
# [1,2,3,4,5] period 3, k = 2/(3+1) = 0.5, seed = SMA(1,2,3) = 2
#   ema[2] = 2                         (seed)
#   ema[3] = 0.5*4 + 0.5*2 = 3.0
#   ema[4] = 0.5*5 + 0.5*3 = 4.0
check("ema([1..5],3)", seq_close_to(ema([1, 2, 3, 4, 5], 3), [None, None, 2, 3, 4]),
      f"{ema([1,2,3,4,5],3)}")
check("ema length preserved", len(ema([1, 2, 3, 4, 5, 6, 7], 3)) == 7)
check("ema warm-up is None not 0", ema([1, 2, 3, 4, 5], 3)[:2] == [None, None])

print("== RSI (Wilder) ==")
# closes [10,11,12,11,10,11], period 3. Changes: +1,+1,-1,-1,+1
#   gains  = [1, 1, 0, 0, 1]
#   losses = [0, 0, 1, 1, 0]
#   seed (idx 0..2): avgGain = (1+1+0)/3 = 2/3, avgLoss = (0+0+1)/3 = 1/3
#     idx3: RS = (2/3)/(1/3) = 2      -> RSI = 100 - 100/(1+2)  = 66.666667
#   Wilder step on change idx3 (-1):
#     avgGain = (2/3*2 + 0)/3 = 4/9 ; avgLoss = (1/3*2 + 1)/3 = 5/9
#     idx4: RS = (4/9)/(5/9) = 0.8    -> RSI = 100 - 100/1.8    = 44.444444
#   Wilder step on change idx4 (+1):
#     avgGain = (4/9*2 + 1)/3 = 17/27 ; avgLoss = (5/9*2 + 0)/3 = 10/27
#     idx5: RS = (17/27)/(10/27) = 1.7 -> RSI = 100 - 100/2.7    = 62.962963
rsi_got = rsi([10, 11, 12, 11, 10, 11], 3)
check("rsi([10,11,12,11,10,11],3)",
      seq_close_to(rsi_got, [None, None, None, 66.666667, 44.444444, 62.962963], tol=1e-5),
      f"{rsi_got}")
# Monotonic rise: no losses at all -> RSI pinned at 100 once defined.
check("rsi all-gains -> 100", seq_close_to(rsi([1, 2, 3, 4, 5, 6], 3),
                                           [None, None, None, 100, 100, 100]))
# Flat series: no gains and no losses -> 50 (not 0, not 100).
check("rsi flat -> 50", seq_close_to(rsi([7, 7, 7, 7, 7], 3), [None, None, None, 50, 50]))
check("rsi length preserved", len(rsi([1, 2, 3, 4, 5], 2)) == 5)

print("== MACD ==")
# closes [10,10,10,20,20,20], fast=2, slow=3, signal=2
#   EMA2: k=2/3; seed idx1=(10+10)/2=10
#     idx2=10 ; idx3=2/3*20+1/3*10=50/3=16.666667
#     idx4=2/3*20+1/3*(50/3)=170/9=18.888889
#     idx5=2/3*20+1/3*(170/9)=530/27=19.629630
#   EMA3: k=1/2; seed idx2=(10+10+10)/3=10
#     idx3=0.5*20+0.5*10=15 ; idx4=0.5*20+0.5*15=17.5 ; idx5=0.5*20+0.5*17.5=18.75
#   MACD = EMA2-EMA3: idx2=0, idx3=5/3=1.666667, idx4=25/18=1.388889, idx5=95/108=0.879630
#   signal = EMA2(MACD): seed idx3=(0+5/3)/2=5/6=0.833333
#     idx4=2/3*(25/18)+1/3*(5/6)=65/54=1.203704
#     idx5=2/3*(95/108)+1/3*(65/54)=80/81=0.987654
#   hist = MACD-signal: idx3=5/6=0.833333, idx4=5/27=0.185185, idx5=-35/324=-0.108025
m_line, s_line, h_line = macd([10, 10, 10, 20, 20, 20], fast=2, slow=3, signal=2)
check("macd line", seq_close_to(m_line, [None, None, 0, 1.666667, 1.388889, 0.879630], tol=1e-5),
      f"{m_line}")
check("macd signal", seq_close_to(s_line, [None, None, None, 0.833333, 1.203704, 0.987654], tol=1e-5),
      f"{s_line}")
check("macd hist", seq_close_to(h_line, [None, None, None, 0.833333, 0.185185, -0.108025], tol=1e-5),
      f"{h_line}")
check("macd hist == macd - signal", all(
    (m is None or s is None or h is None) or close_to(h, m - s, 1e-9)
    for m, s, h in zip(m_line, s_line, h_line)))
check("macd hist warm-up None", h_line[:3] == [None, None, None])
check("macd default periods (12,26,9) length", len(macd(list(range(1, 61)))[0]) == 60)

print("== ATR (Wilder) ==")
# candles h/l/c (oldest->newest):
#   c0 (10,   9,   9.5) ; c1 (11,   9.5, 10.5) ; c2 (11.5, 10.5, 11)
#   c3 (12,   11,  11.5) ; c4 (13,   11.5, 12) ; c5 (12,   11,  11.5)
#   TR[i] = max(h-l, |h-prev_c|, |l-prev_c|), prev_c = previous close
#   TR1 = max(1.5, |11-9.5|, |9.5-9.5|) = 1.5
#   TR2 = max(1.0, |11.5-10.5|, |10.5-10.5|) = 1.0
#   TR3 = max(1.0, |12-11|, |11-11|) = 1.0
#   TR4 = max(1.5, |13-11.5|, |11.5-11.5|) = 1.5
#   TR5 = max(1.0, |12-12|, |11-12|) = 1.0
#   period 3, seed at idx3 = (1.5+1.0+1.0)/3 = 7/6 = 1.166667
#   idx4 = (7/6*2 + 1.5)/3 = 23/18 = 1.277778
#   idx5 = (23/18*2 + 1.0)/3 = 32/27 = 1.185185
candles = [candle(10, 9, 9.5), candle(11, 9.5, 10.5), candle(11.5, 10.5, 11),
           candle(12, 11, 11.5), candle(13, 11.5, 12), candle(12, 11, 11.5)]
atr_got = atr(candles, 3)
check("atr(candles,3)", seq_close_to(atr_got, [None, None, None, 1.166667, 1.277778, 1.185185], tol=1e-5),
      f"{atr_got}")
check("atr first TR undefined (None)", atr_got[0] is None)
check("atr length preserved", len(atr(candles, 3)) == len(candles))
check("atr warm-up None not 0", atr(candles, 3)[:3] == [None, None, None])
check("atr accepts Candle-like objects", atr(
    [type("C", (), {"h": 10, "l": 9, "c": 9.5})(), type("C", (), {"h": 11, "l": 10, "c": 10.5})()], 1
) == [None, 1.5], "atr object form")

print("== volume MA ==")
# [10,20,30,40,50] period 3 -> (10+20+30)/3=20, (20+30+40)/3=30, (30+40+50)/3=40
check("volume_ma([10..50],3)", seq_close_to(volume_ma([10, 20, 30, 40, 50], 3),
                                            [None, None, 20, 30, 40]),
      f"{volume_ma([10,20,30,40,50],3)}")
check("volume_ma default period 20", volume_ma([1.0] * 25)[:19] == [None] * 19
      and close_to(volume_ma([1.0] * 25)[19], 1.0))

print("== warm-up / robustness invariants ==")
data = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3]
series = [sma(data, 3), ema(data, 3), rsi(data, 3), volume_ma(data, 3),
          atr([candle(1, 1, 1)] * len(data), 3)]
check("every series same length as input", all(len(x) == len(data) for x in series)
      and len(macd(data)[0]) == len(data))
check("bad period rejected", rejects(lambda: sma([1, 2, 3], 0)) and rejects(lambda: ema([1], -1)))
check("macd fast>=slow rejected", rejects(lambda: macd([1, 2, 3], fast=5, slow=3)))
check("gaps stay None in output", ema([1, 2, None, 4, 5, 6], 3)[2] is None)


print(f"\nRESULT {PASS}/{PASS+FAIL} passed" + (f"  FAILURES={FAILURES}" if FAILURES else ""))
sys.exit(1 if FAIL else 0)
