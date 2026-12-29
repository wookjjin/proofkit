# Proofkit — Agent Instructions

## Project
Proofkit is a local-first developer tool that converts natural-language acceptance requirements into reviewable JSON browser-test scenarios, executes approved scenarios with Playwright, and collects verifiable evidence. MVP: 2026-12-24 through 2027-01-03 (11 calendar days, KST). Communicate in Korean; use English for identifiers and filenames.

## v0.2 scope
- Follow the v0.2 acceptance criteria in docs/SPEC.md and the Day 12–17 plan in docs/ROADMAP.md. Preserve v0.1 data and reporting defaults.
- Distinguish live provider results, replayed drafts and mock responses. Keep paid checks explicit and separate from routine regression.
- Failure analysis is advisory. Require review of the sanitized payload before sending it. Keep original artifacts local and never let model output change a verdict or trigger execution.

## Read the right context
- Always inspect the current repository, this file, and [docs/PROGRESS.md](docs/PROGRESS.md) before starting work.
- Read the relevant parts of [docs/SPEC.md](docs/SPEC.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/ROADMAP.md](docs/ROADMAP.md), and [docs/DECISIONS.md](docs/DECISIONS.md). For Day 1 use [prompts/DAY-01.md](prompts/DAY-01.md).
- The repository and actual test results are authoritative for implementation status. These starter documents describe a plan, not implemented software. Respect user instructions and don't silently change agreed scope.

## Architecture and stack
- ONLY Screaming Architecture as the organizing principle: shallow, business-domain-first folders (`projects`, `scenarios`, `runs`, `evidence`, `reports`); colocate related files. Avoid technical-role subfolders and unsolicited architectural patterns. Small `app` and `shared` exceptions are for bootstrap and genuinely shared infrastructure.
- pnpm workspace, Vue 3.6 RC + Vite + TypeScript, Vue Router, Tailwind CSS 4, ofetch, Native EventSource; Fastify, Playwright Test (Chromium), OpenAI Structured Outputs, Zod, local JSON/files. Use Composition API and composables; adding Pinia or component libraries is not required.
- Shared runtime schemas and inferred types belong in `packages/contracts`. Do not duplicate cross-boundary contracts.
- Keep browser runner, REST, events and storage independent of frontend rendering. Avoid speculative abstraction.

## Rendering rules
- Trial Pure Vapor first; Day 1 determines whether to adopt it. A VDOM fallback is mandatory, not optional.
- Use ordinary `<script setup lang="ts">` in every app SFC; never hardcode the `vapor` marker. Build-time compiler configuration sets the mode. Only `app/renderer.*.ts` knows the renderer bootstrap and renderer-specific router components.
- No Options API, implicit public component-instance internals, `getCurrentInstance()`, `globalProperties`, `v-memo`, JSX, or unverified VDOM-only component libraries. Test slots, refs, nested events, and routers in both modes.
- Confirm actual RC/compiler/plugin/router compatibility; pin exact dependency versions and commit lockfile. Never present previous suggested versions as verified installs. Keep VDOM-only stable-version escape route documented if the RC itself fails.
- Smoke-test and build both modes while Vapor is viable. If Day 1 fails, switch the default to VDOM and record the decision; do not waste the holiday fixing framework internals.

## Safety and scope
- AI generates JSON data only. Validate against the schema and allowlist, require human review and explicit execution. No arbitrary generated JS, eval, shell, or test-module imports.
- Test only authorized local/development/staging applications; restrict destinations, reject unsafe schemes, and isolate browser contexts. Bind Proofkit locally. No production-facing multi-tenant service.
- Keep keys server-side; use test accounts; redact logs and reports, avoid captures of secrets, and keep .env and .proofkit out of Git. Never expose arbitrary artifact paths.
- Do not implement Day N+1 features without request. Prefer working vertical slices and tests over decorative UI.

## Workflow / Definition of Done
1. Inspect current state and today's scope; communicate a short plan and expected files. For the initial Day 1 task, wait for the user's implementation approval after planning.
2. Implement only agreed scope. Run relevant type checks, lint, unit tests, smoke/E2E tests and builds; verify both renderers when applicable.
3. Report actual commands, observed results, skipped checks and blockers honestly. No invented PASS results.
4. Update PROGRESS.md with completed work, evidence, next action and open issues. Record significant decisions in DECISIONS.md including superseded ones.
5. Do not commit, push, or perform destructive changes unless the user requests or authorizes them. Suggested commits are fine.

MVP priorities and acceptance criteria are defined in SPEC.md. If a conflict emerges, surface it and document the agreed resolution.
