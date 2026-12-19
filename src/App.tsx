import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ApiRequest,
  AssertionOutcome,
  Collection,
  Environment,
  HttpResult,
  RunRecord,
} from './lib/types';
import { emptyAuth } from './lib/types';
import { clampRuns, loadState, saveState, uid } from './lib/storage';
import { evaluateAll } from './lib/assertions';
import { send, type Prepared } from './lib/http';
import { runCollection } from './lib/runner';
import { seedCollections, seedEnvironments } from './lib/seed';
import { Rail } from './components/Rail';
import { Builder } from './components/Builder';
import { ResponseView } from './components/ResponseView';
import { RunnerPanel } from './components/RunnerPanel';
import { PerfPanel } from './components/PerfPanel';
import { AuthPanel } from './components/AuthPanel';
import { CiPanel } from './components/CiPanel';
import { ResearchPanel } from './components/ResearchPanel';
import { Mark, Play, Search, Gauge, Shield, Branch, Layers, Terminal } from './components/icons';

type View = 'workspace' | 'runner' | 'perf' | 'auth' | 'ci' | 'research';
type BuilderTab = 'params' | 'headers' | 'body' | 'auth' | 'assertions';

const VIEWS: Array<{ id: View; label: string; icon: JSX.Element }> = [
  { id: 'workspace', label: 'Workbench', icon: <Terminal size={12} /> },
  { id: 'runner', label: 'Runs', icon: <Play size={11} /> },
  { id: 'perf', label: 'Load', icon: <Gauge size={12} /> },
  { id: 'auth', label: 'Auth', icon: <Shield size={12} /> },
  { id: 'ci', label: 'CI', icon: <Branch size={12} /> },
  { id: 'research', label: 'Coverage', icon: <Layers size={12} /> },
];

export default function App() {
  const restored = useMemo(() => loadState(), []);
  const [collections, setCollections] = useState<Collection[]>(restored?.collections ?? seedCollections());
  const [environments, setEnvironments] = useState<Environment[]>(restored?.environments ?? seedEnvironments());
  const [activeEnvironmentId, setActiveEnvironmentId] = useState<string>(
    restored?.activeEnvironmentId ?? (restored?.environments ?? seedEnvironments())[0]?.id ?? '',
  );
  const [runs, setRuns] = useState<RunRecord[]>(restored?.runs ?? []);
  const [density, setDensity] = useState<'comfortable' | 'compact'>(restored?.density ?? 'comfortable');

  const firstFolder = collections[0]?.folders[0];
  const [activeCollectionId, setActiveCollectionId] = useState(collections[0]?.id ?? '');
  const [activeFolderId, setActiveFolderId] = useState(firstFolder?.id ?? '');
  const [activeRequestId, setActiveRequestId] = useState(firstFolder?.requests[0]?.id ?? '');

  const [view, setView] = useState<View>(() => {
    const fromHash = window.location.hash.replace('#', '') as View;
    return VIEWS.some((item) => item.id === fromHash) ? fromHash : 'workspace';
  });
  const [builderTab, setBuilderTab] = useState<BuilderTab>('params');
  const [result, setResult] = useState<HttpResult | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [outcomes, setOutcomes] = useState<AssertionOutcome[]>([]);
  const [sending, setSending] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; current: string } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const stopRef = useRef(false);

  const environment = environments.find((env) => env.id === activeEnvironmentId);
  const collection = collections.find((c) => c.id === activeCollectionId) ?? collections[0];
  const folder = collection?.folders.find((f) => f.id === activeFolderId) ?? collection?.folders[0];
  const request = folder?.requests.find((r) => r.id === activeRequestId) ?? folder?.requests[0];

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = saveState({ collections, environments, activeEnvironmentId, runs, density });
      setStorageError(saved.ok ? null : saved.error ?? 'Local storage refused the write.');
    }, 400);
    return () => window.clearTimeout(timer);
  }, [collections, environments, activeEnvironmentId, runs, density]);

  useEffect(() => {
    document.documentElement.dataset.density = density;
  }, [density]);

  // Views are addressable: #perf, #coverage and friends survive a reload and can
  // be linked to from the README.
  useEffect(() => {
    if (window.location.hash.replace('#', '') !== view) {
      window.history.replaceState(null, '', `#${view}`);
    }
  }, [view]);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const updateRequest = useCallback(
    (patch: Partial<ApiRequest>) => {
      if (!request) return;
      setCollections((prev) =>
        prev.map((col) =>
          col.id !== collection.id
            ? col
            : {
                ...col,
                folders: col.folders.map((fol) =>
                  fol.id !== folder?.id
                    ? fol
                    : { ...fol, requests: fol.requests.map((r) => (r.id === request.id ? { ...r, ...patch } : r)) },
                ),
              },
        ),
      );
    },
    [collection?.id, folder?.id, request],
  );

  const sendOnce = useCallback(async () => {
    if (!request) return;
    setSending(true);
    setResult(null);
    try {
      const { result: response, prepared: sent } = await send(request, environment);
      setResult(response);
      setPrepared(sent);
      setOutcomes(evaluateAll(request.assertions, response));
      setView('workspace');
    } finally {
      setSending(false);
    }
  }, [request, environment]);

  const runAll = useCallback(async () => {
    if (!collection) return;
    stopRef.current = false;
    setRunning(true);
    setView('runner');
    setProgress({ done: 0, total: 1, current: 'starting' });
    try {
      const record = await runCollection(collection, environment, {
        onProgress: setProgress,
        shouldStop: () => stopRef.current,
      });
      setRuns((prev) => clampRuns([record, ...prev]));
      const failed = record.outcomes.reduce((sum, o) => sum + o.assertions.filter((a) => !a.passed).length, 0);
      notify(failed === 0 ? `Run finished: every assertion held` : `Run finished with ${failed} failing assertion${failed === 1 ? '' : 's'}`);
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }, [collection, environment, notify]);

  const addRequest = useCallback(() => {
    if (!collection) return;
    const target = folder ?? collection.folders[0];
    const created: ApiRequest = {
      id: uid('req'),
      name: 'Untitled request',
      method: 'GET',
      url: 'https://jsonplaceholder.typicode.com/posts/1',
      params: [],
      headers: [],
      body: '',
      bodyKind: 'none',
      auth: emptyAuth(),
      assertions: [],
      note: '',
    };
    setCollections((prev) =>
      prev.map((col) =>
        col.id !== collection.id
          ? col
          : {
              ...col,
              folders: col.folders.map((fol) =>
                fol.id === target.id ? { ...fol, requests: [created, ...fol.requests] } : fol,
              ),
            },
      ),
    );
    setActiveFolderId(target.id);
    setActiveRequestId(created.id);
    setBuilderTab('params');
    setView('workspace');
  }, [collection, folder]);

  const deleteRequest = useCallback(() => {
    if (!request || !collection || !folder) return;
    setCollections((prev) =>
      prev.map((col) =>
        col.id !== collection.id
          ? col
          : {
              ...col,
              folders: col.folders.map((fol) =>
                fol.id !== folder.id ? fol : { ...fol, requests: fol.requests.filter((r) => r.id !== request.id) },
              ),
            },
      ),
    );
    const next = folder.requests.find((r) => r.id !== request.id);
    setActiveRequestId(next?.id ?? '');
    setResult(null);
    notify('Request deleted');
  }, [request, collection, folder, notify]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (meta && event.key === 'Enter') {
        event.preventDefault();
        void sendOnce();
      }
      if (event.key === 'Escape') setPaletteOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sendOnce]);

  const commands = useMemo(() => {
    const items: Array<{ label: string; hint: string; run: () => void }> = [
      { label: 'Send the selected request', hint: '⌘↵', run: () => void sendOnce() },
      { label: 'Run the whole collection', hint: 'runs', run: () => void runAll() },
      { label: 'New request', hint: 'n', run: addRequest },
      { label: 'Open coverage report', hint: 'view', run: () => setView('research') },
      { label: 'Open load run', hint: 'view', run: () => setView('perf') },
      { label: 'Open auth audit', hint: 'view', run: () => setView('auth') },
      { label: 'Export for CI', hint: 'view', run: () => setView('ci') },
    ];
    for (const env of environments) {
      items.push({
        label: `Switch environment to ${env.name}`,
        hint: 'env',
        run: () => {
          setActiveEnvironmentId(env.id);
          notify(`Environment: ${env.name}`);
        },
      });
    }
    for (const col of collections) {
      for (const fol of col.folders) {
        for (const req of fol.requests) {
          items.push({
            label: `${req.method} ${req.name}`,
            hint: fol.name,
            run: () => {
              setActiveCollectionId(col.id);
              setActiveFolderId(fol.id);
              setActiveRequestId(req.id);
              setView('workspace');
            },
          });
        }
      }
    }
    const query = paletteQuery.trim().toLowerCase();
    return query ? items.filter((item) => item.label.toLowerCase().includes(query)) : items;
  }, [paletteQuery, environments, collections, sendOnce, runAll, addRequest, notify]);

  const lastRun = runs[0];
  const failedLast = lastRun
    ? lastRun.outcomes.reduce((sum, o) => sum + o.assertions.filter((a) => !a.passed).length, 0)
    : 0;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <Mark size={26} className="brand-mark" />
          <div className="brand-type">
            <b>API</b>
            <span>Forge</span>
          </div>
          <span className="brand-build">v1.0</span>
        </div>

        <div className="topbar-divider" />

        <nav className="nav" aria-label="Views">
          {VIEWS.map((item) => (
            <button key={item.id} type="button" aria-current={view === item.id} onClick={() => setView(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="topbar-spacer" />

        <div className="env-pick">
          <span className="env-dot" />
          <select
            value={activeEnvironmentId}
            onChange={(event) => setActiveEnvironmentId(event.target.value)}
            aria-label="Active environment"
          >
            {environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>
        </div>

        <button type="button" className="btn btn-ghost btn-icon" onClick={() => setPaletteOpen(true)} title="Command palette (Cmd+K)" aria-label="Command palette">
          <Search size={14} />
        </button>
        <button type="button" className="btn" onClick={() => setDensity(density === 'compact' ? 'comfortable' : 'compact')}>
          {density === 'compact' ? 'Comfort' : 'Compact'}
        </button>
        <button type="button" className="btn btn-primary" onClick={() => void runAll()} disabled={running}>
          <Play size={11} /> {running ? 'Running' : 'Run all'}
        </button>
      </header>

      <div className="body-grid">
        <button
          type="button"
          className="rail-toggle"
          onClick={() => setRailOpen((open) => !open)}
          aria-expanded={railOpen}
          aria-controls="collections-rail"
        >
          <Layers size={13} /> Collections
        </button>
        <div id="collections-rail" className={`rail-holder ${railOpen ? 'open' : ''}`}>
        <Rail
          collections={collections}
          activeRequestId={request?.id ?? ''}
          onSelect={(colId, folId, reqId) => {
            setActiveCollectionId(colId);
            setActiveFolderId(folId);
            setActiveRequestId(reqId);
            setView('workspace');
          }}
          environments={environments}
          activeEnvironmentId={activeEnvironmentId}
          onEnvironment={setActiveEnvironmentId}
          lastRun={lastRun}
          onNewRequest={addRequest}
        />
        </div>
        {railOpen ? <button type="button" className="rail-scrim" aria-label="Close collections" onClick={() => setRailOpen(false)} /> : null}

        <main className="pane view-enter" key={view}>
          {view === 'workspace' && request ? (
            <Builder
              request={request}
              environment={environment}
              tab={builderTab}
              onTab={setBuilderTab}
              onChange={updateRequest}
              onSend={() => void sendOnce()}
              sending={sending}
              onDelete={deleteRequest}
            />
          ) : null}

          {view === 'runner' && collection ? (
            <div className="pane-body">
              <RunnerPanel
                collection={collection}
                environment={environment}
                run={lastRun}
                history={runs}
                running={running}
                progress={progress}
                onRun={() => void runAll()}
                onStop={() => {
                  stopRef.current = true;
                }}
                onPickRun={(id) => {
                  const found = runs.find((r) => r.id === id);
                  if (found) setRuns((prev) => [found, ...prev.filter((r) => r.id !== id)]);
                }}
              />
            </div>
          ) : null}

          {view === 'perf' && request ? (
            <div className="pane-body">
              <PerfPanel request={request} environment={environment} />
            </div>
          ) : null}

          {view === 'auth' && request ? (
            <div className="pane-body">
              <AuthPanel request={request} environment={environment} />
            </div>
          ) : null}

          {view === 'ci' && collection ? (
            <div className="pane-body">
              <CiPanel collection={collection} environment={environment} />
            </div>
          ) : null}

          {view === 'research' && collection ? (
            <div className="pane-body">
              <ResearchPanel collection={collection} runs={runs} />
            </div>
          ) : null}
        </main>

        <ResponseView
          summary={{
            endpoints: collection ? collection.folders.reduce((n, f) => n + f.requests.length, 0) : 0,
            assertions: collection
              ? collection.folders.reduce(
                  (n, f) => n + f.requests.reduce((m, r) => m + r.assertions.filter((a) => a.enabled).length, 0),
                  0,
                )
              : 0,
            environments: environments.length,
          }}
          result={result}
          prepared={prepared}
          outcomes={outcomes}
          sending={sending}
          onSend={() => void sendOnce()}
        />
      </div>

      <footer className="statusbar">
        <span className="seg">
          <span className={storageError ? 'bad' : 'ok'}>{storageError ? 'storage full' : 'saved locally'}</span>
        </span>
        <span className="seg">env {environment?.name ?? 'none'}</span>
        <span className="seg">{collection?.name}</span>
        {lastRun ? (
          <span className="seg">
            last run {new Date(lastRun.startedAt).toLocaleTimeString()} ·{' '}
            <span className={failedLast ? 'bad' : 'ok'}>{failedLast ? `${failedLast} failing` : 'all passing'}</span>
          </span>
        ) : (
          <span className="seg">no run yet</span>
        )}
        <span className="statusbar-spacer" />
        {storageError ? <span className="seg bad">{storageError}</span> : null}
        <span className="seg">
          <span className="kbd">⌘K</span> commands
        </span>
        <span className="seg">
          <span className="kbd">⌘↵</span> send
        </span>
      </footer>

      {paletteOpen ? (
        <div className="palette-backdrop" onClick={() => setPaletteOpen(false)} role="presentation">
          <div className="palette" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="Command palette">
            <input
              autoFocus
              value={paletteQuery}
              placeholder="Jump to a request, switch environment, run the suite"
              onChange={(event) => setPaletteQuery(event.target.value)}
            />
            <div className="palette-list">
              {commands.length === 0 ? (
                <div style={{ padding: 14, color: 'var(--dim)', fontSize: 12.5 }}>Nothing matches that.</div>
              ) : (
                commands.slice(0, 12).map((command) => (
                  <button
                    key={command.label}
                    type="button"
                    className="palette-item"
                    onClick={() => {
                      command.run();
                      setPaletteOpen(false);
                      setPaletteQuery('');
                    }}
                  >
                    {command.label}
                    <span className="hint">{command.hint}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  );
}
