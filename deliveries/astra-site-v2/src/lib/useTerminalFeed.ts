"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Analysis, SourceHealth, Timeframe } from "@/lib/terminal-types";

type FeedState = {
  data: Analysis | null;
  sources: SourceHealth[] | null;
  loading: boolean;
  error: string | null;
  updatedAt: string | null;
  live: boolean;
};

const POLL_MS = 20000;

/**
 * Client feed for the terminal. Fetches through the site's own /api/terminal
 * proxy (never the engine origin), so the browser stays same-origin and the
 * engine can stay bound to localhost. Falls back to the captured snapshot when
 * the engine is unreachable, and says so instead of pretending to be live.
 */
export function useTerminalFeed(tf: Timeframe, initial: Analysis | null) {
  const [state, setState] = useState<FeedState>({
    data: initial,
    sources: null,
    loading: initial === null,
    error: null,
    updatedAt: initial?.generated_at ?? null,
    live: initial?.source === "live",
  });
  const tfRef = useRef(tf);
  tfRef.current = tf;

  const load = useCallback(async (which: Timeframe) => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const [aRes, sRes] = await Promise.all([
        fetch(`/api/terminal?path=analysis&tf=${encodeURIComponent(which)}`, { cache: "no-store" }),
        fetch(`/api/terminal?path=health/sources`, { cache: "no-store" }),
      ]);
      if (!aRes.ok) throw new Error(String(aRes.status));
      const analysis = (await aRes.json()) as Analysis;
      const sources = sRes.ok
        ? ((await sRes.json()) as { sources?: SourceHealth[] }).sources ?? null
        : null;
      setState({
        data: analysis,
        sources,
        loading: false,
        error: null,
        updatedAt: analysis.generated_at ?? new Date().toISOString(),
        live: analysis.source === "live" && !(analysis as { stale?: boolean }).stale,
      });
    } catch (e) {
      setState((s) => ({
        ...s,
        loading: false,
        error: e instanceof Error ? e.message : "feed error",
      }));
    }
  }, []);

  // Reload whenever the timeframe changes.
  useEffect(() => {
    void load(tf);
  }, [tf, load]);

  // Poll on an interval; pause while the tab is hidden to spare the engine.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(tfRef.current);
    }, POLL_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") void load(tfRef.current);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  const retry = useCallback(() => void load(tfRef.current), [load]);
  return { ...state, retry };
}
