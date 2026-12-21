# Proofkit

**AI-assisted browser verification & evidence tool**

Proofkit turns natural-language requirements into editable test scenarios, runs them on Chromium, streams progress, and records screenshots, failures, logs and reports so a developer can inspect the evidence behind the result.

## Status
Planning starter only, prepared on 2026-12-21 (KST). No app, package installation, browser execution, compatibility test or production build has been performed. Development target: 2026-12-24–2027-01-03.

## MVP workflow
1. Register an authorized test target URL.
2. Enter acceptance requirements or manually create a JSON scenario.
3. Review/edit the draft, save it, and explicitly start a run.
4. Run allowlisted actions using Playwright Test on Chromium.
5. Watch progress over SSE.
6. Inspect assertions, screenshots, console/network errors and failure Trace; export the report and rerun a failed scenario.

Passing assertions establishes only the tested behavior, not correctness or security of the entire application.

## Stack
Vue 3.6 RC (Vapor trial + VDOM fallback), Vite, TypeScript, Vue Router, Tailwind CSS 4, ofetch, Native EventSource, Fastify, Playwright Test, OpenAI Structured Outputs, Zod, Vitest, pnpm workspace, local JSON/files. Domain-first shallow Screaming Architecture.

## Start with Codex
1. Extract this archive into an empty `proofkit` repository root (or review and merge files into an existing repo; don't overwrite existing work blindly).
2. Optionally initialize Git with `git init` and commit these documents as a baseline.
3. Open the folder in Codex or run `codex` there if installed.
4. Ask: “AGENTS.md와 prompts/DAY-01.md를 기준으로 Day 1 작업 계획을 먼저 제시해 줘.”
5. Review the plan, approve implementation, and verify real results. Subsequent tasks reference ROADMAP and PROGRESS.

There is deliberately no runnable scaffold in this ZIP. The following are **planned** commands, not available until Day 1 implements scripts:
`pnpm install`, `pnpm dev:vapor`, `pnpm dev:vdom`, `pnpm build:vapor`, `pnpm build:vdom`, `pnpm verify:renderers`.
Day 1 will establish exact command names, supported runtime versions and a lockfile.

## Project context
| Document | Responsibility |
|---|---|
| [AGENTS.md](AGENTS.md) | Persistent agent instructions |
| [SPEC.md](docs/SPEC.md) | Product scope, API, acceptance |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Design, layout, renderers, contracts |
| [ROADMAP.md](docs/ROADMAP.md) | Eleven-day milestones |
| [PROGRESS.md](docs/PROGRESS.md) | Actual state and next action |
| [DECISIONS.md](docs/DECISIONS.md) | Design decisions and rationale |
| [DAY-01.md](prompts/DAY-01.md) | Initial Codex task / validation gate |

## Future environment (not yet implemented)
Use a compatible Node LTS, pnpm and Chromium installed by Playwright. API key is optional for manual scenarios. A planned .env.example contains PORT, PROOFKIT_DATA_DIR, OPENAI_API_KEY and OPENAI_MODEL (no real secrets); only the server receives the key. Never commit actual .env, local evidence, test credentials or generated logs.

Local-first; do not expose the service publicly. Use disposable development test accounts.
