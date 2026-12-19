import type { Assertion, AssertionOutcome, HttpResult } from './types';

export function readPath(root: unknown, path: string): { found: boolean; value: unknown } {
  const clean = path.replace(/^\$\.?/, '').replace(/^\./, '');
  if (!clean) return { found: true, value: root };
  const tokens: Array<string | number> = [];
  for (const part of clean.split('.')) {
    const match = part.match(/^([^[\]]*)((\[\d+\])*)$/);
    if (!match) return { found: false, value: undefined };
    if (match[1]) tokens.push(match[1]);
    for (const index of match[2].matchAll(/\[(\d+)\]/g)) tokens.push(Number(index[1]));
  }
  let current: unknown = root;
  for (const token of tokens) {
    if (current === null || current === undefined) return { found: false, value: undefined };
    if (typeof token === 'number') {
      if (!Array.isArray(current)) return { found: false, value: undefined };
      if (token >= current.length) return { found: false, value: undefined };
      current = current[token];
    } else {
      if (typeof current !== 'object') return { found: false, value: undefined };
      const record = current as Record<string, unknown>;
      if (!Object.prototype.hasOwnProperty.call(record, token)) return { found: false, value: undefined };
      current = record[token];
    }
  }
  return { found: true, value: current };
}

function describe(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value.length > 120 ? `${value.slice(0, 120)}...` : value);
  if (typeof value === 'object') {
    const text = JSON.stringify(value);
    return text.length > 160 ? `${text.slice(0, 160)}...` : text;
  }
  return String(value);
}

function actualType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function parseBody(result: HttpResult): unknown {
  if (!result.body) return undefined;
  try {
    return JSON.parse(result.body);
  } catch {
    return undefined;
  }
}

export function assertionLabel(assertion: Assertion): string {
  switch (assertion.kind) {
    case 'status':
      return `status ${assertion.op === 'eq' ? '=' : '!='} ${assertion.expected}`;
    case 'status-class':
      return `status is ${assertion.expected}`;
    case 'json-path':
      return `${assertion.target} ${assertion.op} ${assertion.expected}`;
    case 'json-type':
      return `${assertion.target} is ${assertion.expected}`;
    case 'header':
      return `header ${assertion.target} ${assertion.op} ${assertion.expected}`;
    case 'body-contains':
      return `body contains ${assertion.expected}`;
    case 'response-time':
      return `time ${assertion.op === 'lt' ? '<' : '>'} ${assertion.expected}ms`;
    default:
      return assertion.kind;
  }
}

/** Evaluates one assertion against a real response. No response, no pass. */
export function evaluateAssertion(assertion: Assertion, result: HttpResult): AssertionOutcome {
  const base = {
    assertionId: assertion.id,
    label: assertionLabel(assertion),
    expected: assertion.expected,
  };

  if (result.error) {
    return {
      ...base,
      passed: false,
      actual: 'no response',
      detail: result.error,
    };
  }

  const expected = assertion.expected.trim();
  const json = parseBody(result);

  switch (assertion.kind) {
    case 'status': {
      const target = Number(expected);
      const passed = assertion.op === 'eq' ? result.status === target : result.status !== target;
      return { ...base, passed, actual: String(result.status), detail: `Response status was ${result.status}.` };
    }
    case 'status-class': {
      const wanted = expected.toLowerCase().replace('xx', '');
      const passed = String(result.status).startsWith(wanted);
      return { ...base, passed, actual: String(result.status), detail: `Expected a ${wanted}xx status, got ${result.status}.` };
    }
    case 'response-time': {
      const limit = Number(expected);
      const passed = assertion.op === 'lt' ? result.timeMs < limit : result.timeMs > limit;
      return { ...base, passed, actual: `${result.timeMs}ms`, detail: `Round trip took ${result.timeMs}ms.` };
    }
    case 'header': {
      const header = result.headers.find(([key]) => key.toLowerCase() === assertion.target.trim().toLowerCase());
      if (!header) {
        const passed = assertion.op === 'exists' ? false : false;
        return {
          ...base,
          passed,
          actual: 'absent',
          detail: 'The header was not visible to the browser. CORS only exposes a few response headers unless the API opts in with Access-Control-Expose-Headers.',
        };
      }
      const value = header[1];
      const passed = assertion.op === 'contains' ? value.includes(expected) : value === expected;
      return { ...base, passed, actual: value, detail: `${assertion.target} was ${JSON.stringify(value)}.` };
    }
    case 'body-contains': {
      const passed = result.body.includes(expected);
      return { ...base, passed, actual: passed ? 'found' : 'missing', detail: `${result.body.length} characters scanned.` };
    }
    case 'json-type': {
      if (json === undefined) {
        return { ...base, passed: false, actual: 'not JSON', detail: 'The body did not parse as JSON.' };
      }
      const { found, value } = readPath(json, assertion.target);
      const actual = found ? actualType(value) : 'missing';
      const passed = found && actual === expected;
      return { ...base, passed, actual, detail: found ? `${assertion.target} is ${actual}.` : `${assertion.target} is not present in the response.` };
    }
    case 'json-path':
    default: {
      if (json === undefined) {
        return { ...base, passed: false, actual: 'not JSON', detail: 'The body did not parse as JSON.' };
      }
      const { found, value } = readPath(json, assertion.target);
      if (!found) {
        return { ...base, passed: false, actual: 'missing', detail: `${assertion.target} is not present in the response.` };
      }
      let passed = false;
      switch (assertion.op) {
        case 'exists':
          passed = true;
          break;
        case 'eq':
          passed = String(value) === expected;
          break;
        case 'neq':
          passed = String(value) !== expected;
          break;
        case 'contains':
          passed = typeof value === 'string' ? value.includes(expected) : JSON.stringify(value).includes(expected);
          break;
        case 'lt':
          passed = Number(value) < Number(expected);
          break;
        case 'gt':
          passed = Number(value) > Number(expected);
          break;
        case 'type':
          passed = actualType(value) === expected;
          break;
        default:
          passed = false;
      }
      return { ...base, passed, actual: describe(value), detail: `${assertion.target} resolved to ${describe(value)}.` };
    }
  }
}

export function evaluateAll(assertions: Assertion[], result: HttpResult): AssertionOutcome[] {
  return assertions.filter((a) => a.enabled).map((a) => evaluateAssertion(a, result));
}

export function newAssertion(): Assertion {
  return {
    id: `as-${Math.random().toString(36).slice(2, 8)}`,
    kind: 'status',
    target: '',
    op: 'eq',
    expected: '200',
    enabled: true,
  };
}
