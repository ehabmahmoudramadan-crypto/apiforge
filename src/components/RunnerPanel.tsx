import type { Collection, Environment, RunRecord } from '../lib/types';
import { summarise } from '../lib/runner';
import { Play, Stop, Check, Cross } from './icons';
import { EmptyState, useCountUp } from './ui';

interface Props {
  collection: Collection;
  environment: Environment | undefined;
  run: RunRecord | undefined;
  history: RunRecord[];
  running: boolean;
  progress: { done: number; total: number; current: string } | null;
  onRun: () => void;
  onStop: () => void;
  onPickRun: (id: string) => void;
}

function time(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function RunnerPanel({ collection, environment, run, history, running, progress, onRun, onStop, onPickRun }: Props) {
  const summary = run ? summarise(run) : null;
  const sent = useCountUp(summary?.requests ?? 0);
  const passed = useCountUp(summary?.passed ?? 0);
  const failed = useCountUp(summary?.failed ?? 0);

  return (
    <div>
      <div className="panel">
        <div className="panel-title">
          <h2>Collection run</h2>
          <span className="hint">{collection.name}</span>
        </div>
        <p className="panel-lead">
          Every request in the collection, sent in order against {environment?.name ?? 'no environment'}, with each
          assertion evaluated against the response that came back. The run is sequential on purpose: a suite that fires
          in parallel cannot tell you which call made the next one fail.
        </p>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
          <button type="button" className="btn btn-primary" onClick={onRun} disabled={running}>
            <Play size={12} /> {running ? 'Running' : 'Run collection'}
          </button>
          {running ? (
            <button type="button" className="btn" onClick={onStop}>
              <Stop size={11} /> Stop
            </button>
          ) : null}
          {progress ? (
            <span className="mono" style={{ fontSize: 11.5, color: 'var(--muted)' }}>
              {progress.done}/{progress.total} · {progress.current}
            </span>
          ) : null}
        </div>

        {summary ? (
          <div className="grid-2">
            <div className="stat">
              <b>{sent}</b>
              <span>requests sent</span>
            </div>
            <div className={`stat ${summary.failed === 0 ? 'good' : 'bad'}`}>
              <b>{passed}</b>
              <span>assertions passed</span>
            </div>
            <div className={`stat ${summary.failed === 0 ? '' : 'bad'}`}>
              <b>{failed}</b>
              <span>assertions failed</span>
            </div>
            <div className="stat">
              <b>{run ? (run.durationMs / 1000).toFixed(1) : 0}s</b>
              <span>wall clock</span>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={<Play size={16} />}
            title="No run in this session yet"
            body="Run the collection and this page fills with what actually happened: statuses, timings and every assertion outcome. Results are kept in this browser, so a later run can be compared with this one."
          />
        )}
      </div>

      {run ? (
        <div className="panel">
          <div className="section-head" style={{ padding: 0 }}>
            <span className="label">Results · {time(run.startedAt)} · {run.environmentName}</span>
            <span className="mono" style={{ fontSize: 10.5, color: 'var(--dim)' }}>
              {run.outcomes.length} calls
            </span>
          </div>
          <table className="plain">
            <thead>
              <tr>
                <th style={{ width: 24 }} />
                <th>Request</th>
                <th style={{ width: 60 }}>Status</th>
                <th style={{ width: 70 }}>Time</th>
                <th style={{ width: 78 }}>Checks</th>
              </tr>
            </thead>
            <tbody>
              {run.outcomes.map((outcome) => {
                const failedChecks = outcome.assertions.filter((a) => !a.passed).length;
                const good = outcome.ok && failedChecks === 0;
                return (
                  <tr key={outcome.requestId}>
                    <td style={{ color: good ? 'var(--mint)' : 'var(--rose)' }}>
                      {good ? <Check size={13} /> : <Cross size={13} />}
                    </td>
                    <td>
                      <span className={`method ${outcome.method.toLowerCase()}`} style={{ marginRight: 8 }}>
                        {outcome.method}
                      </span>
                      {outcome.requestName}
                      {outcome.error ? (
                        <div style={{ color: 'var(--rose)', fontSize: 11, marginTop: 2 }}>{outcome.error}</div>
                      ) : null}
                    </td>
                    <td className="num">{outcome.status ?? 'none'}</td>
                    <td className="num">{outcome.timeMs}ms</td>
                    <td className="num" style={{ color: failedChecks ? 'var(--rose)' : 'var(--muted)' }}>
                      {outcome.assertions.length === 0
                        ? 'none'
                        : `${outcome.assertions.length - failedChecks}/${outcome.assertions.length}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {history.length > 1 ? (
        <div className="panel">
          <div className="section-head" style={{ padding: 0 }}>
            <span className="label">This browser's run history</span>
          </div>
          <table className="plain">
            <thead>
              <tr>
                <th>Started</th>
                <th>Environment</th>
                <th>Result</th>
                <th style={{ width: 70 }}>Length</th>
                <th style={{ width: 70 }} />
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => {
                const s = summarise(entry);
                return (
                  <tr key={entry.id}>
                    <td className="num">{time(entry.startedAt)}</td>
                    <td>{entry.environmentName}</td>
                    <td style={{ color: s.failed ? 'var(--rose)' : 'var(--mint)' }}>
                      {s.failed ? `${s.failed} failing` : 'all passing'}
                    </td>
                    <td className="num">{(entry.durationMs / 1000).toFixed(1)}s</td>
                    <td>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onPickRun(entry.id)}>
                        Open
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
