export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface Pair {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export type AuthKind = 'none' | 'bearer' | 'basic' | 'apikey-header' | 'apikey-query';

export interface Auth {
  kind: AuthKind;
  token: string;
  username: string;
  password: string;
  headerName: string;
  queryName: string;
}

export type AssertionKind =
  | 'status'
  | 'status-class'
  | 'json-path'
  | 'header'
  | 'body-contains'
  | 'response-time'
  | 'json-type';

export type AssertionOp = 'eq' | 'neq' | 'lt' | 'gt' | 'exists' | 'contains' | 'type';

export interface Assertion {
  id: string;
  kind: AssertionKind;
  target: string;
  op: AssertionOp;
  expected: string;
  enabled: boolean;
}

export interface ApiRequest {
  id: string;
  name: string;
  method: Method;
  url: string;
  params: Pair[];
  headers: Pair[];
  body: string;
  bodyKind: 'none' | 'json' | 'text';
  auth: Auth;
  assertions: Assertion[];
  note: string;
}

export interface Folder {
  id: string;
  name: string;
  requests: ApiRequest[];
}

export interface Collection {
  id: string;
  name: string;
  summary: string;
  folders: Folder[];
}

export interface Environment {
  id: string;
  name: string;
  vars: Pair[];
}

export interface AssertionOutcome {
  assertionId: string;
  label: string;
  passed: boolean;
  actual: string;
  expected: string;
  detail: string;
}

export interface RequestOutcome {
  requestId: string;
  requestName: string;
  method: Method;
  url: string;
  status: number | null;
  statusText: string;
  timeMs: number;
  bytes: number;
  ok: boolean;
  error?: string;
  assertions: AssertionOutcome[];
}

export interface RunRecord {
  id: string;
  collectionId: string;
  collectionName: string;
  environmentName: string;
  startedAt: string;
  durationMs: number;
  outcomes: RequestOutcome[];
}

export interface HttpResult {
  status: number;
  statusText: string;
  headers: Array<[string, string]>;
  body: string;
  bytes: number;
  timeMs: number;
  ok: boolean;
  url: string;
  error?: string;
  corsHint?: boolean;
}

export interface PerfSample {
  index: number;
  timeMs: number;
  status: number | null;
  ok: boolean;
}

export interface PerfSummary {
  iterations: number;
  concurrency: number;
  totalMs: number;
  mean: number;
  min: number;
  max: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  rps: number;
  failures: number;
  samples: PerfSample[];
  statusCounts: Record<string, number>;
}

export interface AuthProbeResult {
  authed: { status: number | null; ok: boolean; timeMs: number; error?: string };
  anonymous: { status: number | null; ok: boolean; timeMs: number; error?: string };
  verdict: 'protected' | 'open' | 'rejected' | 'broken' | 'inconclusive';
  headline: string;
  detail: string;
}

export const emptyAuth = (): Auth => ({
  kind: 'none',
  token: '',
  username: '',
  password: '',
  headerName: 'X-Api-Key',
  queryName: 'api_key',
});
