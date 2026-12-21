# 11-day roadmap (KST)

2026-12-24 through 2027-01-03 inclusive. Day 1 is foundation/gate; Day 2–8 core, Day 9 buffer, Day 10 integration, Day 11 release. All milestones currently pending. Keep to P0, one vertical slice, timebox UI polish. Earlier draft placed AI before runner; this plan moves a minimal runner spike early and full runner before AI so manual verification does not depend on the model.

| Day / date | Focus and tasks | Completion criterion |
|---|---|---|
| 01 Thu 12/24 | Workspace, contracts skeleton, web/server scaffold + health, Vapor/VDOM switch, PoC, smoke/build matrix; compatibility gate per DAY-01 | Both modes tested or verified fallback plus recorded decision, health succeeds |
| 02 Fri 12/25 | JSON storage, project/scenario CRUD, schemas, validation/errors, demo data; timebox minimal static Playwright scenario spike | CRUD via API and one manual browser assertion works (record spike if blocked) |
| 03 Sat 12/26 | Dashboard layout, project list/detail/add/edit/delete, scenario list, reusable native UI, REST via ofetch | UI project flow persists through reload |
| 04 Sun 12/27 | Scenario editor/manual create, step add/delete/reorder, locator/value, validation and review/save, draft UI | Valid manual scenario editable and saved, invalid rejected |
| 05 Mon 12/28 | Runner full implementation: fixed static test loader, child process, eight actions, locator resolver, timeouts, run snapshot/state and rerun | Real manual login and failure assertions, terminal state, repeat run with new ID |
| 06 Tue 12/29 | AI draft generation: server SDK, model Structured Outputs, Zod + semantic checks, refusal/errors, review/edit, optional key | Real configured model produces approved valid draft; no-key manual path works (if key absent mark real AI call unverified) |
| 07 Wed 12/30 | Evidence: screenshot, console, pageerror, network failures + status codes, Trace failure, artifact metadata/storage | Intentional failure yields real evidence, missing artifacts reported |
| 08 Thu 12/31 | Custom reporter NDJSON, SSE events/reconnect, snapshot sync, live progress/dashboard, durable final outcome | Browser execution updates UI; disconnect/reconnect does not stop or corrupt run |
| 09 Fri 01/01 | Rest / buffer; only incomplete P0 or blockers | No scope expansion |
| 10 Sat 01/02 | History/results, safe evidence viewer, HTML/Markdown/JSON report, integrated demo and regression test | PASS and FAIL reproducible; evidence/export/history work; both viable renderers verified |
| 11 Sun 01/03 | Local production builds, README/env instructions, docs/architecture diagram, demo video, release v0.1.0 (publish/tag only on user approval) | Another developer can run from README; verification results, known limitations documented |

## Daily cadence
- Inspect PROGRESS and relevant documents. Plan today only.
- Work on smallest end-to-end flow. Run relevant typecheck/lint/tests; web changes run two-mode builds/smoke while Vapor is viable. After stable VDOM fallback, use supported matrix documented in decisions.
- Update PROGRESS with real commands/status and DECISIONS with changes; user controls commit/push.
- No secret or real third-party production testing. Stop polishing if P0 slips.

## Scope cuts
1. Remove drag-and-drop; replace with up/down buttons (P0 reorder remains).
2. Skip mobile preset and benchmarking (P1).
3. Defer additional UI polish. Keep core assertion, screenshots/logs, SSE, history, rerun and reports.
4. If P0 cannot be completed, report honestly, prioritize manual scenario → runner → evidence before optional AI enhancements. A missing real AI call is an incomplete validation, not PASS.

## Release checklist
- [ ] Project CRUD and target validation
- [ ] Manual scenario editor and AI draft (provider configured and tested or explicitly blocked)
- [ ] Explicitly approved JSON-only execution / eight actions
- [ ] Chromium PASS/FAIL, negative login expected error PASS
- [ ] Screenshot, console/page errors, network failures/status and failure Trace
- [ ] SSE progress, reconnect/snapshot, terminal handling
- [ ] Persisted history and immutable revision snapshot; full rerun
- [ ] JSON/HTML/Markdown exports and safe evidence retrieval
- [ ] Typecheck/lint/unit/E2E/build with real results; recorded renderer gate
- [ ] README and local setup, demo, known limitations and release notes

Future: v0.2 AI failure analysis; v0.3 MCP tools; v1 CI/PR integration. Not commitments for this holiday.
