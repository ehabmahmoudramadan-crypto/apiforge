import type { ApiRequest, Collection, Environment, Pair } from './types';
import { emptyAuth } from './types';

const pair = (key: string, value: string, enabled = true): Pair => ({
  id: `p-${key}-${Math.random().toString(36).slice(2, 7)}`,
  key,
  value,
  enabled,
});

const request = (partial: Partial<ApiRequest> & Pick<ApiRequest, 'id' | 'name' | 'method' | 'url'>): ApiRequest => ({
  params: [],
  headers: [],
  body: '',
  bodyKind: 'none',
  auth: emptyAuth(),
  assertions: [],
  note: '',
  ...partial,
});

/**
 * The starting collection. Every URL here is a public API that sends CORS
 * headers, so the requests really run from this tab. The two environments show
 * how a variable swap moves the same requests between targets.
 */
export function seedCollections(): Collection[] {
  return [
    {
      id: 'col-smoke',
      name: 'Public API smoke suite',
      summary: 'Six calls against public endpoints, with the assertions this app actually evaluates.',
      folders: [
        {
          id: 'fol-smoke',
          name: 'Smoke',
          requests: [
            request({
              id: 'req-post-1',
              name: 'Post by id',
              method: 'GET',
              url: '{{jsonplaceholder}}/posts/1',
              note: 'The smallest possible contract: it answers, and the id it returns is the id asked for.',
              assertions: [
                { id: 'a1', kind: 'status', target: '', op: 'eq', expected: '200', enabled: true },
                { id: 'a2', kind: 'json-path', target: '$.id', op: 'eq', expected: '1', enabled: true },
                { id: 'a3', kind: 'json-type', target: '$.title', op: 'type', expected: 'string', enabled: true },
              ],
            }),
            request({
              id: 'req-create-post',
              name: 'Create post',
              method: 'POST',
              url: '{{jsonplaceholder}}/posts',
              bodyKind: 'json',
              body: '{\n  "title": "APIForge smoke test",\n  "body": "written by the workbench, not by a fixture",\n  "userId": 7\n}',
              note: 'jsonplaceholder echoes back what it was given and answers 201. If that ever changes, the suite says so.',
              assertions: [
                { id: 'a4', kind: 'status', target: '', op: 'eq', expected: '201', enabled: true },
                { id: 'a5', kind: 'json-path', target: '$.title', op: 'eq', expected: 'APIForge smoke test', enabled: true },
                { id: 'a6', kind: 'json-type', target: '$.userId', op: 'type', expected: 'number', enabled: true },
              ],
            }),
            request({
              id: 'req-dog',
              name: 'Random breed image',
              method: 'GET',
              url: 'https://dog.ceo/api/breeds/image/random',
              note: 'A second host, so a single API going down does not look like the whole suite failing.',
              assertions: [
                { id: 'a7', kind: 'status', target: '', op: 'eq', expected: '200', enabled: true },
                { id: 'a8', kind: 'json-path', target: '$.status', op: 'eq', expected: 'success', enabled: true },
              ],
            }),
          ],
        },
        {
          id: 'fol-contracts',
          name: 'Contracts',
          requests: [
            request({
              id: 'req-react',
              name: 'Repository shape',
              method: 'GET',
              url: '{{github}}/repos/facebook/react',
              note: 'Checks the fields a client would depend on, not just the status code. GitHub renamed facebook/react to react/react in 2025, which is exactly the kind of change a contains check survives and an equality check catches.',
              assertions: [
                { id: 'a9', kind: 'status', target: '', op: 'eq', expected: '200', enabled: true },
                { id: 'a10', kind: 'json-path', target: '$.full_name', op: 'contains', expected: 'react', enabled: true },
                { id: 'a11', kind: 'json-type', target: '$.stargazers_count', op: 'type', expected: 'number', enabled: true },
                { id: 'a12', kind: 'response-time', target: '', op: 'lt', expected: '4000', enabled: true },
              ],
            }),
            request({
              id: 'req-rate',
              name: 'Rate limit headroom',
              method: 'GET',
              url: '{{github}}/rate_limit',
              note: 'Unauthenticated GitHub allows 60 requests an hour per IP. This is where you see how much is left.',
              assertions: [
                { id: 'a13', kind: 'status', target: '', op: 'eq', expected: '200', enabled: true },
                { id: 'a14', kind: 'json-type', target: '$.rate.remaining', op: 'type', expected: 'number', enabled: true },
                { id: 'a15', kind: 'response-time', target: '', op: 'lt', expected: '3000', enabled: true },
              ],
            }),
          ],
        },
        {
          id: 'fol-auth',
          name: 'Auth audit',
          requests: [
            request({
              id: 'req-auth-probe',
              name: 'Is this endpoint really protected?',
              method: 'GET',
              url: '{{jsonplaceholder}}/posts/1',
              note: 'Run the auth audit on this one. jsonplaceholder ignores the header, so the probe will tell you it is answering anonymous callers.',
              auth: { ...emptyAuth(), kind: 'bearer', token: '{{token}}' },
              assertions: [{ id: 'a16', kind: 'status', target: '', op: 'eq', expected: '200', enabled: true }],
            }),
          ],
        },
      ],
    },
  ];
}

export function seedEnvironments(): Environment[] {
  return [
    {
      id: 'env-public',
      name: 'Public APIs',
      vars: [
        pair('jsonplaceholder', 'https://jsonplaceholder.typicode.com'),
        pair('github', 'https://api.github.com'),
        pair('token', 'demo-token-not-a-real-credential'),
      ],
    },
    {
      id: 'env-local',
      name: 'Local stack',
      vars: [
        pair('jsonplaceholder', 'http://localhost:4010'),
        pair('github', 'http://localhost:4010'),
        pair('token', 'local-dev-token'),
      ],
    },
  ];
}
