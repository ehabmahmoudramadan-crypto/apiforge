import type { ApiRequest, AuthProbeResult, Environment } from './types';
import { send } from './http';

/**
 * Sends the same request twice: once as saved, once with the credential
 * stripped. If both succeed, the endpoint is answering anonymous callers and
 * the credential is doing nothing. That comparison is the test; the verdict is
 * whatever the server actually returned.
 */
export async function probeAuth(req: ApiRequest, env: Environment | undefined): Promise<AuthProbeResult> {
  const withAuth = await send(req, env, { timeoutMs: 15000 });
  const without = await send(req, env, { timeoutMs: 15000, stripAuth: true });

  const authed = {
    status: withAuth.result.error ? null : withAuth.result.status,
    ok: withAuth.result.ok,
    timeMs: withAuth.result.timeMs,
    error: withAuth.result.error,
  };
  const anonymous = {
    status: without.result.error ? null : without.result.status,
    ok: without.result.ok,
    timeMs: without.result.timeMs,
    error: without.result.error,
  };

  const hasCredential = req.auth.kind !== 'none' && (req.auth.token !== '' || req.auth.username !== '');

  if (authed.error || anonymous.error) {
    return {
      authed,
      anonymous,
      verdict: 'inconclusive',
      headline: 'The probe could not complete',
      detail: authed.error ?? anonymous.error ?? 'One of the two calls never got a response.',
    };
  }
  if (!hasCredential) {
    return {
      authed,
      anonymous,
      verdict: 'inconclusive',
      headline: 'No credential configured',
      detail: 'This request has no auth set, so both calls were anonymous. Add a token or key to compare authenticated and anonymous behaviour.',
    };
  }
  if (anonymous.status !== null && anonymous.status >= 400 && authed.ok) {
    return {
      authed,
      anonymous,
      verdict: 'protected',
      headline: 'Protected',
      detail: `Anonymous call returned ${anonymous.status}, the authenticated call returned ${authed.status}. The endpoint enforces the credential.`,
    };
  }
  if (anonymous.ok && authed.ok) {
    return {
      authed,
      anonymous,
      verdict: 'open',
      headline: 'Answering anonymous callers',
      detail: `Both calls returned ${authed.status}. Either the endpoint is public or it is not checking the credential this request sends. Worth confirming by hand before writing it up.`,
    };
  }
  if (!authed.ok && anonymous.status !== null && anonymous.status >= 400) {
    return {
      authed,
      anonymous,
      verdict: 'rejected',
      headline: 'Credential rejected',
      detail: `The authenticated call returned ${authed.status} and so did the anonymous one. The token may be expired, or the request is malformed for reasons unrelated to auth.`,
    };
  }
  return {
    authed,
    anonymous,
    verdict: 'broken',
    headline: 'Authenticated call failed while anonymous passed',
    detail: `Authenticated ${authed.status ?? 'no response'}, anonymous ${anonymous.status ?? 'no response'}. That is the opposite of what a protected endpoint should do.`,
  };
}
