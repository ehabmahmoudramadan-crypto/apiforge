import { useState } from 'react';
import type { AssertionOutcome, HttpResult } from '../lib/types';
import type { Prepared } from '../lib/http';
import { prettyBody } from '../lib/http';
import { Check, Cross, Play, Clock } from './icons';
import { CopyButton, EmptyState, InlineError, JsonView, useCountUp } from './ui';

interface Props {
  summary: { endpoints: number; assertions: number; environments: number };
  result: HttpResult | null;
  prepared: Prepared | null;
  outcomes: AssertionOutcome[];
  sending: boolean;
  onSend: () => void;
}

type Tab = 'body' | 'headers' | 'assertions' | 'request';

function statusClass(result: HttpResult): string {
  if (result.error) return 'bad';
  if (result.status >= 200 && result.status < 300) return 'good';
  if (result.status >= 300 && result.status < 400) return 'warn';
  return 'bad';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function ResponseView({ summary, result, prepared, outcomes, sending, onSend }: Props) {
  const endpoints = useCountUp(summary.endpoints);
  const assertions = useCountUp(summary.assertions);
  const environments = useCountUp(summary.environments);
  const [tab, setTab] = useState<Tab>('body');
  const failed = outcomes.filter((o) => !o.passed).length;
  const bodyText = result ? prettyBody(result.body) : '';
  const isJson = result ? bodyText !== result.body || bodyText.trim().startsWith('{') || bodyText.trim().startsWith('[') : false;

  return (
    <section className="pane pane-response">
      <div className="pane-head">
        <span className="title">Response</span>
        {result ? (
          <>
            <span className={`status-hero ${statusClass(result)}`}>
              <span className="code">{result.error ? 'ERR' : result.status}</span>
              <span className="word">{result.error ? 'no response' : result.statusText || 'ok'}</span>
            </span>
            <div className="metric">
              <b>{result.timeMs}ms</b>
              <span>round trip</span>
            </div>
            <div className="metric">
              <b>{formatBytes(result.bytes)}</b>
              <span>body</span>
            </div>
            {outcomes.length > 0 ? (
              <div className="metric">
                <b style={{ color: failed ? 'var(--rose)' : 'var(--mint)' }}>
                  {outcomes.length - failed}/{outcomes.length}
                </b>
                <span>assertions</span>
              </div>
            ) : null}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
              <CopyButton text={result.body} label="Body" />
            </div>
          </>
        ) : (
          <span className="muted" style={{ fontSize: 12 }}>
            Nothing sent yet
          </span>
        )}
      </div>

      {result ? (
        <>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'body'} onClick={() => setTab('body')}>
              Body
            </button>
            <button type="button" role="tab" aria-selected={tab === 'headers'} onClick={() => setTab('headers')}>
              Headers <span className="badge">{result.headers.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={tab === 'assertions'} onClick={() => setTab('assertions')}>
              Assertions{' '}
              {outcomes.length > 0 ? (
                <span className={`badge ${failed ? 'bad' : 'good'}`}>{failed ? `${failed} failing` : 'all pass'}</span>
              ) : null}
            </button>
            <button type="button" role="tab" aria-selected={tab === 'request'} onClick={() => setTab('request')}>
              Request
            </button>
          </div>

          <div className="pane-body">
            {result.error ? <InlineError message={result.error} /> : null}

            {tab === 'body' ? (
              result.body === '' ? (
                <EmptyState
                  icon={<Clock size={16} />}
                  title="The response had no body"
                  body="That is normal for 204 No Content and for most HEAD requests. The status line above is the whole answer."
                />
              ) : isJson ? (
                <JsonView text={bodyText} />
              ) : (
                <pre className="code-block wrap">{result.body}</pre>
              )
            ) : null}

            {tab === 'headers' ? (
              result.headers.length === 0 ? (
                <EmptyState
                  icon={<Clock size={16} />}
                  title="No headers were visible"
                  body="A cross-origin response only exposes the headers the API lists in Access-Control-Expose-Headers. The status, body and timing you see are still real."
                />
              ) : (
                <table className="plain">
                  <thead>
                    <tr>
                      <th>Header</th>
                      <th>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.headers.map(([key, value]) => (
                      <tr key={key}>
                        <td className="mono" style={{ color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                          {key}
                        </td>
                        <td className="mono" style={{ wordBreak: 'break-all' }}>
                          {value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : null}

            {tab === 'assertions' ? (
              outcomes.length === 0 ? (
                <EmptyState
                  icon={<Cross size={16} />}
                  title="This request asserts nothing"
                  body="Open the Assertions tab in the builder and add a check. Until then a run can only tell you that a response arrived, not whether it was correct."
                  action={
                    <button type="button" className="btn btn-sm" onClick={onSend}>
                      <Play size={11} /> Send again
                    </button>
                  }
                />
              ) : (
                <div>
                  {outcomes.map((outcome) => (
                    <div className="assert-row" key={outcome.assertionId}>
                      <span className={outcome.passed ? 'pass' : 'fail'}>
                        {outcome.passed ? <Check size={14} className="mark" /> : <Cross size={14} className="mark" />}
                      </span>
                      <div>
                        <div className="mono" style={{ fontSize: 12 }}>
                          {outcome.label}
                        </div>
                        <div className="detail">{outcome.detail}</div>
                      </div>
                      <span className="actual">{outcome.actual}</span>
                    </div>
                  ))}
                </div>
              )
            ) : null}

            {tab === 'request' ? (
              prepared ? (
                <div style={{ padding: 14 }}>
                  <div className="label" style={{ marginBottom: 6 }}>
                    Sent as
                  </div>
                  <pre className="code-block wrap" style={{ border: '1px solid var(--line)', borderRadius: 3 }}>
                    {`${prepared.method} ${prepared.url}\n\n${prepared.headers.map(([k, v]) => `${k}: ${v}`).join('\n') || '(no headers)'}${
                      prepared.body ? `\n\n${prepared.body}` : ''
                    }`}
                  </pre>
                  <p style={{ color: 'var(--dim)', fontSize: 11.5, marginTop: 10 }}>
                    This is the request after variables were substituted, which is what the browser actually sent.
                    Credentials are shown here because you typed them; they are not logged anywhere else.
                  </p>
                </div>
              ) : null
            ) : null}
          </div>
        </>
      ) : (
        <div className="pane-body">
          <div className="idle-deck">
            <div className="idle-kicker">
              <span className="dot" /> {sending ? 'request in flight' : 'ready'}
            </div>
            <h2>
              {sending ? 'Waiting on the wire.' : 'Nothing has been sent yet.'}
            </h2>
            <p>
              Send the request on the left and this pane fills with the real answer: status, round trip, byte count,
              every header the API exposes, and each assertion evaluated against what came back.
            </p>
            <div className="idle-actions">
              <button type="button" className="btn btn-primary" onClick={onSend} disabled={sending}>
                <Play size={12} /> Send this request
              </button>
              <span className="idle-hint">
                <span className="kbd">⌘↵</span> sends from anywhere
              </span>
            </div>
            <div className="idle-meta">
              <div>
                <b>{endpoints}</b>
                <span>endpoints in this collection</span>
              </div>
              <div>
                <b>{assertions}</b>
                <span>assertions armed</span>
              </div>
              <div>
                <b>{environments}</b>
                <span>environments loaded</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
