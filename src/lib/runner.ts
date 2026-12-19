import type { ApiRequest, Collection, Environment, RequestOutcome, RunRecord } from './types';
import { evaluateAll } from './assertions';
import { send } from './http';

export function flatten(collection: Collection): Array<{ folder: string; request: ApiRequest }> {
  const out: Array<{ folder: string; request: ApiRequest }> = [];
  for (const folder of collection.folders) {
    for (const request of folder.requests) out.push({ folder: folder.name, request });
  }
  return out;
}

export function assertionCount(collection: Collection): number {
  return flatten(collection).reduce((sum, item) => sum + item.request.assertions.filter((a) => a.enabled).length, 0);
}

export interface RunProgress {
  done: number;
  total: number;
  current: string;
}

/**
 * Runs every request in a collection in order, for real, and records what came
 * back. Sequential on purpose: a suite that fires in parallel hides which call
 * made a later one fail.
 */
export async function runCollection(
  collection: Collection,
  env: Environment | undefined,
  options: {
    onProgress?: (progress: RunProgress) => void;
    shouldStop?: () => boolean;
    delayMs?: number;
    timeoutMs?: number;
  } = {},
): Promise<RunRecord> {
  const items = flatten(collection);
  const outcomes: RequestOutcome[] = [];
  const startedAt = new Date();
  const t0 = performance.now();

  for (let index = 0; index < items.length; index += 1) {
    if (options.shouldStop?.()) break;
    const { request } = items[index];
    options.onProgress?.({ done: index, total: items.length, current: request.name });
    const { result } = await send(request, env, { timeoutMs: options.timeoutMs ?? 20000 });
    outcomes.push({
      requestId: request.id,
      requestName: request.name,
      method: request.method,
      url: result.url,
      status: result.error ? null : result.status,
      statusText: result.error ? 'network error' : result.statusText,
      timeMs: result.timeMs,
      bytes: result.bytes,
      ok: result.ok,
      error: result.error,
      assertions: evaluateAll(request.assertions, result),
    });
    if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
  }

  return {
    id: `run-${startedAt.getTime()}`,
    collectionId: collection.id,
    collectionName: collection.name,
    environmentName: env?.name ?? 'no environment',
    startedAt: startedAt.toISOString(),
    durationMs: Math.round(performance.now() - t0),
    outcomes,
  };
}

export interface CoverageRow {
  requestId: string;
  name: string;
  method: string;
  assertions: number;
  lastStatus: number | null;
  covered: boolean;
}

export interface CoverageReport {
  endpoints: number;
  endpointsWithAssertions: number;
  assertions: number;
  coveragePercent: number;
  methods: Record<string, number>;
  uncovered: string[];
  thin: string[];
  rows: CoverageRow[];
}

/** What the suite actually checks, measured from the collection rather than claimed. */
export function coverage(collection: Collection, run?: RunRecord): CoverageReport {
  const items = flatten(collection);
  const methods: Record<string, number> = {};
  const rows: CoverageRow[] = [];
  let endpointsWithAssertions = 0;
  let assertions = 0;

  for (const { request } of items) {
    const enabled = request.assertions.filter((a) => a.enabled).length;
    assertions += enabled;
    if (enabled > 0) endpointsWithAssertions += 1;
    methods[request.method] = (methods[request.method] ?? 0) + 1;
    const outcome = run?.outcomes.find((o) => o.requestId === request.id);
    rows.push({
      requestId: request.id,
      name: request.name,
      method: request.method,
      assertions: enabled,
      lastStatus: outcome?.status ?? null,
      covered: enabled > 0,
    });
  }

  const endpoints = items.length;
  return {
    endpoints,
    endpointsWithAssertions,
    assertions,
    coveragePercent: endpoints === 0 ? 0 : Math.round((endpointsWithAssertions / endpoints) * 100),
    methods,
    uncovered: rows.filter((r) => !r.covered).map((r) => r.name),
    thin: rows.filter((r) => r.covered && r.assertions < 2).map((r) => r.name),
    rows,
  };
}

export interface RegressionEntry {
  requestId: string;
  name: string;
  change: 'status' | 'assertion' | 'recovered' | 'slower';
  before: string;
  after: string;
}

/** Compares two runs of the same collection and reports only what moved. */
export function regression(previous: RunRecord, current: RunRecord): RegressionEntry[] {
  const entries: RegressionEntry[] = [];
  for (const now of current.outcomes) {
    const then = previous.outcomes.find((o) => o.requestId === now.requestId);
    if (!then) continue;
    if (then.status !== now.status) {
      const change = then.ok === false && now.ok === true ? 'recovered' : 'status';
      entries.push({
        requestId: now.requestId,
        name: now.requestName,
        change,
        before: `${then.status ?? 'no response'}`,
        after: `${now.status ?? 'no response'}`,
      });
      continue;
    }
    const broke = now.assertions.filter((a) => {
      const before = then.assertions.find((b) => b.assertionId === a.assertionId);
      return before?.passed === true && a.passed === false;
    });
    if (broke.length > 0) {
      entries.push({
        requestId: now.requestId,
        name: now.requestName,
        change: 'assertion',
        before: 'passing',
        after: broke.map((a) => a.label).join(', '),
      });
      continue;
    }
    if (then.timeMs > 0 && now.timeMs > then.timeMs * 1.6 && now.timeMs - then.timeMs > 150) {
      entries.push({
        requestId: now.requestId,
        name: now.requestName,
        change: 'slower',
        before: `${then.timeMs}ms`,
        after: `${now.timeMs}ms`,
      });
    }
  }
  return entries;
}

export function summarise(run: RunRecord): { passed: number; failed: number; total: number; requests: number } {
  let passed = 0;
  let failed = 0;
  for (const outcome of run.outcomes) {
    for (const assertion of outcome.assertions) {
      if (assertion.passed) passed += 1;
      else failed += 1;
    }
  }
  return { passed, failed, total: passed + failed, requests: run.outcomes.length };
}
