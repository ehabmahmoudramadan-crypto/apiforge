import { useState } from 'react';
import type { ApiRequest, AuthProbeResult, Environment } from '../lib/types';
import { probeAuth } from '../lib/authprobe';
import { Key, Play, Shield, Alert, Check, Cross } from './icons';
import { EmptyState } from './ui';

interface Props {
  request: ApiRequest;
  environment: Environment | undefined;
}

function glyphFor(verdict: AuthProbeResult['verdict']) {
  if (verdict === 'protected') return <Check size={22} />;
  if (verdict === 'open') return <Alert size={22} />;
  if (verdict === 'inconclusive') return <Key size={22} />;
  return <Cross size={22} />;
}

export function AuthPanel({ request, environment }: Props) {
  const [result, setResult] = useState<AuthProbeResult | null>(null);
  const [running, setRunning] = useState(false);

  const run = async () => {
    setRunning(true);
    try {
      setResult(await probeAuth(request, environment));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <div className="panel">
        <div className="panel-title">
          <h2>Auth audit</h2>
          <span className="hint">two calls, one answer</span>
        </div>
        <p className="panel-lead">
          This sends the selected request twice: once exactly as saved, and once with the credential stripped out. If
          both succeed, the endpoint is answering anonymous callers and the credential is doing nothing. That comparison
          is the whole test, and the verdict is only what the server returned.
        </p>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 6 }}>
          <button type="button" className="btn btn-primary" onClick={run} disabled={running}>
            <Play size={11} /> {running ? 'Probing' : 'Run auth audit'}
          </button>
          <span className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>
            auth: {request.auth.kind === 'none' ? 'none configured' : request.auth.kind}
          </span>
        </div>

        {request.auth.kind === 'none' ? (
          <div className="notice" style={{ margin: '12px 0 0' }}>
            <Shield size={13} />
            <span>
              <b>No credential is set on this request.</b> The probe will send two anonymous calls and report that it
              cannot compare anything. Open the Auth tab and add a token or key first.
            </span>
          </div>
        ) : null}
      </div>

      {result ? (
        <div className="panel">
          <div className={`verdict ${result.verdict}`}>
            <span style={{ color: result.verdict === 'protected' ? 'var(--mint)' : result.verdict === 'open' ? 'var(--amber)' : 'var(--rose)' }}>
              {glyphFor(result.verdict)}
            </span>
            <div>
              <h3>{result.headline}</h3>
              <p>{result.detail}</p>
            </div>
          </div>

          <table className="plain">
            <thead>
              <tr>
                <th>Call</th>
                <th style={{ width: 90 }}>Status</th>
                <th style={{ width: 90 }}>Time</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>With credential</td>
                <td className="num">{result.authed.status ?? 'none'}</td>
                <td className="num">{result.authed.timeMs}ms</td>
                <td style={{ color: result.authed.error ? 'var(--rose)' : 'var(--muted)' }}>
                  {result.authed.error ?? (result.authed.ok ? 'accepted' : 'rejected')}
                </td>
              </tr>
              <tr>
                <td>Without credential</td>
                <td className="num">{result.anonymous.status ?? 'none'}</td>
                <td className="num">{result.anonymous.timeMs}ms</td>
                <td style={{ color: result.anonymous.error ? 'var(--rose)' : 'var(--muted)' }}>
                  {result.anonymous.error ?? (result.anonymous.ok ? 'accepted' : 'rejected')}
                </td>
              </tr>
            </tbody>
          </table>

          <p style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 12, lineHeight: 1.6 }}>
            A 200 without a credential is not automatically a vulnerability. The endpoint may be intentionally public,
            or the credential may be checked by something this request does not reach. The probe tells you what to look
            at next; it does not decide severity for you.
          </p>
        </div>
      ) : !running ? (
        <EmptyState
          icon={<Shield size={16} />}
          title="Nothing audited yet"
          body="Run the audit against an endpoint that requires auth and one that does not, and the difference between the two answers is the finding."
        />
      ) : null}
    </div>
  );
}
