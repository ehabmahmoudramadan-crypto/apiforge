import type { ApiRequest, Environment, PerfSample, PerfSummary } from './types';
import { send } from './http';

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index];
}

export interface PerfOptions {
  iterations: number;
  concurrency: number;
  timeoutMs?: number;
  onSample?: (sample: PerfSample) => void;
}

/**
 * Fires the same request N times at a fixed concurrency and keeps every timing.
 * The numbers are this browser's own round trips; there is no server behind them.
 */
export async function runPerf(req: ApiRequest, env: Environment | undefined, options: PerfOptions): Promise<PerfSummary> {
  const iterations = Math.max(1, Math.min(200, Math.floor(options.iterations)));
  const concurrency = Math.max(1, Math.min(20, Math.floor(options.concurrency)));
  const samples: PerfSample[] = [];
  const t0 = performance.now();
  let cursor = 0;

  const worker = async () => {
    while (true) {
      const index = cursor;
      cursor += 1;
      if (index >= iterations) return;
      const started = performance.now();
      const { result } = await send(req, env, { timeoutMs: options.timeoutMs ?? 15000 });
      const sample: PerfSample = {
        index,
        timeMs: Math.round(performance.now() - started),
        status: result.error ? null : result.status,
        ok: result.ok,
      };
      samples.push(sample);
      options.onSample?.(sample);
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, iterations) }, worker));

  const totalMs = Math.round(performance.now() - t0);
  const durations = samples.map((s) => s.timeMs).sort((a, b) => a - b);
  const sum = durations.reduce((acc, value) => acc + value, 0);
  const statusCounts: Record<string, number> = {};
  for (const sample of samples) {
    const key = sample.status === null ? 'network error' : String(sample.status);
    statusCounts[key] = (statusCounts[key] ?? 0) + 1;
  }

  return {
    iterations,
    concurrency,
    totalMs,
    mean: durations.length ? Math.round(sum / durations.length) : 0,
    min: durations[0] ?? 0,
    max: durations[durations.length - 1] ?? 0,
    p50: percentile(durations, 50),
    p90: percentile(durations, 90),
    p95: percentile(durations, 95),
    p99: percentile(durations, 99),
    rps: totalMs > 0 ? Math.round((samples.length / totalMs) * 1000 * 10) / 10 : 0,
    failures: samples.filter((s) => !s.ok).length,
    samples: [...samples].sort((a, b) => a.index - b.index),
    statusCounts,
  };
}

export function histogram(samples: PerfSample[], buckets = 16): Array<{ from: number; to: number; count: number }> {
  if (samples.length === 0) return [];
  const values = samples.map((s) => s.timeMs);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const size = span / buckets;
  const out = Array.from({ length: buckets }, (_, index) => ({
    from: Math.round(min + index * size),
    to: Math.round(min + (index + 1) * size),
    count: 0,
  }));
  for (const value of values) {
    const index = Math.min(buckets - 1, Math.floor((value - min) / size));
    out[index].count += 1;
  }
  return out;
}
