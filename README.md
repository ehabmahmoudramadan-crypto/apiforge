# APIForge

An HTTP workbench and quality suite that runs entirely in the browser. You build requests, save
environments, write assertions, run a collection, load-test a single endpoint, audit whether an
endpoint actually enforces auth, and export the whole thing as a CI job.

Live: https://ehabmahmoudramadan-crypto.github.io/apiforge/

---

## What is real, and what is not

This is a static site on GitHub Pages. There is no application server behind it, so anything that
would need one is either done honestly in the browser or clearly marked as generated output.

**Real, running in your tab right now:**

- Requests. `fetch` with your method, headers, query params and body. The status, headers, byte
  count and timing you see are the response the browser got.
- Environments. Variable sets stored in `localStorage`, substituted into URLs, headers, bodies and
  auth fields as `{{name}}`. Unresolved variables are listed before you send, because sending
  `{{token}}` literally is a very common way to waste twenty minutes.
- Collections. Folders and requests, persisted locally, restorable from the last saved state.
- Assertions. Seven kinds (status, status class, JSON path, JSON type, header, body contains,
  response time), evaluated against the response that came back.
- Collection runs. Sequential, in order, with per-assertion outcomes and a run history kept in the
  browser.
- Load runs. N iterations at fixed concurrency against one request, with a real latency
  distribution, p50/p90/p95/p99 and a failure count.
- Auth audit. The same request sent twice, once as saved and once with the credential stripped. If
  both succeed, the endpoint is answering anonymous callers.
- CI export. A portable collection file, a dependency-free Node runner and a GitHub Actions
  workflow, generated from your collection.

**Not real, and labelled as such in the UI:**

- No hosted collection storage, no shared team workspace, no server-side run history. Everything is
  in your browser's local storage. Clearing site data deletes it.
- The generated workflow runs on GitHub's runners. This site never executes it.
- No accounts, no users, no usage metrics. Nothing here phones home.

## The stack, and what happened to it

The project brief named React, TypeScript, Node.js, PostgreSQL and Docker. What shipped is React and
TypeScript, because that is what GitHub Pages can serve and what actually runs when someone opens the
link.

The other three are present in a narrower, honest form:

- **Node.js** is in the generated `run-collection.mjs`, which is real code: plain Node 18+, built-in
  `fetch`, no dependencies, exits non-zero when an assertion fails. That is the part of this tool
  that legitimately belongs on a server or a CI runner.
- **PostgreSQL** is not running. A database would hold collections, run history and team membership.
  In this build that data lives in `localStorage` behind a single storage module
  (`src/lib/storage.ts`), which is the seam where a real database would attach.
- **Docker** is not running. There is no service to containerise.

Putting a FastAPI or Express backend in a repository and claiming it serves this site would be a
lie the moment someone opens the network tab. The README says what is there instead.

## Research component

**Performance benchmarking.** `src/lib/perf.ts` keeps every sample rather than a mean. It reports
p50, p90, p95, p99, throughput and a histogram, because a mean hides the tail that users actually
feel. Two caveats are stated in the UI: percentiles below 100 samples are a single request, and
these are one browser's round trips over one connection, so they compare two versions of an endpoint
rather than describe server capacity.

**Test coverage analysis.** `src/lib/runner.ts` computes coverage from the collection itself:
endpoints with at least one enabled assertion, total assertions, and endpoints with only one check.
The last number is the useful one. A single `status == 200` assertion passes on an empty body, which
is how a suite goes green while the contract is broken. Coverage here means "what your suite checks",
never "a percentage of the API".

**Automated regression testing.** Each run is stored; `regression()` diffs the newest run against the
one before it and reports only movement: a status that changed, an assertion that used to pass and
now fails, a call that got more than 60% slower. The comparison is done in the browser between your
own runs, and the Coverage view says so.

## Design notes

The visual language is deliberately not a generic dark dashboard: warm graphite rather than blue
black, one ember accent, hairlines instead of shadows, Archivo for interface text and IBM Plex Mono
for anything that is data. Density is adjustable, every view is addressable by hash (`#perf`,
`#coverage`), and the command palette (`Cmd/Ctrl+K`) jumps to a request or switches environment.

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-checks, then emits dist/
npm run preview    # serves the production build
```

Deployment is `.github/workflows/pages.yml`: type-check, build, publish `dist/` to GitHub Pages on
every push to `main`.

## Layout

```
src/
  lib/
    http.ts        request preparation and the real fetch, with timing and byte counts
    template.ts    {{variable}} substitution and URL building
    assertions.ts  the seven assertion kinds and the JSON path reader
    runner.ts      collection runs, coverage, regression diff
    perf.ts        load runs, percentiles, histogram
    authprobe.ts   authenticated vs anonymous comparison
    ci.ts          collection, runner and workflow generation
    storage.ts     local persistence, download and clipboard helpers
    seed.ts        the starting collection (public, CORS-enabled APIs)
  components/      rail, builder, response pane, and one panel per view
  styles/global.css
```

## Limits worth knowing

- CORS decides what you can call. An API that does not send `Access-Control-Allow-Origin` for this
  origin cannot be reached from the browser, and the error you see says so rather than pretending
  the endpoint is down.
- Response headers are only the ones the API exposes via `Access-Control-Expose-Headers`. The
  assertion engine says that when a header assertion cannot see a header, instead of failing
  silently.
- Credentials typed into the Auth tab are stored in `localStorage` in plain text. That is fine for a
  demo token, and it is not fine for a production secret. The UI says this too.

Built by Ehab Mahmoud.
