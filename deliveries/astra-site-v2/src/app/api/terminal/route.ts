import { NextResponse, connection } from "next/server";

/**
 * Read-only proxy to the Astra Trading engine (FastAPI on :12001).
 *
 * The browser must never hit the engine origin directly: the engine binds
 * localhost and has no CORS story for the site. This route forwards the request
 * server-side and, if the engine is unreachable, serves the captured snapshot
 * so the terminal still shows real (clearly stale) numbers.
 */
import snapshot from "@/data/terminal-snapshot.json";

const BASE = process.env.ASTRA_ENGINE_BASE ?? "http://127.0.0.1:12001";

function pickFallback(path: string, tf: string) {
  const snap = snapshot as unknown as {
    analysis: Record<string, unknown>;
    sources: unknown;
    captured_at: string;
  };
  if (path === "analysis") {
    const a = snap.analysis[tf] ?? snap.analysis["1h"];
    return { ...(a as object), source: "snapshot", stale: true, generated_at: snap.captured_at };
  }
  if (path === "health/sources") {
    return { sources: snap.sources, stale: true, generated_at: snap.captured_at };
  }
  return { stale: true, generated_at: snap.captured_at };
}

export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url);
  const path = url.searchParams.get("path") ?? "analysis";
  const tf = url.searchParams.get("tf") ?? "1h";

  const target = `${BASE}/api/${path}${path === "analysis" ? `?tf=${encodeURIComponent(tf)}` : ""}`;
  try {
    const r = await fetch(target, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    return NextResponse.json(j, { headers: { "x-astra-source": "engine" } });
  } catch {
    return NextResponse.json(pickFallback(path, tf), {
      headers: { "x-astra-source": "snapshot" },
    });
  }
}
