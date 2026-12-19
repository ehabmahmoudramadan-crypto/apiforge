import type { Collection, RunRecord } from '../lib/types';
import { coverage, regression, summarise } from '../lib/runner';
import { Check, Cross, Layers } from './icons';
import { EmptyState, Ring } from './ui';

interface Props {
  collection: Collection;
  runs: RunRecord[];
}

export function ResearchPanel({ collection, runs }: Props) {
  const latest = runs[0];
  const report = coverage(collection, latest);
  const previous = runs[1];
  const changes = latest && previous ? regression(previous, latest) : [];
  const methods = Object.entries(report.methods).sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <div className="panel">
        <div className="panel-title">
          <h2>Coverage</h2>
          <span className="hint">measured from the collection, not claimed</span>
        </div>
        <p className="panel-lead">
          An endpoint is covered when it has at least one enabled assertion. That is a low bar, so the second number
          matters more: how many endpoints have only one check. A status-code assertion passes on an empty 200, which is
          the most common way a suite goes green while the product is broken.
        </p>

        <div style={{ display: 'flex', gap: 22, alignItems: 'center', flexWrap: 'wrap' }}>
          <Ring percent={report.coveragePercent} />
          <div className="grid-2" style={{ flex: 1, minWidth: 280 }}>
            <div className="stat">
              <b>
                {report.endpointsWithAssertions}/{report.endpoints}
              </b>
              <span>endpoints with checks</span>
            </div>
            <div className="stat">
              <b>{report.assertions}</b>
              <span>assertions enabled</span>
            </div>
            <div className={`stat ${report.thin.length ? 'warn' : 'good'}`}>
              <b>{report.thin.length}</b>
              <span>single-check endpoints</span>
            </div>
            <div className="stat">
              <b>{methods.length}</b>
              <span>methods exercised</span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <table className="plain">
            <thead>
              <tr>
                <th>Endpoint</th>
                <th style={{ width: 70 }}>Method</th>
                <th style={{ width: 80 }}>Checks</th>
                <th style={{ width: 90 }}>Last status</th>
                <th style={{ width: 70 }}>State</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr key={row.requestId}>
                  <td>{row.name}</td>
                  <td>
                    <span className={`method ${row.method.toLowerCase()}`}>{row.method}</span>
                  </td>
                  <td className="num">{row.assertions}</td>
                  <td className="num">{row.lastStatus ?? '-'}</td>
                  <td style={{ color: row.covered ? 'var(--mint)' : 'var(--rose)' }}>
                    {row.covered ? <Check size={13} /> : <Cross size={13} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div className="panel-title">
          <h2>Regression against the previous run</h2>
          <span className="hint">
            {latest && previous ? `${new Date(previous.startedAt).toLocaleTimeString()} then ${new Date(latest.startedAt).toLocaleTimeString()}` : 'needs two runs'}
          </span>
        </div>
        <p className="panel-lead">
          Only movement is listed: a status that changed, an assertion that used to pass, a call that got materially
          slower. A run with nothing in this table is a run where nothing moved.
        </p>

        {!latest || !previous ? (
          <EmptyState
            icon={<Layers size={16} />}
            title="Two runs are needed to compare"
            body="Run the collection twice, changing something in between, and this table shows exactly what moved. Both runs stay in this browser until you clear them."
          />
        ) : changes.length === 0 ? (
          <div className="notice" style={{ margin: 0, borderLeftColor: 'var(--mint)' }}>
            <Check size={13} />
            <span>
              <b>No change between the last two runs.</b> Same statuses, same assertion results, no call more than 60%
              slower. {summarise(latest).passed} assertions held.
            </span>
          </div>
        ) : (
          <table className="plain">
            <thead>
              <tr>
                <th>Request</th>
                <th style={{ width: 110 }}>Change</th>
                <th style={{ width: 90 }}>Before</th>
                <th>After</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((change) => (
                <tr key={`${change.requestId}-${change.change}`}>
                  <td>{change.name}</td>
                  <td style={{ color: change.change === 'recovered' ? 'var(--mint)' : 'var(--rose)' }}>{change.change}</td>
                  <td className="num">{change.before}</td>
                  <td className="num">{change.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel">
        <div className="panel-title">
          <h2>What this page is not</h2>
        </div>
        <p style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.7, maxWidth: '80ch', margin: 0 }}>
          There is no server collecting results from anyone else. Every figure here is computed in this tab from the
          collection in local storage and the runs you have made in this browser. Coverage is a count of assertions you
          wrote, not a percentage of an API you were given; regression compares your own two runs. Those are honest
          measurements of your suite, and they say nothing about production traffic.
        </p>
      </div>
    </div>
  );
}
