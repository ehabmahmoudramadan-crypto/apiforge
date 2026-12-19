import { useState } from 'react';
import type { Collection, Environment, RunRecord } from '../lib/types';
import { Chevron, Layers, Plus } from './icons';

interface RailProps {
  collections: Collection[];
  activeRequestId: string;
  onSelect: (collectionId: string, folderId: string, requestId: string) => void;
  environments: Environment[];
  activeEnvironmentId: string;
  onEnvironment: (id: string) => void;
  lastRun?: RunRecord;
  onNewRequest: () => void;
}

export function Rail({
  collections,
  activeRequestId,
  onSelect,
  environments,
  activeEnvironmentId,
  onEnvironment,
  lastRun,
  onNewRequest,
}: RailProps) {
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(collections.flatMap((c) => c.folders.map((f) => [f.id, true]))),
  );

  return (
    <aside className="rail">
      <div className="rail-head">
        <span className="label">Collections</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onNewRequest} title="New request (N)">
          <Plus size={12} /> Request
        </button>
      </div>

      <div className="rail-scroll">
        {collections.map((collection) => (
          <div key={collection.id} className="tree">
            {collection.folders.map((folder) => {
              const isOpen = open[folder.id] ?? true;
              return (
                <div key={folder.id} className="tree-folder">
                  <button
                    type="button"
                    className="folder-row"
                    data-open={isOpen}
                    onClick={() => setOpen((prev) => ({ ...prev, [folder.id]: !isOpen }))}
                    aria-expanded={isOpen}
                  >
                    <Chevron size={10} className="caret" />
                    {folder.name}
                    <span className="folder-count">{folder.requests.length}</span>
                  </button>
                  {isOpen
                    ? folder.requests.map((request) => {
                        const outcome = lastRun?.outcomes.find((o) => o.requestId === request.id);
                        const failed = outcome ? outcome.assertions.some((a) => !a.passed) || !outcome.ok : false;
                        return (
                          <button
                            key={request.id}
                            type="button"
                            className="req-row"
                            aria-current={request.id === activeRequestId}
                            onClick={() => onSelect(collection.id, folder.id, request.id)}
                          >
                            <span className={`method ${request.method.toLowerCase()}`}>{request.method}</span>
                            <span className="name" title={request.name}>
                              {request.name}
                            </span>
                            <span className={`flag ${failed ? 'bad' : ''}`}>
                              {outcome ? (failed ? 'fail' : 'pass') : request.assertions.length ? `${request.assertions.length}a` : ''}
                            </span>
                          </button>
                        );
                      })
                    : null}
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="rail-section">
        <span className="label">Environment</span>
        {environments.map((env) => (
          <button
            key={env.id}
            type="button"
            className="env-item"
            aria-current={env.id === activeEnvironmentId}
            onClick={() => onEnvironment(env.id)}
          >
            <Layers size={12} />
            <span className="truncate">{env.name}</span>
            <span className="count">{env.vars.filter((v) => v.enabled).length}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
