import { useState } from 'react';
import type { Collection, Environment } from '../lib/types';
import { exportBundle } from '../lib/ci';
import { downloadText } from '../lib/storage';
import { Branch, Download, Terminal } from './icons';
import { CopyButton, JsonView } from './ui';

interface Props {
  collection: Collection;
  environment: Environment | undefined;
}

type Tab = 'workflow' | 'runner' | 'collection';

export function CiPanel({ collection, environment }: Props) {
  const [tab, setTab] = useState<Tab>('workflow');
  const bundle = exportBundle(collection, environment);
  const files: Record<Tab, { name: string; text: string }> = {
    workflow: { name: `.github/workflows/${bundle.slug}-contract.yml`, text: bundle.workflow },
    runner: { name: 'run-collection.mjs', text: bundle.runner },
    collection: { name: `${bundle.slug}.collection.json`, text: bundle.collection },
  };
  const current = files[tab];

  return (
    <div>
      <div className="panel">
        <div className="panel-title">
          <h2>Take it to CI</h2>
          <span className="hint">three files, no dependencies</span>
        </div>
        <p className="panel-lead">
          These files are generated from the collection you just built, not written by hand. Drop them in a repository
          root and the same assertions run on every push. The runner is plain Node with the built-in fetch: no packages,
          no install step, and nothing to keep in sync.
        </p>

        <div className="ci-tabs">
          <button type="button" aria-selected={tab === 'workflow'} onClick={() => setTab('workflow')}>
            workflow.yml
          </button>
          <button type="button" aria-selected={tab === 'runner'} onClick={() => setTab('runner')}>
            run-collection.mjs
          </button>
          <button type="button" aria-selected={tab === 'collection'} onClick={() => setTab('collection')}>
            collection.json
          </button>
        </div>

        <div className="code-shell">
          <div className="code-shell-head">
            <span className="name">{current.name}</span>
            <div style={{ display: 'flex', gap: 4 }}>
              <CopyButton text={current.text} />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  downloadText(
                    current.name.split('/').pop() ?? 'file.txt',
                    current.text,
                    current.name.endsWith('.json') ? 'application/json' : 'text/plain',
                  )
                }
              >
                <Download size={12} /> Save
              </button>
            </div>
          </div>
          <div style={{ maxHeight: 340, overflow: 'auto' }}>
            <JsonView text={current.text} />
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="section-head" style={{ padding: 0 }}>
          <span className="label">How the pieces fit</span>
        </div>
        <table className="plain">
          <tbody>
            <tr>
              <td style={{ width: 150 }}>
                <Terminal size={12} /> <span className="mono" style={{ fontSize: 11 }}>run-collection.mjs</span>
              </td>
              <td>
                Resolves {'{{variables}}'} from the collection file and from APIFORGE_VARS, sends each request, evaluates
                the assertions, prints one line per request and exits 1 when anything fails.
              </td>
            </tr>
            <tr>
              <td>
                <Branch size={12} /> <span className="mono" style={{ fontSize: 11 }}>workflow.yml</span>
              </td>
              <td>
                Runs it on push, on pull request, nightly at 06:00 UTC and on demand. Secrets come from the repository's
                own secret store through <span className="mono">{'toJSON(secrets)'}</span>.
              </td>
            </tr>
            <tr>
              <td>
                <span className="mono" style={{ fontSize: 11 }}>collection.json</span>
              </td>
              <td>
                The portable form of this collection. Tokens are written as variable references, never as literals, so
                committing this file does not commit a credential.
              </td>
            </tr>
          </tbody>
        </table>
        <div className="notice" style={{ margin: '12px 0 0' }}>
          <span>
            <b>What this does not do:</b> it does not host your collection, run it on a schedule from here, or hold your
            secrets. The GitHub Actions workflow is the thing that runs it, on GitHub's runners.
          </span>
        </div>
      </div>
    </div>
  );
}
