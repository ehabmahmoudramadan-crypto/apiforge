import type { ApiRequest, AuthKind, Environment, Method, Pair } from '../lib/types';
import { newAssertion } from '../lib/assertions';
import { prepare } from '../lib/http';
import { Plus, Play, Trash, Clock } from './icons';
import { uid } from '../lib/storage';

const METHODS: Method[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const AUTH_KINDS: Array<{ value: AuthKind; label: string }> = [
  { value: 'none', label: 'No auth' },
  { value: 'bearer', label: 'Bearer token' },
  { value: 'basic', label: 'Basic user / pass' },
  { value: 'apikey-header', label: 'API key in header' },
  { value: 'apikey-query', label: 'API key in query' },
];

type Tab = 'params' | 'headers' | 'body' | 'auth' | 'assertions';

interface BuilderProps {
  request: ApiRequest;
  environment: Environment | undefined;
  tab: Tab;
  onTab: (tab: Tab) => void;
  onChange: (patch: Partial<ApiRequest>) => void;
  onSend: () => void;
  sending: boolean;
  onDelete: () => void;
}

function KvTable({
  rows,
  onChange,
  keyPlaceholder,
  valuePlaceholder,
}: {
  rows: Pair[];
  onChange: (rows: Pair[]) => void;
  keyPlaceholder: string;
  valuePlaceholder: string;
}) {
  const update = (id: string, patch: Partial<Pair>) =>
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  return (
    <table className="kv-table">
      <thead>
        <tr>
          <th style={{ width: 28 }} />
          <th>Key</th>
          <th>Value</th>
          <th style={{ width: 30 }} />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td className="check">
              <input
                className="check"
                type="checkbox"
                checked={row.enabled}
                onChange={(event) => update(row.id, { enabled: event.target.checked })}
                aria-label={`Enable ${row.key || 'row'}`}
              />
            </td>
            <td>
              <input
                type="text"
                value={row.key}
                placeholder={keyPlaceholder}
                onChange={(event) => update(row.id, { key: event.target.value })}
              />
            </td>
            <td>
              <input
                type="text"
                value={row.value}
                placeholder={valuePlaceholder}
                onChange={(event) => update(row.id, { value: event.target.value })}
              />
            </td>
            <td>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
                aria-label="Remove row"
              >
                <Trash size={12} />
              </button>
            </td>
          </tr>
        ))}
        <tr>
          <td colSpan={4}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onChange([...rows, { id: uid('kv'), key: '', value: '', enabled: true }])}
            >
              <Plus size={11} /> Add row
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export function Builder({ request, environment, tab, onTab, onChange, onSend, sending, onDelete }: BuilderProps) {
  const prepared = prepare(request, environment);
  const auth = request.auth;

  const tabs: Array<{ id: Tab; label: string; badge?: number }> = [
    { id: 'params', label: 'Params', badge: request.params.length },
    { id: 'headers', label: 'Headers', badge: request.headers.length },
    { id: 'body', label: 'Body' },
    { id: 'auth', label: 'Auth' },
    { id: 'assertions', label: 'Assertions', badge: request.assertions.length },
  ];

  return (
    <>
      <div className="request-line">
        <select
          className="method-select"
          value={request.method}
          onChange={(event) => onChange({ method: event.target.value as Method })}
          aria-label="HTTP method"
        >
          {METHODS.map((method) => (
            <option key={method} value={method}>
              {method}
            </option>
          ))}
        </select>
        <input
          className="url-input"
          value={request.url}
          placeholder="https://api.example.com/v1/things or {{baseUrl}}/things"
          onChange={(event) => onChange({ url: event.target.value })}
          spellCheck={false}
          aria-label="Request URL"
        />
        <button type="button" className="btn btn-primary" onClick={onSend} disabled={sending}>
          <Play size={12} />
          {sending ? 'Sending' : 'Send'}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '8px 14px', borderBottom: '1px solid var(--line-soft)' }}>
        <input
          type="text"
          value={request.name}
          onChange={(event) => onChange({ name: event.target.value })}
          aria-label="Request name"
          style={{
            border: 0,
            background: 'transparent',
            fontFamily: 'var(--font-ui)',
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--bone)',
            padding: 0,
            minWidth: 120,
            maxWidth: 240,
          }}
        />
        <span style={{ color: 'var(--line-strong)' }}>/</span>
        <input
          type="text"
          value={request.note}
          placeholder="What is this request for?"
          onChange={(event) => onChange({ note: event.target.value })}
          aria-label="Request note"
          style={{
            border: 0,
            background: 'transparent',
            fontSize: 12,
            color: 'var(--muted)',
            padding: 0,
            flex: 1,
            minWidth: 0,
          }}
        />
        <button type="button" className="btn btn-ghost btn-icon" onClick={onDelete} title="Delete request" aria-label="Delete request">
          <Trash size={12} />
        </button>
      </div>

      <div className="tabs" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => onTab(item.id)}
            type="button"
          >
            {item.label}
            {item.badge ? <span className="badge">{item.badge}</span> : null}
          </button>
        ))}
      </div>

      <div className="pane-body">
        {tab === 'params' ? (
          <div className="section">
            <div className="section-head">
              <span className="label">Query parameters</span>
              <span style={{ fontSize: 11, color: 'var(--dim)' }}>
                Appended to the URL. Values accept <span className="mono">{'{{variables}}'}</span>.
              </span>
            </div>
            <KvTable
              rows={request.params}
              onChange={(params) => onChange({ params })}
              keyPlaceholder="limit"
              valuePlaceholder="25"
            />
            <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--line-soft)' }}>
              <span className="label">Resolved URL</span>
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, wordBreak: 'break-all' }}>
                {prepared.url || 'Nothing to resolve yet.'}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'headers' ? (
          <div className="section">
            <div className="section-head">
              <span className="label">Request headers</span>
              <span style={{ fontSize: 11, color: 'var(--dim)' }}>{prepared.headers.length} will be sent</span>
            </div>
            <KvTable
              rows={request.headers}
              onChange={(headers) => onChange({ headers })}
              keyPlaceholder="Accept"
              valuePlaceholder="application/json"
            />
            {prepared.missing.length > 0 ? (
              <div className="notice" style={{ margin: '12px 0 0' }}>
                <span>
                  <b>Unresolved variables:</b> {prepared.missing.map((name) => `{{${name}}}`).join(', ')}. They are sent
                  literally, which is almost never what the API expects.
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        {tab === 'body' ? (
          <div className="section">
            <div className="section-head">
              <span className="label">Body</span>
              <select
                className="method-select"
                style={{ height: 26, fontSize: 10.5, backgroundPosition: 'calc(100% - 12px) 11px, calc(100% - 8px) 11px' }}
                value={request.bodyKind}
                onChange={(event) => onChange({ bodyKind: event.target.value as ApiRequest['bodyKind'] })}
                aria-label="Body kind"
              >
                <option value="none">none</option>
                <option value="json">JSON</option>
                <option value="text">text</option>
              </select>
            </div>
            {request.bodyKind === 'none' ? (
              <p style={{ color: 'var(--dim)', fontSize: 12.5 }}>
                No body is attached. Switch the selector to JSON or text to send one.
              </p>
            ) : (
              <>
                <textarea
                  className="body-editor"
                  value={request.body}
                  spellCheck={false}
                  onChange={(event) => onChange({ body: event.target.value })}
                  aria-label="Request body"
                />
                {request.bodyKind === 'json' && request.body.trim() !== '' && !isValidJson(request.body) ? (
                  <div className="notice" style={{ margin: '10px 0 0' }}>
                    <span>
                      <b>This is not valid JSON.</b> It will be sent exactly as typed, which most APIs reject with a 400.
                    </span>
                  </div>
                ) : null}
              </>
            )}
            <p style={{ color: 'var(--dim)', fontSize: 11.5, marginTop: 8 }}>
              GET and HEAD requests drop the body, because the browser does.
            </p>
          </div>
        ) : null}

        {tab === 'auth' ? (
          <div className="section">
            <div className="section-head">
              <span className="label">Authentication</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 420 }}>
              <select
                className="method-select"
                style={{ width: '100%', backgroundPosition: 'calc(100% - 12px) 15px, calc(100% - 8px) 15px' }}
                value={auth.kind}
                onChange={(event) => onChange({ auth: { ...auth, kind: event.target.value as AuthKind } })}
                aria-label="Auth kind"
              >
                {AUTH_KINDS.map((kind) => (
                  <option key={kind.value} value={kind.value}>
                    {kind.label}
                  </option>
                ))}
              </select>

              {auth.kind === 'bearer' || auth.kind === 'apikey-header' || auth.kind === 'apikey-query' ? (
                <input
                  className="url-input"
                  value={auth.token}
                  placeholder="token or {{token}}"
                  onChange={(event) => onChange({ auth: { ...auth, token: event.target.value } })}
                  aria-label="Token"
                />
              ) : null}
              {auth.kind === 'apikey-header' || auth.kind === 'apikey-query' ? (
                <input
                  className="url-input"
                  value={auth.kind === 'apikey-header' ? auth.headerName : auth.queryName}
                  placeholder={auth.kind === 'apikey-header' ? 'X-Api-Key' : 'api_key'}
                  onChange={(event) =>
                    onChange({
                      auth:
                        auth.kind === 'apikey-header'
                          ? { ...auth, headerName: event.target.value }
                          : { ...auth, queryName: event.target.value },
                    })
                  }
                  aria-label="Credential name"
                />
              ) : null}
              {auth.kind === 'basic' ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input
                    className="url-input"
                    value={auth.username}
                    placeholder="username"
                    onChange={(event) => onChange({ auth: { ...auth, username: event.target.value } })}
                    aria-label="Username"
                  />
                  <input
                    className="url-input"
                    value={auth.password}
                    placeholder="password"
                    onChange={(event) => onChange({ auth: { ...auth, password: event.target.value } })}
                    aria-label="Password"
                  />
                </div>
              ) : null}
            </div>
            <div className="notice" style={{ margin: '14px 0 0' }}>
              <Clock size={13} />
              <span>
                <b>Where this credential lives.</b> It is saved in this browser's local storage and sent only to the
                URL above. Nothing is uploaded anywhere. Do not paste a production secret into a page you do not
                control.
              </span>
            </div>
          </div>
        ) : null}

        {tab === 'assertions' ? (
          <div className="section">
            <div className="section-head">
              <span className="label">Assertions</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onChange({ assertions: [...request.assertions, newAssertion()] })}
              >
                <Plus size={11} /> Add
              </button>
            </div>
            {request.assertions.length === 0 ? (
              <p style={{ color: 'var(--dim)', fontSize: 12.5 }}>
                No assertions. The request can still be sent and read by eye, but a collection run will not be able to
                tell you whether it broke.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {request.assertions.map((assertion) => (
                  <div
                    key={assertion.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '16px 118px minmax(0, 1fr) 78px minmax(0, 1fr) 24px',
                      gap: 6,
                      alignItems: 'center',
                    }}
                  >
                    <input
                      className="check"
                      type="checkbox"
                      checked={assertion.enabled}
                      onChange={(event) =>
                        onChange({
                          assertions: request.assertions.map((a) =>
                            a.id === assertion.id ? { ...a, enabled: event.target.checked } : a,
                          ),
                        })
                      }
                      aria-label="Enable assertion"
                    />
                    <select
                      className="method-select"
                      style={{ height: 26, fontSize: 10, backgroundPosition: 'calc(100% - 12px) 11px, calc(100% - 8px) 11px' }}
                      value={assertion.kind}
                      onChange={(event) =>
                        onChange({
                          assertions: request.assertions.map((a) =>
                            a.id === assertion.id ? { ...a, kind: event.target.value as typeof a.kind } : a,
                          ),
                        })
                      }
                      aria-label="Assertion kind"
                    >
                      <option value="status">status</option>
                      <option value="status-class">status class</option>
                      <option value="json-path">json value</option>
                      <option value="json-type">json type</option>
                      <option value="header">header</option>
                      <option value="body-contains">body contains</option>
                      <option value="response-time">response time</option>
                    </select>
                    <input
                      className="url-input"
                      style={{ height: 26, fontSize: 11 }}
                      value={assertion.target}
                      placeholder="$.data.id or Content-Type"
                      onChange={(event) =>
                        onChange({
                          assertions: request.assertions.map((a) =>
                            a.id === assertion.id ? { ...a, target: event.target.value } : a,
                          ),
                        })
                      }
                      aria-label="Assertion target"
                    />
                    <select
                      className="method-select"
                      style={{ height: 26, fontSize: 10, backgroundPosition: 'calc(100% - 12px) 11px, calc(100% - 8px) 11px' }}
                      value={assertion.op}
                      onChange={(event) =>
                        onChange({
                          assertions: request.assertions.map((a) =>
                            a.id === assertion.id ? { ...a, op: event.target.value as typeof a.op } : a,
                          ),
                        })
                      }
                      aria-label="Assertion operator"
                    >
                      <option value="eq">equals</option>
                      <option value="neq">not equal</option>
                      <option value="contains">contains</option>
                      <option value="exists">exists</option>
                      <option value="lt">less than</option>
                      <option value="gt">greater than</option>
                      <option value="type">is type</option>
                    </select>
                    <input
                      className="url-input"
                      style={{ height: 26, fontSize: 11 }}
                      value={assertion.expected}
                      placeholder="200"
                      onChange={(event) =>
                        onChange({
                          assertions: request.assertions.map((a) =>
                            a.id === assertion.id ? { ...a, expected: event.target.value } : a,
                          ),
                        })
                      }
                      aria-label="Assertion expected value"
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() =>
                        onChange({ assertions: request.assertions.filter((a) => a.id !== assertion.id) })
                      }
                      aria-label="Remove assertion"
                    >
                      <Trash size={11} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </div>

      <div className="builder-foot">
        <span className="foot-item">
          <span className="label">env</span> {environment?.name ?? 'none'}
        </span>
        <span className="foot-item">
          <span className="label">auth</span> {auth.kind === 'none' ? 'none' : auth.kind}
        </span>
        <span className="foot-item">
          <span className="label">checks</span> {request.assertions.filter((a) => a.enabled).length}
        </span>
        <span className="foot-host mono truncate">{hostOf(prepared.url)}</span>
      </div>
    </>
  );
}

function hostOf(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.host;
  } catch {
    return 'url not resolvable yet';
  }
}

function isValidJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}
