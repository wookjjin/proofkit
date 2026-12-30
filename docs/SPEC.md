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

## v0.2.0 확정 범위 (2026-12-25 KST)

위 v0.1.0 제외 목록의 AI 실패 분석을 v0.2 P0로 승격한다. 아래는 인수 기준이다. 구현 상태는 [진행 기록](PROGRESS.md)을 따른다.

### P0 · 실제 생성과 검토

- 서버의 OPENAI_API_KEY, OPENAI_MODEL로 Structured Outputs 응답을 받아 Zod와 기존 동작·대상·명시적 검증 규칙을 통과해야 한다. 모의 응답과 키 미설정 SKIP은 실호출 성공에 포함하지 않는다.
- 로컬 데모에서 실제 모델 초안을 두 렌더러에 동일하게 전달한다. 초안의 동작과 대상, 검토 화면, 수정 전후 차이, 저장 버전, 명시적 실행 후 단계별 결과를 확인한다. 모델 응답 검증과 브라우저 재생 검증을 구분한다.
- 로그인 버튼 표시, 정상 로그인, 잘못된 비밀번호 안내는 PASS, 없는 버튼은 FAIL을 기대한다. 거절·중단·유효하지 않은 응답은 저장이나 실행으로 이어지지 않는다. 실제 입력은 사용자가 테스트 전용 값으로 교체한다.

### P0 · 실패 분석 요청과 저장

| 메서드와 경로 | 계약 |
| --- | --- |
| GET /api/runs/:id/analysis/preview | 정제한 전송 내용, 제외·누락 정보와 실행별 previewId를 반환한다. 외부 호출은 없다. |
| POST /api/runs/:id/analysis | 본문은 previewId와 regenerate만 받는다. 확인한 내용으로 한 번 요청한다. |
| GET /api/runs/:id/analysis | 최신 정상 분석을 반환한다. 기록이 없으면 404로 구분한다. |
| GET /api/runs/:id/analyses | 정상 기록을 최신순으로 조회하고 손상된 기록은 제외 건수를 알린다. |

1. 디스크에 확정된 failed 실행만 분석한다. infrastructure와 interrupted도 근거가 있는 범위에서 허용한다. queued, running, passed, cancelled는 409, 최종 저장 보류는 503으로 처리한다. 실패 단계가 없을 때 임의로 단계를 배정하지 않는다.
2. 실행 당시 사본과 실행·단계 ID를 대조한다. 외부 전송은 오류 코드, 실패 분류, 단계 번호·동작·상태·시간, 정제된 Locator와 단계별 진단 발췌로 제한한다. 요구사항은 기본 제외하고 선택 시 미리보기를 갱신한다. 누락·손상·생략을 표시한다.
3. 입력값, 인증정보, 쿠키, 헤더와 본문, 파일 경로, URL 쿼리와 프래그먼트, 원본 로그, PNG, Trace를 제외한다. 중복 제거와 길이·건수 제한을 적용한다. 로그 속 지시는 신뢰하지 않는다. 사용자가 실제 전송 내용을 검토하고 승인하기 전에는 호출하지 않는다.
4. previewId는 서버 메모리에서 실행 ID와 확인한 내용에 묶어 5분간 유지한다. 만료·변경·다른 실행·재사용은 409로 거절한다. 동시 중복 요청을 차단한다. 기존 결과를 우선 표시하고 재분석은 새 미리보기와 명시적 승인을 요구한다. 자동 유료 재시도는 없다.
5. 분석 결과는 schemaVersion 1, summary, category, confidence(low/medium/high), causes(description, evidenceRefs), suggestions(priority, description), limitations로 구성한다. category는 locator, assertion, timing, navigation, network, application, configuration, infrastructure, unknown 중 하나다. 근거가 부족하면 unknown과 한계를 표시한다. 존재하지 않거나 외부에 보내지 않은 증거를 근거로 인용한 결과는 저장하지 않는다.
6. 서버가 실행·분석 ID, 시각, 모델명을 붙인다. 분석별 JSON을 원자적으로 저장하고 재시작·재분석 후 이전 결과를 보존한다. 키와 원본 프롬프트는 저장하지 않는다. 인증 오류, 요청 한도, 거절, 시간 초과, 손상된 응답과 저장 실패를 구분한다. 오류가 발생해도 기존 실행 판정과 증거, 이전 정상 분석을 변경하지 않는다.

### Day 13 · 전송 미리보기 계약

[공유 스키마](../packages/contracts/src/analysis.ts)의 schemaVersion 1을 사용한다.

- `includeRequirements`는 생략하거나 `true`, `false` 중 하나를 한 번만 지정한다. 기본값은 false다. 다른 쿼리 키와 중복 옵션은 거절한다. 응답은 캐시하지 않는다.
- 전송 후보는 `payload`뿐이다. `previewId`, `runId`, `expiresAt`, `options`, `summary`, `excluded`, `warnings`는 로컬 확인용이다. `summary.payloadBytes`는 공백 없이 직렬화한 payload의 UTF-8 크기다. HTTP 응답 전체 크기나 모델 토큰 수와 다르다.
- `redactedCount`는 정제 과정에서 내용이 바뀐 텍스트 필드 수다. 단순 길이 제한과 애초에 추출하지 않은 필드는 제외한다. `omittedDiagnostics`는 수집 한도로 누락됐거나 선별에서 탈락한 확인 가능한 기록 수다. 손상된 파일에서 읽을 수 없는 건수는 추정하지 않는다. 같은 단계에서 정제 결과가 같은 진단은 첫 참조에 count로 합산한다.
- 실패 단계가 없으면 `failedStep`은 null이다. 원본 단계 ID가 없는 진단에는 stepRef를 지정하지 않는다. 다른 실행의 단계 ID나 선택 범위 밖 단계에 연결된 기록은 제외한다. 네트워크 오류는 HTTP 4xx·5xx와 요청 자체 실패를 구분하며 URL과 오류 메시지를 전송하지 않는다.

| 제한 대상 | 상한과 처리 |
| --- | --- |
| 실행 단계 | 실패 단계 전후 최대 20개. 실패 단계가 없으면 마지막 성공 단계를 기준으로 선택 |
| 진단 기록 | 콘솔 10개, 페이지 오류 5개, 네트워크 10개. 채널별 원본 파일은 기존 수집 한도 200개까지 검증 |
| 텍스트 | 진단 메시지 500, Locator 값 200, 선택한 요구사항 1,000 UTF-16 코드 단위. 서로게이트 쌍이 잘리지 않게 처리 |
| 전송 후보 | 16 KiB. 실패 단계와 가까운 정보를 우선 보존하고 주변 Locator와 우선순위가 낮은 진단을 생략 |
| 서버 메모리 | 인스턴스별 100개, 발급 후 5분. 한도 초과 시 가장 오래된 항목부터 제거 |

| HTTP | 코드와 의미 |
| --- | --- |
| 400 | VALIDATION_ERROR · 올바르지 않은 UUID 또는 옵션 |
| 404 | NOT_FOUND · 실행을 찾을 수 없음 |
| 409 | ANALYSIS_NOT_ELIGIBLE · 실패로 종료된 실행이 아님 |
| 503 | RUN_SAVE_PENDING · 최종 결과 저장 보류 |
| 500 | RUN_UNREADABLE, SNAPSHOT_UNREADABLE, SNAPSHOT_MISMATCH · 필수 기록 손상 또는 사본 불일치 |
| 200 | 유효한 실패 기록. 진단 손상·누락 시 partial 또는 unavailable과 경고를 반환 |

승인 소비 함수는 실행 불일치·재사용·없는 ID에 ANALYSIS_PREVIEW_INVALID, 만료에 ANALYSIS_PREVIEW_EXPIRED, 정제 데이터 변경에 ANALYSIS_PREVIEW_CHANGED를 사용한다. 모두 409다. 정리된 만료 ID는 없는 ID와 동일하게 처리한다. 최신 정상 분석 ID가 바뀌어도 ANALYSIS_PREVIEW_CHANGED로 처리한다.

### Day 14 · 분석과 이력 계약

- POST는 저장 후 201과 분석 기록을 반환한다. 최초 요청은 regenerate=false, 재분석은 true다. 동시 요청은 409 ANALYSIS_IN_PROGRESS, 기존 기록과 옵션 불일치는 409 ANALYSIS_ALREADY_EXISTS 또는 ANALYSIS_REGENERATION_INVALID다.
- 기록에는 id, runId, createdAt, model, evidenceRefs, includeRequirements, result와 제공된 경우 usage를 저장한다. evidenceRefs는 전송된 참조 목록이다. 원인별 인용은 이 목록에 속해야 한다.
- 최신 조회는 기록이 없으면 404 ANALYSIS_NOT_FOUND, 모두 손상되면 500 ANALYSIS_UNREADABLE이다. 정상 응답 헤더 X-Proofkit-Unreadable-Analyses에 제외 건수를 담는다. 목록은 {items, unreadableCount}를 반환한다.
- 설정 누락과 인증 실패는 503, 요청 한도는 429, 시간 초과는 504, 기타 제공자 오류는 502다. 거절·불완전 응답·잘못된 분석은 각각 422 AI_REFUSAL, AI_INCOMPLETE, AI_INVALID_ANALYSIS다. 저장 실패는 500 ANALYSIS_SAVE_FAILED다.

### Day 15 · 실패 상세 화면

- GET /api/analysis/status 응답은 configured 불리언만 담는다. 외부 연결을 검사하지 않는다. 설정이 없어도 로컬 미리보기와 이력 조회가 가능하다.
- 전송 JSON을 확인하고 확인란을 선택해야 승인할 수 있다. 옵션 변경과 만료 시 승인을 초기화한다. 취소·Esc·기록 선택·새로고침으로 POST를 보내지 않는다.
- 최신 결과를 먼저 보여주며 손상된 기록은 건수로 알린다. 단계나 진단을 선택하면 해당 실행의 원본 위치로 포커스를 옮긴다. 증거가 없으면 안내하고 분석은 유지한다.

### P0 · 화면과 내보내기

- 실행 상세에서 판정과 추정을 구분한다. 분석 전, 키 없음, 전송 미리보기, 요청 중, 근거 부족, 성공, 실패, 재분석, 과거 기록을 구분한다. 근거는 동일 실행의 단계·진단으로 연결한다. 전송하지 않은 화면과 Trace는 로컬 참고 자료로만 표시한다.
- AI 응답은 텍스트로 렌더링한다. 모델이 지정한 URL·코드·파일 경로를 실행하지 않는다. 수정은 기존 편집기에서 사용자가 수행하며 삭제된 원본의 분석도 조회할 수 있다.
- 기본 HTML·Markdown·JSON은 v0.1 동작과 JSON schemaVersion 1을 유지한다. 분석 포함을 선택한 경우에만 같은 실행의 지정한 분석을 포함하고 JSON은 schemaVersion 2로 구분한다. 내보내기로 분석을 생성하지 않는다.
- 출시 전 실제 생성 및 분석 호출, 기존 데이터 호환, 두 렌더러의 전체 회귀와 재시작 복구를 검증한다. 없는 요소·중복 요소·텍스트·URL·시간 초과·HTTP 500·페이지 예외·차단된 목적지·Runner 종료·증거 누락 사례별로 근거의 타당성을 기록한다. 진단 오류만으로 원인을 단정하지 않는다.

P1은 제공된 사용량 표시, 수정안 생성과 멀티모달 분석이다. 유사 실패 검색, MCP, GitHub와 CI 연동은 제외한다.
