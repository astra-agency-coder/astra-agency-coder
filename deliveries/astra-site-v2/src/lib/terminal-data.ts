import snapshot from "@/data/terminal-snapshot.json";
import type { Analysis, SourceHealth, Timeframe } from "./terminal-types";

const BASE = process.env.ASTRA_ENGINE_BASE ?? "http://127.0.0.1:12001";

/**
 * Server-side initial payload for the terminal. Prefers the live engine, falls
 * back to the captured snapshot. Runs on the server so the browser never talks
 * to the engine origin, and so the first paint already has real numbers.
 */
export async function getInitialAnalysis(tf: Timeframe): Promise<Analysis | null> {
  try {
    const r = await fetch(`${BASE}/api/analysis?tf=${encodeURIComponent(tf)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as Analysis;
  } catch {
    const snap = snapshot as unknown as { analysis: Record<string, Analysis>; captured_at: string };
    const a = snap.analysis[tf] ?? snap.analysis["1h"];
    return a ? { ...a, source: "snapshot" } : null;
  }
}

export async function getInitialSources(): Promise<SourceHealth[] | null> {
  try {
    const r = await fetch(`${BASE}/api/health/sources`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { sources?: SourceHealth[] };
    return j.sources ?? null;
  } catch {
    const snap = snapshot as unknown as { sources?: SourceHealth[] };
    return snap.sources ?? null;
  }
}
