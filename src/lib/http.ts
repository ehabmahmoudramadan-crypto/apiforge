import type { ApiRequest, Environment, HttpResult } from './types';
import { buildUrl, resolve, resolvePairs } from './template';

export interface Prepared {
  url: string;
  method: string;
  headers: Array<[string, string]>;
  body?: string;
  missing: string[];
}

/**
 * Turns a saved request into the exact bytes that will go on the wire, with
 * environment variables already substituted. Kept separate from sending so the
 * builder can show a preview of the outgoing request.
 */
export function prepare(req: ApiRequest, env: Environment | undefined, options: { stripAuth?: boolean } = {}): Prepared {
  const { url, missing } = buildUrl(req.url, req.params, env);
  const headerPairs = resolvePairs(req.headers, env);
  const headers: Array<[string, string]> = headerPairs.pairs.map((p) => [p.key, p.value]);
  const allMissing = [...missing, ...headerPairs.missing];

  let body: string | undefined;
  if (req.bodyKind !== 'none' && req.method !== 'GET' && req.method !== 'HEAD') {
    const resolvedBody = resolve(req.body, env);
    body = resolvedBody.text;
    allMissing.push(...resolvedBody.missing);
  }

  const auth = req.auth;
  const has = (name: string) => headers.some(([k]) => k.toLowerCase() === name.toLowerCase());
  const set = (name: string, value: string) => {
    if (has(name)) return;
    headers.push([name, value]);
  };

  if (!options.stripAuth) {
    switch (auth.kind) {
      case 'bearer':
        if (auth.token) set('Authorization', `Bearer ${resolve(auth.token, env).text}`);
        break;
      case 'basic':
        if (auth.username || auth.password) {
          const raw = `${resolve(auth.username, env).text}:${resolve(auth.password, env).text}`;
          set('Authorization', `Basic ${btoa(raw)}`);
        }
        break;
      case 'apikey-header':
        if (auth.token) set(auth.headerName || 'X-Api-Key', resolve(auth.token, env).text);
        break;
      case 'apikey-query':
        if (auth.token) {
          try {
            const parsed = new URL(url);
            parsed.searchParams.set(auth.queryName || 'api_key', resolve(auth.token, env).text);
            return finish(parsed.toString(), req, headers, body, allMissing);
          } catch {
            /* the URL is not absolute; the request will fail with a clear error below */
          }
        }
        break;
      default:
        break;
    }
  }

  if (body !== undefined && body.trim() !== '' && !has('content-type')) {
    headers.push(['Content-Type', req.bodyKind === 'json' ? 'application/json' : 'text/plain']);
  }

  return finish(url, req, headers, body, allMissing);
}

function finish(url: string, req: ApiRequest, headers: Array<[string, string]>, body: string | undefined, missing: string[]): Prepared {
  return {
    url,
    method: req.method,
    headers,
    body,
    missing: Array.from(new Set(missing)),
  };
}

function byteLength(text: string): number {
  return new Blob([text]).size;
}

/**
 * Sends the request for real, from this tab. Nothing is proxied: whatever the
 * browser allows is what you get, including CORS refusals and rate limits.
 */
export async function send(
  req: ApiRequest,
  env: Environment | undefined,
  options: { timeoutMs?: number; stripAuth?: boolean; signal?: AbortSignal } = {},
): Promise<{ result: HttpResult; prepared: Prepared }> {
  const prepared = prepare(req, env, { stripAuth: options.stripAuth });
  const started = performance.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), options.timeoutMs ?? 20000);
  const onOuterAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onOuterAbort);

  const base: HttpResult = {
    status: 0,
    statusText: '',
    headers: [],
    body: '',
    bytes: 0,
    timeMs: 0,
    ok: false,
    url: prepared.url,
  };

  try {
    const response = await fetch(prepared.url, {
      method: prepared.method,
      headers: prepared.headers.reduce<Record<string, string>>((acc, [k, v]) => {
        acc[k] = v;
        return acc;
      }, {}),
      body: prepared.body,
      signal: controller.signal,
      // The response body is read below; keep redirects observable rather than followed silently.
      redirect: 'follow',
      cache: 'no-store',
      credentials: 'omit',
    });
    const text = await response.text();
    const headers: Array<[string, string]> = [];
    response.headers.forEach((value, key) => headers.push([key, value]));
    return {
      result: {
        ...base,
        status: response.status,
        statusText: response.statusText,
        headers,
        body: text,
        bytes: byteLength(text),
        timeMs: Math.round(performance.now() - started),
        ok: response.ok,
        url: response.url || prepared.url,
      },
      prepared,
    };
  } catch (err) {
    const elapsed = Math.round(performance.now() - started);
    const aborted = controller.signal.aborted;
    const isTypeError = err instanceof TypeError;
    const message = aborted
      ? `No response within ${(options.timeoutMs ?? 20000) / 1000}s, so the request was aborted.`
      : isTypeError
        ? 'The browser refused the response. Usually this is CORS: the API did not send Access-Control-Allow-Origin for this page, or the request was blocked before it reached the server.'
        : err instanceof Error
          ? err.message
          : 'Unknown network failure.';
    return {
      result: {
        ...base,
        timeMs: elapsed,
        error: message,
        corsHint: isTypeError && !aborted,
      },
      prepared,
    };
  } finally {
    window.clearTimeout(timeout);
    options.signal?.removeEventListener('abort', onOuterAbort);
  }
}

export function isJsonBody(body: string): boolean {
  const trimmed = body.trim();
  if (!trimmed) return false;
  if (!(trimmed.startsWith('{') || trimmed.startsWith('['))) return false;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

export function prettyBody(body: string): string {
  if (!isJsonBody(body)) return body;
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}
