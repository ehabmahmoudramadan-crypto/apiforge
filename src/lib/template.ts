import type { Environment, Pair } from './types';

export interface Resolved {
  text: string;
  usedVars: string[];
  missing: string[];
}

const VAR = /\{\{\s*([\w.-]+)\s*\}\}/g;

export function envMap(env: Environment | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!env) return map;
  for (const pair of env.vars) {
    if (!pair.enabled || !pair.key.trim()) continue;
    map[pair.key.trim()] = pair.value;
  }
  return map;
}

export function resolve(text: string, env: Environment | undefined): Resolved {
  const map = envMap(env);
  const usedVars: string[] = [];
  const missing: string[] = [];
  const out = text.replace(VAR, (whole, name: string) => {
    if (Object.prototype.hasOwnProperty.call(map, name)) {
      if (!usedVars.includes(name)) usedVars.push(name);
      return map[name];
    }
    if (!missing.includes(name)) missing.push(name);
    return whole;
  });
  return { text: out, usedVars, missing };
}

/** Pairs that survive the enable switch, with values resolved against the environment. */
export function resolvePairs(pairs: Pair[], env: Environment | undefined): { pairs: Pair[]; missing: string[] } {
  const missing: string[] = [];
  const out = pairs
    .filter((p) => p.enabled && p.key.trim() !== '')
    .map((p) => {
      const key = resolve(p.key, env);
      const value = resolve(p.value, env);
      missing.push(...key.missing, ...value.missing);
      return { ...p, key: key.text, value: value.text };
    });
  return { pairs: out, missing: Array.from(new Set(missing)) };
}

/** A rough list of every variable a request touches, used to warn before a run. */
export function varsInRequest(url: string, headers: Pair[], body: string): string[] {
  const found = new Set<string>();
  const scan = (text: string) => {
    for (const match of text.matchAll(VAR)) found.add(match[1]);
  };
  scan(url);
  headers.forEach((h) => {
    scan(h.key);
    scan(h.value);
  });
  scan(body);
  return Array.from(found);
}

export function buildUrl(url: string, params: Pair[], env: Environment | undefined): { url: string; missing: string[] } {
  const resolved = resolve(url, env);
  const missing = [...resolved.missing];
  let parsed: URL;
  try {
    parsed = new URL(resolved.text);
  } catch {
    return { url: resolved.text, missing };
  }
  for (const pair of params) {
    if (!pair.enabled || !pair.key.trim()) continue;
    const key = resolve(pair.key, env);
    const value = resolve(pair.value, env);
    missing.push(...key.missing, ...value.missing);
    parsed.searchParams.set(key.text, value.text);
  }
  return { url: parsed.toString(), missing: Array.from(new Set(missing)) };
}
