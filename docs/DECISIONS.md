# Decision log

Initial entries consolidated 2026-12-21 (KST). "Accepted design" means agreed approach, not implementation/compatibility verification. Future updates append dated decisions and mark superseded entries.

| ID | Decision | Status / rationale |
|---|---|---|
| D001 | Local-first browser verification & evidence MVP | Accepted design: meaningful repeatable workflow, no hosting/auth/billing |
| D002 | Vue 3.6 RC exploratory Vapor first | Accepted trial; learning objective; prerelease exposes compatibility risk, pending Day 1 gate |
| D003 | One shared SFC codebase, Vite compile-mode switch, renderer-specific bootstrap/router components | Proposed mechanism, NOT VERIFIED; prevents duplicating app; default switches to VDOM if Vapor fails; stable Vue rollback if RC itself fails |
| D004 | Shallow Screaming Architecture only | Accepted; business domain folders colocate related files on both FE/BE; no deep technical-role layering |
| D005 | TypeScript + pnpm workspace; shared Zod contracts | Accepted design; exact package versions pending verification |
| D006 | Fastify + Playwright Test; isolated runner child process and fixed static test | Accepted design; use reporter, assertions and native traces; no generated executables |
| D007 | LLM Structured Outputs creates drafts only | Accepted; validate schema/rules, human review and explicit run; manual path with no key |
| D008 | SSE with REST snapshot and replay/reconciliation | Accepted; run independent of connection; bounded buffer and persisted terminal state |
| D009 | JSON local storage and evidence files | Accepted; generated paths, atomic write, no database for MVP |
| D010 | Eight actions, Chromium, one scenario per run, one active run at a time | Consolidation: reduces orchestration burden; P1 mobile and selected-step rerun; warnings are not automatically assertion failures |
| D011 | Safety: authorized local/dev/staging targets, allowlisted actions/origins, restricted listener and evidence | Accepted design; not a production security sandbox |
| D012 | Runner before AI | Consolidation: Day 2 minimal spike; Day 5 full runner; Day 6 AI; swap earlier draft order to keep AI off critical execution path |
| D013 | No extra library by default; Pinia deferred | Accepted design; prioritize Vapor compatibility and shallow UI |
| D014 | Version pinning and Day 1 validation | Accepted; historical candidates only, choose actual compatible versions; no verified installed versions |
| D015 | Codex context is repository docs | Accepted; progress updated daily; avoid premature Skills/Harness complexity |

## Day 1 decision record — pending
- Actual Vue/compiler/plugin/router/Node/pnpm versions:
- Proof compiled with Vapor rather than accidentally VDOM:
- Test matrix commands and results:
- Critical blockers and time spent:
- Final mode (Vapor / VDOM-on-RC / stable VDOM / blocked):
- Why and consequences:
- Default dev/build scripts:
- Follow-up issues:
