import { useState } from 'react';
import type { ApiRequest, Environment, PerfSummary } from '../lib/types';
import { histogram, runPerf } from '../lib/perf';
import { Gauge, Play, Stop } from './icons';
import { EmptyState } from './ui';

interface Props {
  request: ApiRequest;
  environment: Environment | undefined;
}

export function PerfPanel({ request, environment }: Props) {
  const [iterations, setIterations] = useState(40);
  const [concurrency, setConcurrency] = useState(4);
  const [summary, setSummary] = useState<PerfSummary | null>(null);
  const [running, setRunning] = useState(false);
  const [live, setLive] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setRunning(true);
    setError(null);
    setLive(0);
    setSummary(null);
    try {
      const result = await runPerf(request, environment, {
        iterations,
        concurrency,
        onSample: () => setLive((n) => n + 1),
      });
      setSummary(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The run stopped unexpectedly.');
    } finally {
      setRunning(false);
    }
  };

  const buckets = summary ? histogram(summary.samples) : [];
  const peak = buckets.reduce((max, bucket) => Math.max(max, bucket.count), 1);

  return (
    <div>
      <div className="panel">
        <div className="panel-title">
          <h2>Load run</h2>
          <span className="hint">{request.method} {request.url}</span>
        </div>
        <p className="panel-lead">
          The same request fired repeatedly at a fixed concurrency, with every round trip kept. There is no load
          generator behind this: the numbers are this browser's own requests over its own connection, so treat them as a
          comparison between two versions of an endpoint, not as a capacity claim about a server.
        </p>

        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="label">Iterations</span>
            <input
              type="number"
              min={1}
              max={200}
              value={iterations}
              onChange={(event) => setIterations(Number(event.target.value))}
              className="url-input"
              style={{ width: 90 }}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="label">Concurrency</span>
            <input
              type="number"
              min={1}
              max={20}
              value={concurrency}
              onChange={(event) => setConcurrency(Number(event.target.value))}
              className="url-input"
              style={{ width: 90 }}
            />
          </label>
          <button type="button" className="btn btn-primary" onClick={start} disabled={running}>
            {running ? <Stop size={11} /> : <Play size={11} />}
            {running ? `Running ${live}/${iterations}` : 'Start run'}
          </button>
          <span style={{ fontSize: 11.5, color: 'var(--dim)', maxWidth: 320 }}>
            Keep iterations under 100 against a public API. They rate limit, and a 429 is a real answer, not a slow
            server.
          </span>
        </div>

        {error ? (
          <div className="error-card">
            <h4>The run could not finish</h4>
            <p>{error}</p>
          </div>
        ) : null}
      </div>

      {summary ? (
        <>
          <div className="panel">
            <div className="section-head" style={{ padding: 0 }}>
              <span className="label">Distribution · {summary.iterations} samples</span>
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--dim)' }}>
                {summary.min}ms - {summary.max}ms
              </span>
            </div>
            <div className="bar-chart" role="img" aria-label="Latency histogram">
              {buckets.map((bucket) => (
                <div
                  key={bucket.from}
                  className="bar"
                  style={{ height: `${Math.max(3, (bucket.count / peak) * 100)}%` }}
                  title={`${bucket.from}-${bucket.to}ms: ${bucket.count} responses`}
                />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }} className="mono">
              <span style={{ fontSize: 10, color: 'var(--dim)' }}>{summary.min}ms</span>
              <span style={{ fontSize: 10, color: 'var(--dim)' }}>{summary.max}ms</span>
            </div>
          </div>

          <div className="panel">
            <div className="grid-2" style={{ marginBottom: 12 }}>
              <div className="stat">
                <b>{summary.p50}ms</b>
                <span>median</span>
              </div>
              <div className="stat">
                <b>{summary.p95}ms</b>
                <span>p95</span>
              </div>
              <div className="stat">
                <b>{summary.p99}ms</b>
                <span>p99</span>
              </div>
              <div className={`stat ${summary.failures ? 'bad' : 'good'}`}>
                <b>{summary.failures}</b>
                <span>failed calls</span>
              </div>
            </div>

            <table className="percentiles">
              <tbody>
                <tr>
                  <td className="k">Mean</td>
                  <td>{summary.mean}ms</td>
                </tr>
                <tr>
                  <td className="k">p90</td>
                  <td>{summary.p90}ms</td>
                </tr>
                <tr>
                  <td className="k">Throughput</td>
                  <td>{summary.rps} req/s</td>
                </tr>
                <tr>
                  <td className="k">Total wall clock</td>
                  <td>{(summary.totalMs / 1000).toFixed(2)}s</td>
                </tr>
                <tr>
                  <td className="k">Concurrency</td>
                  <td>{summary.concurrency}</td>
                </tr>
                {Object.entries(summary.statusCounts).map(([status, count]) => (
                  <tr key={status}>
                    <td className="k">Status {status}</td>
                    <td>{count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ fontSize: 11.5, color: 'var(--dim)', marginTop: 10 }}>
              p99 over {summary.iterations} samples means the {Math.max(1, Math.round(summary.iterations * 0.01))} slowest
              call{summary.iterations >= 100 ? 's' : ''}. Below 100 samples that is a single request, so read the
              histogram rather than the tail number.
            </p>
          </div>
        </>
      ) : !running ? (
        <EmptyState
          icon={<Gauge size={16} />}
          title="No load run yet"
          body="Pick a request and start a run. You get a latency distribution, percentiles and a failure count, all measured in this tab. Nothing is stored on a server."
        />
      ) : null}
    </div>
  );
}
