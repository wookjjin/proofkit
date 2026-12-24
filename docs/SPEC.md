# Proofkit v0.1.0 — MVP Specification

This document defines the MVP acceptance criteria. See [release verification](RELEASE.md) for actual results and remaining limitations.

## Product
Target users: developers, especially frontend developers using AI coding agents. Problem: manually checking browser functionality after generated code changes is repetitive and often lacks reproducible evidence.
Goal: connect requirements, approved browser-test scenarios, actual execution, and inspectable proof. Local single-user developer tool; no account, billing, team or hosted service in MVP.

## Priorities
- P0: project management, manual scenario CRUD/editor, optional-key AI draft generation, explicit review/run, eight actions, Chromium, run history/results, SSE, evidence, HTML/Markdown/JSON reports, full failed-scenario rerun, demo/release docs.
- P1: mobile viewport preset, richer editor (drag-and-drop rather than basic reorder buttons), selected-step rerun only when safe prerequisites replay is designed, performance comparison of renderers.
- P2 / excluded: AI failure analysis, GitHub/CI/PR integration, MCP server, multiple browsers, autonomous code execution, multi-user/auth, cloud storage, payments, arbitrary script/file/cookie/session import/export, parallel scheduling and complex test orchestration.
- P0 runs sequentially, one active run at a time; a rejected concurrent run returns a clear error (no hidden queue). A run represents one scenario, making rerun and historical results unambiguous. Multiple scenarios can be executed individually; suite/batch orchestration is out of scope.

## P0 functional requirements
### Projects
- Add, edit, list, detail and delete a project (name, description optional, base URL, timeout default 10s, timestamps, desktop viewport). Validate URLs; show reachability check using authorized target.
- Allow explicit origins when a target requires redirects/resources across origins, not blanket access.
- Delete must not silently remove evidence; deny deletion if an active run exists, request confirmation/designed explicit cascade or preserve historical records.
- Desktop default; optional mobile preset is P1.

### Scenarios
- List and CRUD per project; title/description, ordered steps with stable IDs, action/target/value.
- Manual authoring works without LLM key. Editor supports adding/removing steps, basic reorder, editing and schema error feedback.
- AI generation accepts requirements, project metadata and optionally user-supplied locator hints; uses Structured Outputs + Zod + semantic validation. Return drafts only, never auto-execute or automatically persist as approved.
- AI does not know the live DOM unless supplied; locator guesses must be reviewed. Require at least one explicit assertion for scenario validity before run; user clicks Run after review/save.
- Preserve requirement text or notes where supplied, scenario revision snapshot for each run. Never put real credentials in a prompt.
- Handle invalid JSON/schema violations, model refusal/incomplete output, absent key, timeout, and provider error with actionable messages.

### Supported actions (exactly eight)
| Action | Fields | Semantics |
|---|---|---|
| navigate | url | Resolve relative URL against project base; allowed HTTP(S) origins only |
| click | target | Click the uniquely matching locator |
| fill | target, value | Fill text (test-only values) |
| selectOption | target, value | Select native option by value |
| check | target | Check form control |
| expectVisible | target | Playwright visibility assertion |
| expectText | target, value | Text assertion; choose and document exact/contains convention |
| expectUrl | value | Resolve URL and compare expected URL; no arbitrary regex input |

Locator discriminator: role (with accessible name and role), label, placeholder, text, testId, css (six formats; testId/CSS were previously grouped). Deterministic locator resolution; prefer accessibility-based locators; no arbitrary JS. Fail clearly for unavailable/ambiguous locators. One scenario uses isolated browser context, timeout defaults to 10s per operation, finite overall process timeout. Stop subsequent steps on first failure (remaining steps skipped), clean up browser/process. No arbitrary test script generation.

Example draft (illustrative, IDs assigned/validated by server; disposable demo values):
```json
{
  "title": "Login success",
  "description": "Verify a test user can access dashboard",
  "steps": [
    {"id":"s1","action":"navigate","url":"/login"},
    {"id":"s2","action":"fill","target":{"by":"label","value":"이메일"},"value":"demo@example.test"},
    {"id":"s3","action":"fill","target":{"by":"label","value":"비밀번호"},"value":"demo-only"},
    {"id":"s4","action":"click","target":{"by":"role","role":"button","value":"로그인"}},
    {"id":"s5","action":"expectUrl","value":"/dashboard"}
  ]
}
```

### Runs
- POST starts accepted, immutable scenario snapshot; create run record immediately, transition queued → running → passed/failed; infrastructure failure distinct from assertion result via failureKind, and cancelled reserved for interrupted shutdown/optional cancellation (no cancel UI required).
- Show run history, summary, step results and durations, timestamps, failed step/error. Rerun creates a new run; never mutate old evidence.
- SSE: real-time step start/pass/fail, artifact available, final status, reconnect / sequence IDs. REST snapshot is canonical; reconnect can reload snapshot when replay unavailable. Disconnect does not stop test.
- Failures or crashes persist terminal status; on restart reconcile stale nonterminal runs as interrupted/failed. A run passes only if all actions and assertions pass; diagnostic console/network errors warn by default (not automatic assertion failures). Explain this in UI/report.

### Evidence
- Full-page screenshot after final success and best effort at failure, console warnings/errors, uncaught page errors, failed requests and HTTP 4xx/5xx responses (distinct), failure trace (retain-on-failure).
- Record essential metadata (type, timestamp, run/step ID where known, status, redacted URL/message); omit request/response bodies by default. Trace/screenshot may contain sensitive UI or data; warn, prefer disposable targets, keep artifacts private/local, no guarantee of complete redaction.
- Evidence collection errors are visible; never fabricate evidence. Artifact list and safe artifact lookup by ID; no user-provided disk paths.

### Reporting
- Reports: JSON machine-readable; HTML readable with escaped content, linked safe evidence; Markdown export for sharing (redacted, warn before sharing).
- Include project, run ID, scenario revision/title, requirement notes (if supplied), execution time, step count including skipped, PASS/FAIL, diagnostics, timings, failure screenshot and Trace links when available. Indicate missing evidence.
- Optional project overview can aggregate runs, but no suite-level pass-rate claim. Negative login test is PASS if expected error assertion passes.

## REST API
Use /health directly on Fastify. Prefix every other path with /api. Responses are JSON except SSE, file downloads and empty responses. Validate request params and bodies; consistent errors e.g. { code, message, details? }.

| Method / path | Purpose |
|---|---|
| GET /health | Health |
| GET, POST /projects | List/create |
| GET, PATCH, DELETE /projects/:id | Detail/update/delete |
| POST /projects/:id/check | Authorized reachability |
| GET, POST /projects/:id/scenarios | List/create manual or reviewed draft |
| GET /scenarios/generation-status | Server configuration status |
| POST /projects/:id/scenarios/generate | Return a draft from requirements and optional locator hints |
| GET, PATCH, DELETE /scenarios/:id | Detail/update/delete |
| POST /scenarios/:id/runs | Explicit execution / rerun with a quoted If-Match revision and no body |
| GET /projects/:id/runs | History |
| GET /runs/:id | Current and terminal snapshot |
| GET /runs/:id/events | SSE stream |
| GET /runs/:id/evidence | Evidence metadata |
| GET /runs/:id/evidence/:evidenceId | Authorized artifact |
| GET /runs/:id/report?format=json\|html\|markdown | Report export |

Response create-run: 202 + { id, scenarioId, status: "queued" } (planned). 400 invalid request, 404 missing, 409 active-run/delete conflict, 503 provider unavailable. No account auth in local-only MVP; restrict local listener/origins, validate host and mutation requests.

## Acceptance/demo
- Register disposable demo app, create manual scenario and generate one schema-valid draft if configured; user can edit/save.
- Successful login assertion PASS; invalid password error assertion PASS; wrong/missing locator or intentionally hidden button FAIL; server/page failure captured when applicable.
- Show live step progress; disconnect/reconnect without losing final result; compare current GET snapshot.
- Verify real failure screenshot and logs, Trace accessible if produced, history after restart; rerun creates different ID. Generate valid HTML/Markdown/JSON. Manual workflow remains usable without API key.
- Build/run chosen renderer, verify VDOM fallback, test actual runner and schema, document commands and any skipped validations. README-based local demo runnable by another developer. No external deployment required.
