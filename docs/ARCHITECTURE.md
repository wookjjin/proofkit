# Architecture — Proofkit v0.1.0
Design only; not verified in a running environment as of 2026-12-21.

## 1. Technology stack
| Concern | Choice |
|---|---|
| Frontend | Vue 3.6 RC, trial Pure Vapor, VDOM fallback |
| Build/routing | Vite, @vitejs/plugin-vue, Vue Router, TypeScript |
| Styling | Tailwind CSS 4, minimal own native UI, Lucide optional |
| State/HTTP | Composition API + composables, ofetch; Native EventSource for SSE |
| Backend | Node compatible LTS + Fastify, TypeScript, Pino where useful |
| Browser | @playwright/test, Chromium, test.step, custom reporter, Trace Viewer |
| AI | OpenAI Node SDK, Responses API Structured Outputs |
| Contracts | Zod + inferred TypeScript, pnpm workspace package |
| Storage | Local JSON and evidence files; no database |
| Testing | Vitest, Playwright smoke/E2E, vue-tsc, lint |
| Package manager | pnpm, exact RC-related versions + lockfile |

Version candidates from earlier planning (not verified against registry or installed together): Vue 3.6.0-rc.20, Vue Router 5.7.6, Vite 8.4.4, @vitejs/plugin-vue 6.0.11, Node 26 LTS. On Day 1 inspect actual available versions, official peer/engine requirements and migration notes; choose mutually compatible exact versions, including Vue compiler/runtime; do not blindly install these candidates. If prerelease needs explicit peer compatibility handling, document it; do not simply suppress warnings. Node 24 LTS may be considered if needed. No claims of latest versions.
Pinia: not required; only introduce after proven compatibility and actual shared-state need with user approval. No Nuxt/SSR; local SPA.

## 2. Shallow Screaming Architecture (target shape, not mandatory file inventory)
```text
proofkit/
├── AGENTS.md
├── README.md
├── apps/
│   ├── web/
│   │   ├── index.html
│   │   ├── vite.config.ts
│   │   ├── playwright.config.ts
│   │   └── src/
│   │       ├── app/
│   │       │   ├── App.vue
│   │       │   ├── main.ts
│   │       │   ├── router.ts
│   │       │   ├── renderer.vapor.ts
│   │       │   └── renderer.vdom.ts
│   │       ├── projects/
│   │       │   ├── ProjectPage.vue
│   │       │   ├── ProjectList.vue
│   │       │   ├── ProjectForm.vue
│   │       │   └── project.api.ts
│   │       ├── scenarios/
│   │       │   ├── ScenarioPage.vue
│   │       │   ├── ScenarioEditor.vue
│   │       │   ├── ScenarioStep.vue
│   │       │   └── scenario.api.ts
│   │       ├── runs/
│   │       │   ├── RunPage.vue
│   │       │   ├── RunProgress.vue
│   │       │   ├── RunEventLog.vue
│   │       │   ├── run.api.ts
│   │       │   └── useRunEvents.ts
│   │       ├── evidence/
│   │       │   ├── EvidencePanel.vue
│   │       │   ├── ScreenshotViewer.vue
│   │       │   └── evidence.api.ts
│   │       ├── reports/
│   │       │   ├── ReportPage.vue
│   │       │   └── report.api.ts
│   │       └── shared/
│   │           ├── BaseButton.vue
│   │           ├── http.ts
│   │           └── styles.css
│   └── server/
│       └── src/
│           ├── app.ts
│           ├── projects/
│           │   ├── project.routes.ts
│           │   ├── project.service.ts
│           │   └── project.storage.ts
│           ├── scenarios/
│           │   ├── scenario.routes.ts
│           │   ├── scenario.service.ts
│           │   └── scenario.generator.ts
│           ├── runs/
│           │   ├── run.routes.ts
│           │   ├── run.service.ts
│           │   ├── run.runner.ts
│           │   ├── run.reporter.ts
│           │   └── run.events.ts
│           ├── evidence/
│           │   ├── evidence.routes.ts
│           │   └── evidence.service.ts
│           ├── reports/
│           │   ├── report.routes.ts
│           │   └── report.service.ts
│           └── shared/
│               ├── storage.ts
│               ├── process.ts
│               └── errors.ts
├── packages/
│   └── contracts/
│       └── src/
│           ├── project.ts
│           ├── scenario.ts
│           ├── run.ts
│           ├── evidence.ts
│           └── index.ts
├── examples/
│   └── demo-app/
├── docs/
├── prompts/
├── .env.example
├── .gitignore
├── pnpm-workspace.yaml
├── package.json
└── pnpm-lock.yaml
```
Only create files needed by the current task. Co-locate relevant tests using suffixes or a shallow test directory when tooling requires it; no deep trees by role. Shared contracts are authoritative; local UI types may remain domain-local. AI generation belongs to scenarios; Playwright and reporting events belong to runs; no top-level technical layers.

## 3. Renderer fallback — one source, two builds
Use conventional SFC `<script setup lang="ts">` throughout the app (including trivial templates if needed for global compilation). No embedded vapor markers. Build-time switch, not a browser runtime toggle.

Planned mechanism (validate Day 1):
- Vite mode/scripts `dev:vapor`, `dev:vdom`, `build:vapor`, `build:vdom`; use cross-platform `vite --mode vapor|vdom` or equivalent, also accept an explicitly validated PROOFKIT_RENDER_MODE env override if useful. No silent acceptance of invalid mode. Default trial Vapor until gate; default VDOM if gate fails. Use distinct outDir (e.g. dist/vapor and dist/vdom) so builds cannot overwrite one another.
- @vitejs/plugin-vue `features.vapor` should force ordinary script-setup SFCs to Vapor when enabled (API candidate; confirm against installed types/docs).
- Vite alias `@proofkit/renderer` → absolute path to app/renderer.vapor.ts or renderer.vdom.ts. Resolve `@` separately to src if used. An ambient module declaration for common mountApp signature can support typecheck; verify both implementation files. Main entry must be index.html → src/app/main.ts; no renderer importing the other.
- main.ts only imports mountApp from alias, then calls it; both implementations have same public signature. Each registers its compatible RouterLink and RouterView, uses the same route definitions and mounts App.
- Vapor: createVaporApp, candidate imports from vue-router/experimental/vapor. VDOM: createApp, normal vue-router components. Confirm actual plugin install behavior, registration order (router may register VDOM components), and route navigation before freezing implementation. No experimental route resolver unless necessary and agreed.
- No vaporInteropPlugin in pure baseline; mixing VDOM defeats pure comparison. Do not import VDOM-only components into shared SFCs.
- Both share Composables, templates, data, contract/API, route config and styles. DOM refs supported only when proven; avoid component public instance internals, Options API, getCurrentInstance, globalProperties, v-memo, JSX, unverified custom directives. Test event delegation/stopPropagation and slot/emit behavior.
- Smoke tests identical across modes, with Playwright projects and distinct webServer base URLs/ports or serial restarts. Explicitly match each test to its actual renderer and show mode marker. Do not just run the same cached Vite process twice. Build artifacts inspect for expected compiler path/runtime; functional build alone does not prove Pure Vapor.

Reference entry points to check during implementation (not a new compatibility verification): https://github.com/vuejs/core/releases , https://github.com/vitejs/vite-plugin-vue , https://router.vuejs.org/ , https://vuejs.org/about/releases.html .

### Fallback levels
1. If Vapor-specific failure exceeds Day 1 timebox or a critical feature breaks, stop debugging framework internals; run VDOM using the same Vue RC/compiler and shared code. Set default dev/build to VDOM; document reasons, preserve experiment if safe. Continue MVP.
2. If VDOM fails because of RC/tooling itself, switch to a verified compatible stable Vue + router/plugin combination. Remove or isolate unsupported experimental renderer imports/config so typecheck succeeds without Vapor packages. Keep app/domain code; retain experiment in Git rather than require broken builds. Record versions and new verification matrix.
3. If stable VDOM also fails, report foundation blocker and resolve before advancing. Do not label an untested fallback working.

## 4. System and runtime
```mermaid
flowchart LR
  UI["Vue Dashboard"] -->|REST| API["Fastify"]
  API --> GEN["Scenario Generator"]
  GEN --> LLM["OpenAI"]
  API --> COORD["Run Coordinator"]
  COORD -->|spawn fixed runner| RUN["Playwright Test + Chromium"]
  RUN --> APP["Authorized Target App"]
  RUN -->|custom reporter NDJSON| COORD
  RUN --> STORE["Local Evidence Files"]
  COORD --> STORE
  COORD -->|SSE| UI
  API --> STORE
```
- Server validates scenario, snapshots it, assigns run ID and saves queued state. Spawn fixed trusted runner with argument array (shell:false), never interpolate user into commands/test source. Static test file reads validated snapshot from server-created path; uses test.step for each action and stable step ID; map reporter events without counting internal Playwright steps. Assertion engine is deterministic; no LLM in execution.
- Runner handles isolated browser context, finite timeouts, logs/screenshots and retain-on-failure trace; exits cleanly. Coordinator captures stderr, partial/error output, enforces deadline and cleanup. NDJSON line buffering handles partial stdout chunks, non-event logs, invalid events. Persist terminal outcome even if reporter or process crashes.
- Run events envelope: { type, runId, seq, timestamp, stepId?, payload }. Types: run.started, step.started, step.passed, step.failed, evidence.saved, run.completed; terminal payload status + optional failureKind. Canonical run snapshots include skipped steps and sync after stream loss. SSE id=seq, event=type, data=JSON, heartbeat comments; event buffer bounded, Last-Event-ID replay when available, otherwise refetch snapshot. Close stream on terminal; clean listeners. Browser disconnect never cancels run.
- SPA via Vite dev proxy or same-origin local static serving/API proxy. Bind to loopback, validate host/origin, limit CORS, mutations and request sizes. No user-provided shell commands.

## 5. Data / contracts
Use shared Zod discriminated unions for action and locator, runtime validation at API/runner boundaries.
- Project: id, name, description?, baseUrl, allowedOrigins[], timeoutMs, viewport{width,height}, createdAt, updatedAt.
- Scenario: id, projectId, title, description, requirements?, steps[], revision, createdAt, updatedAt. Stable step IDs; at least one assertion for run.
- Run: id, projectId, scenarioId, scenarioRevision, immutable scenario snapshot reference, status queued|running|passed|failed|cancelled, failureKind? assertion|infrastructure|interrupted, startedAt/completedAt nullable, durationMs, stepResults[{stepId,status,durationMs?,error?}], artifact metadata. Step statuses pending|running|passed|failed|skipped.
- Evidence: id, runId, stepId?, type screenshot|trace|console|network|report, fileName (server-assigned), mimeType, createdAt. Public API returns evidence ID and safe link, no uncontrolled local path.
- Local storage (default .proofkit via server config):
```text
.proofkit/
  projects/
    <project-id>/
      project.json
      scenarios/
        <scenario-id>.json
      runs/
        <run-id>/
          scenario.snapshot.json
          run.json
          console.json
          network.json
          screenshots/
          trace.zip
          report.html
          report.md
          report.json
```
Single writer per run, atomic JSON writes via same-dir temp+rename, safe generated IDs, no path traversal, check file resolution within root, size/log bounds; do not delete active run data. Restart reconciles interrupted runs. Keep artifacts ignored by Git.

## 6. Security and limitations
- Local trusted developer tool only. Run exclusively on targets user controls/has permission to test. Restrict page navigation and redirects to approved HTTP(S) origins; use browser request interception to enforce allowed destinations (consider dependencies/CORS/service workers, block unapproved redirects/popups, disable service workers if required). Avoid accepting arbitrary server-side fetch/URL; check IP/origin policy, including reachability checks. Local access is intentional, not a general SSRF-safe sandbox. External production/hosted use requires stronger network/process isolation and auth; this MVP is not that.
- Never accept file/javascript/data URL navigation, arbitrary script/eval/import/upload/download or cookie extraction. Don't send secrets in prompts. Key only server env. Log redaction, escaped HTML/Markdown control text; best effort only for trace/screenshot, never publish real credentials.
- Deterministic PASS covers assertions, not code security or all flows. AI output is untrusted schema-valid data, not proof.

See SPEC.md for endpoints, priorities and acceptance.
