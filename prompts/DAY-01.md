# Codex initial task — Day 1, 2026-12-24 (KST)

Copy this prompt into Codex with the repository open, or ask Codex to execute this file.

## Objective
Initialize the smallest Proofkit foundation and prove a renderer-independent Vue codebase. Vapor is a learning trial, not a completion dependency. Do not implement product CRUD, AI generation, full runner, SSE or evidence today; those belong to later milestones.

## Before implementation (approval gate)
Read AGENTS.md, docs/PROGRESS.md, the relevant sections of docs/SPEC.md, docs/ARCHITECTURE.md, docs/ROADMAP.md and docs/DECISIONS.md.
Inspect working tree and existing code, Node/pnpm versions, package metadata and official docs for Vue 3.6 RC, plugin-vue forced Vapor, experimental router exports, runtime and peers. Historical version candidates are not tested facts. Report actual observations, plan, exact proposed dependencies, expected files and potential blockers. Wait for user approval before implementation.

## Tasks after approval
1. Workspace: apps/web, apps/server, packages/contracts, pnpm scripts, TS/lint basics, .gitignore, .env.example (blank key), health route. Keep folder depth shallow and use app + business domain names. Use minimal skeleton only.
2. Pin exact compatible prerelease runtime/compiler/router/plugin versions, install and record lockfile; check duplicates and peer/engine warnings. Install Chromium via Playwright. No blind overrides or unverified latest versions.
3. Implement renderer switch per ARCHITECTURE: same ordinary script-setup SFCs; Vite feature flag + renderer alias; app/main.ts, renderer.vapor.ts, renderer.vdom.ts, router.ts, App.vue. No copied components. Cross-platform scripts dev:vapor/dev:vdom/build:vapor/build:vdom, separate outputs, actual mode marker; dev/build defaults reflect final gate.
4. Implement temporary Playground (e.g. app/RendererPlayground.vue and a second shallow route) with deterministic data: counter/ref/computed, v-if toggle, keyed v-for 1,000 event rows with targeted update/append/reorder; native form/v-model; small child props/emit/slots; DOM ref; onMounted/unmount effect cleanup; nested event and stopPropagation test as used by app; link and imperative router navigation, route params, back/refresh. Include data-testid or accessible role/label selectors. Do not build full dashboard.
5. Playwright smoke: same tests for both modes, use unique ports or explicit serial fresh servers; assert mode marker, no unexpected page errors, expected UI, navigation, forms, component comms, list update and event behavior. Check both dev and production build at least representative smoke for built apps. Validate compiler output or build/runtime evidence of actual Vapor; no interop masking in pure trial. Mock data only.
6. Run relevant typecheck, lint, builds and smoke tests; verify Fastify health. Record actual commands and exit result, artifact locations if useful. Verify VDOM independently, even if Vapor fails.

## Proposed timebox (about 4–6 focused hours; adjust with user)
- 30–45 min: inspect and dependency compatibility.
- 60–90 min: workspace, health, rendering setup.
- 60 min: Playground and test fixtures.
- 60–90 min: smoke tests, production build and fallback.
- 30 min: decision record and next steps.
Timebox Vapor-exclusive debugging to ~60 minutes beyond setup; don't spend the entire day on unstable framework internals.

## Gate (critical)
| Outcome | Decision |
|---|---|
| Verified compiler mode + both builds + same critical browser tests pass, no blocker | Adopt Vapor trial; keep VDOM build/test |
| Vapor-specific failure, VDOM on RC passes | Choose VDOM on RC, record issue; default scripts VDOM |
| RC breaks both | Switch to verified stable Vue/router/plugin; isolate/remove unsupported experimental imports/config; verify stable VDOM |
| Even stable VDOM fails | Stop and report foundation blocker; do not mark Day 1 complete |

Critical: native reactivity/conditional/list/forms, props/emit/slot, RouterLink/View and navigation, DOM/event semantics used by Proofkit, production build, no unexpected runtime error, verified fallback. Any known deviation must be documented and approved, not hidden by disabling tests. Noncritical benchmark not required. Do not claim Fallback success based solely on config or types.

## Output / completion
- Working scaffolding, pnpm lockfile, renderer build scripts, temporary PoC, smoke tests, health.
- Update docs/PROGRESS.md and docs/DECISIONS.md with command results, installed versions, timebox, risks, actual final renderer, default commands, verified fallback and next Day 2 tasks.
- Summarize actual changes and skipped validations. Do not auto-commit/push; offer logical commit message e.g. "chore: initialize proofkit workspace and verify renderers".
- If no registry/browser access, document exact missing prerequisite; do not fabricate tests or decide Vapor is safe.

## Later checks
When relevant, keep both viable modes tested during feature development. Optional Day 10 comparable VDOM vs Vapor benchmark: same Vue RC, same production settings/browser/hardware/data, 1k/10k rows, initial render and update timing, bundle sizes, repeated warmed-up trials with median and limitations; no preclaimed performance advantage. If stable fallback chosen, do not treat different Vue versions as a fair renderer-only comparison.
