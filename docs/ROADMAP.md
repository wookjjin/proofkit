# Proofkit roadmap (KST)

## v0.1.0 · 11-day MVP

2026-12-24 through 2027-01-03 inclusive. Day 1 is foundation/gate; Day 2–8 core, Day 9 buffer, Day 10 integration, Day 11 release. Days 1–11 implemented, [v0.1.0](RELEASE.md) published on 2026-12-25 KST. Live OpenAI validation remains blocked by missing configuration. Keep to P0, one vertical slice, timebox UI polish. Earlier draft placed AI before runner; this plan moves a minimal runner spike early and full runner before AI so manual verification does not depend on the model.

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
| 09 Fri 01/01 | P0 recovery and regression review | Verified terminal write retries, unreadable record isolation and reconnect in both renderers |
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
- [x] Project CRUD and target validation
- [x] Manual scenario editor and reviewed AI draft flow with mock provider
- [ ] Live provider validation blocked by missing OPENAI_API_KEY and OPENAI_MODEL
- [x] Explicitly approved JSON-only execution / eight actions
- [x] Chromium PASS/FAIL, negative login expected error PASS
- [x] Screenshot, console/page errors, network failures/status and failure Trace
- [x] SSE progress, reconnect/snapshot, terminal handling
- [x] Persisted history API, immutable revision snapshot and full rerun of unchanged scenario
- [x] Day 10 history UI and detailed evidence viewer
- [x] ID-based evidence retrieval
- [x] Day 10 JSON/HTML/Markdown exports and integrated demo
- [x] Typecheck/lint/unit/E2E/build with real results; recorded renderer gate
- [x] README and local setup, demo, known limitations and release notes

## v0.2.0 · AI 실패 원인 분석

| 일정 | 범위 | 완료 기준 |
| --- | --- | --- |
| Day 12 | 실 OpenAI 연동과 명세 확정 | 명세와 모의 검증 완료. 실호출 및 실제 초안의 두 렌더러 검증은 보류 |
| Day 13 | 분석 계약과 증거 정제 | 완료. 미리보기 GET, 정제·누락·용량 제한, 일회성 승인 검증 함수 및 Chromium 통합 검사 |
| Day 14 | 분석 API와 저장 | 모의 응답으로 계약 검증, 중복 차단, 재분석과 재시작 후 기록 보존 완료. 실제 모델 검증 보류 |
| Day 15 | 실패 결과 UI | 완료. 실제 Chromium에서 모의 응답으로 전송 승인, 근거 이동, 이력·재분석 및 오류 복구를 Vapor·VDOM에서 검증 |
| Day 16 | 보고서와 분석 품질 | 형식 3종, v1 기본값 호환과 v2 선택 포함, 실패 유형별 평가 |
| Day 17 | 릴리스 검증 | 실호출 증거, 전체 회귀, 문서 및 데모, 출시 판정 |

후속 후보는 v0.3 MCP 도구와 v1 CI/PR 연동이다.
