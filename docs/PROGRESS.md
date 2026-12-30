# Development progress

Last updated 2026-12-30 KST. v0.1.0 published. Day 15 failure analysis UI verified in Chromium. Live OpenAI validation deferred.
Pure Vapor trial adopted. VDOM on the same RC verified.

## Completed (planning only)
- [x] Proofkit idea and product goals
- [x] MVP scope and initial stack
- [x] Shallow Screaming Architecture
- [x] Vapor/VDOM build switch and two-level fallback design
- [x] 11-day plan, Day 1 prompt, acceptance definitions

## Day 1
- [x] Inspect repository/runtime/package metadata
- [x] Create pnpm workspace/web/server/contracts skeleton
- [x] Verify exact compatible Vue RC/plugin/router versions and pin lockfile
- [x] Implement one source/two renderer build and startup
- [x] Implement Playground + routing, form, slots/events, mock event list
- [x] Set up Playwright Chromium, verify real mode-specific smoke tests
- [x] Verify TypeScript/lint and separate production builds
- [x] Verify actual fallback and document adoption decision
- [x] Confirm Fastify health and record next actions

## Day 1 검증 기록 (2026-12-21 KST)

루트 workspace, lockfile, TS/ESLint, .gitignore, .env.example과 apps/web의 Vite 설정,
src/app, shared/styles.css, Playwright 설정 및 tests를 추가했다.
apps/server/src의 Fastify 앱과 테스트는 packages/contracts/src/index.ts의 health 계약을 사용한다.

| 실행 명령 | 최종 종료 코드 | 관찰 결과 |
|---|---|---|
| `pnpm install`, `pnpm install --frozen-lockfile` | 0 | 273개 패키지, 고정 설치 시 모두 재사용. peer/engine 경고 없음 |
| `pnpm --filter @proofkit/web exec playwright install chromium` | 0 | mac-arm64 Chromium 161.0.8219.4, revision 1260 |
| `pnpm typecheck`, `pnpm lint` | 0 | 세 패키지 타입 검사 및 ESLint 통과 |
| `pnpm test` | 0 | Fastify inject + Zod 계약 1/1 |
| apps/server에서 `node --input-type=module`로 createServer().listen 후 fetch | 0 | GET http://127.0.0.1:3100/health → 200 {"status":"ok"}, 서버 종료 |
| `pnpm verify:renderers` | 0 | Vite 변환 후 각 모드에서 SFC 4개 확인. D016 참조 |
| `pnpm build:vapor`, `pnpm build`, `pnpm build:vdom` | 0 | apps/web/dist/vapor 및 dist/vdom |
| `pnpm test:smoke` | 0 | 5173 Vapor, 5174 VDOM, 2/2 통과 |
| `pnpm test:smoke:build` | 0 | 빌드 후 4173 Vapor, 4174 VDOM, 2/2 통과 |

동일한 Chromium 테스트로 모드, 반응성, 조건부 표시, props/emit/slot, 폼, DOM ref,
이벤트 전파, 1,000행 수정·추가·역순 및 키 유지, 링크·코드 이동, 파라미터, 뒤로 가기,
새로고침, 리스너 해제를 검증했다. pageerror, console error, Vue 경고 없음.

### 해결한 문제와 남은 사항

- 첫 typecheck 실패(루트 1)는 D016의 런타임 검사로 해결했다. Preview 첫 실행(1)은
  argv에 따라 워커의 프로젝트명이 달라져 실패했다. playwright.preview.ts로 분리 후 재검증했다.
- `pnpm install --frozen-lockfile --offline`은 샌드박스의 별도 저장소에서 tarball 부재로 실패(1).
  기존 저장소로 고정 설치부터 전체 검증까지 재실행해 통과했다.
- pnpm이 vue-tsc/Volar 관련 정확한 버전 6개를 minimumReleaseAgeExclude에 자동 추가했다.
  vue-router의 선택적 skills 승인은 보류했다. Playwright 실행 시 NO_COLOR와 FORCE_COLOR 충돌 경고가 있었다.
- Stable VDOM은 RC 양쪽이 통과해 미실행. 제품 E2E, AI 호출, 성능 비교는 범위 밖이다.
- Day 1 종료 시 계획으로 Day 2에는 JSON 저장소, 프로젝트·시나리오 계약/CRUD 및 오류 처리, 데모 데이터,
  고정 Playwright 시나리오로 수동 assertion 한 건을 검증한다. 현재 차단 사항 없음.

## Day 2 완료 (2026-12-21 KST, 예정일 12월 25일)

- [x] packages/contracts/src의 project.ts, scenario.ts, error.ts, index.ts에 Zod 계약과 타입을 정의했다. contracts.test.ts에서 Action 8종과 Locator 6종 및 초안과 실행 조건을 확인했다.
- [x] apps/server/src의 app.ts, projects/, scenarios/, shared/에 CRUD 10개 경로, 로컬 Host/Origin 검사, 오류 응답, JSON 읽기·쓰기 및 삭제 보호를 구현했다. api.test.ts는 임시 저장소를 사용한다.
- [x] examples/demo-app의 index.html과 scenario.json, apps/server의 playwright.config.ts 및 src/runs/manual.spike.spec.ts를 추가했다. 서버에 Playwright Test 1.66.1을 개발 의존성으로 연결했다. 루트와 서버의 package.json, pnpm-lock.yaml, vitest.config.ts를 갱신했다.
- [x] Day 1 웹 소스는 그대로 유지하고 두 렌더러를 재검증했다.

### 실행 결과

| 명령 | 종료 코드 | 확인 내용 |
|---|---|---|
| `pnpm install --offline`, `pnpm install --frozen-lockfile --offline` | 0 | 기존 캐시 사용, 고정 설치 통과 |
| `pnpm typecheck`, `pnpm lint` | 0 | 세 패키지 타입 검사, ESLint |
| `pnpm test` | 0 | Vitest 3개 파일 10/10. CRUD, 격리, 재시작, 동시 PATCH, 손상 파일, 링크, 요청 크기 및 오류 계약 포함 |
| apps/server에서 `node --input-type=module`로 일회성 HTTP 검사 | 0 | PID 73423에서 프로젝트·시나리오 POST 201 및 PATCH 200 후 종료. PID 73424에서 같은 임시 디렉터리로 두 목록과 상세 GET 200, 수정 결과 전체 일치. 프로젝트 DELETE 409, 시나리오와 프로젝트 순서로 DELETE 204, 최종 빈 목록 확인 |
| `pnpm test:spike` | 0 | Chromium 1/1. 실제 HTTP 저장, Fastify 재시작, 재조회 후 데모 제목 표시 확인. 없는 제목은 요소 부재로 실패하는지도 검사 |
| `pnpm verify:renderers` | 0 | 네 SFC 모두 모드별 컴파일 helper 일치 |
| `pnpm build:vapor`, `pnpm build:vdom` | 0 | apps/web/dist/vapor 및 dist/vdom 생성 |
| `pnpm test:smoke`, `pnpm test:smoke:build` | 0 | 개발 2/2, Preview 2/2 통과 |

### Day 2 종료 시 다음 작업

차단 사항 없음. 선택적 vue-router skills 승인 보류와 터미널 색상 경고는 Day 1과 같다.
검증 데이터는 임시 저장소에서 정리했다. 기본 .proofkit에 데모 데이터를 자동 삽입하지 않는다.
Day 3에는 ofetch, 로컬 API 연동 및 Origin 정책, 프로젝트 관리 화면, 시나리오 목록,
승인된 대상의 도달 가능성 검사를 진행한다. 전체 Runner, AI, SSE, 증거 수집과 제품 E2E는 이번 검증에서 제외했다.

## Day 3 완료 (2026-12-21 KST, 예정일 12월 26일)

- [x] apps/web/src/app, projects, scenarios, shared에 프로젝트 목록·검색·생성·상세·수정·삭제, 읽기 전용 시나리오 목록, 로딩·오류·삭제 확인 UI 구현.
- [x] apps/web의 index.html, package.json, vite.config.ts, 루트 package.json과 pnpm-lock.yaml 갱신. ofetch 1.5.1과 로컬 API 프록시 연결.
- [x] packages/contracts/src/project.ts, apps/server/src/app.ts와 projects 디렉터리, .env.example에 연결 확인 계약과 설정 추가. 설정 방법은 DECISIONS.md D022 참고.
- [x] apps/web/playwright.config.ts와 tests, 서버의 projects/test-server.ts 및 project.check.test.ts에서 임시 저장소와 실제 Fastify를 사용해 검증.
- [x] 사용자 Codex 스킬 디렉터리에 hallmark, ui-ux-pro-max, impeccable 설치. 앱 디자인 기준은 D021 참고.

| 명령 | 종료 코드 | 확인 결과 |
|---|---|---|
| `pnpm --dir apps/web add --save-exact ofetch@1.5.1`, `pnpm install --frozen-lockfile --offline` | 0 | 고정 설치 성공 |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | 0 | Vitest 11/11. 승인 제한, 리다이렉트 미추적, 404, 시간 초과, 연결 실패 포함 |
| `pnpm test:spike` | 0 | 기존 수동 시나리오 1/1 |
| `pnpm verify:renderers`, `pnpm build:vapor`, `pnpm build:vdom` | 0 | 11개 SFC 전체의 컴파일 방식과 양쪽 빌드 확인 |
| `pnpm test:smoke`, `pnpm test:smoke:build` | 0 | Playground 개발 2/2, Preview 2/2 |
| `pnpm test:e2e`, `pnpm test:e2e:build` | 0 | 프로젝트 개발 2/2, Preview 2/2. 생성·수정 후 새로고침, 시나리오, 검색, 연결 확인 성공과 승인 거부, 삭제 취소·충돌·성공, 잘못된 주소 확인 |
| `sloplint.mjs src/shared/styles.css --scope app --render` (임시 Preview /projects 및 /projects/new URL 지정), `impeccable detect --json` | 0 | Hallmark 10개 캡처, FAIL/REFLEX/WARN 각 0. Impeccable 지적 없음 |

첫 E2E는 기존 5173 서버와 Vite 캐시 잠금으로 두 차례 실패했다. 기존 서버를 유지하고 개발 15173/15174,
Preview 14173/14174 및 모드별 API 포트와 캐시를 분리해 해결했다. 실제 .proofkit 데이터는 검증에 사용하지 않았다.
입력 수정 후 남던 오류, 비활성 버튼 스타일, 입력란 테두리 대비(초기 2.05:1)를 수정했다.
Hallmark 렌더링용 puppeteer-core는 임시 경로에만 설치했다. 외부 개발·스테이징 앱은 검사하지 않았다.

Day 3 종료 당시 계획에 따라 Day 4에는 시나리오 편집, 단계 추가·삭제·순서 변경, Locator와 값 입력, 검토 및 저장을 구현한다.
현재 차단 사항 없음.

## Day 4 완료 (2026-12-21 KST, 예정일 12월 27일)

- [x] apps/web/src/app/router.ts, projects/ProjectDetailPage.vue, scenarios/ScenarioList.vue와 ScenarioPage.vue에서 생성·상세·수정·삭제를 연결했다. 프로젝트 소속이 다르면 편집기를 열지 않는다.
- [x] scenarios/ScenarioEditor.vue, StepEditor.vue, ScenarioReview.vue, scenario.editor.ts 및 shared/styles.css에 8개 동작과 6개 Locator 편집, 단계 이동·삭제, 오류 위치 이동, 검토와 초안 저장, 미저장 변경 이탈 확인을 구현했다.
- [x] packages/contracts/src/scenario.ts의 허용 주소 검사와 단계 제한을 공유한다. scenario.api.ts와 apps/server/src/scenarios/scenario.routes.ts에 조건부 수정·삭제를 연결했다.
- [x] vitest.config.ts, apps/web/package.json, scenarios/scenario.editor.test.ts, apps/server/src/api.test.ts, apps/web/tests/scenarios.spec.ts로 단위 및 실제 HTTP 기반 브라우저 검사를 확장했다.

| 명령 | 종료 코드 | 관찰 결과 |
|---|---|---|
| `pnpm typecheck`, `pnpm lint` | 0 | 세 패키지 타입 검사와 ESLint 통과 |
| `pnpm test` | 0 | 15/15. 동작 변경, 단계 키, 미리보기 마스킹, 오래된 수정·삭제 요청 거부 포함 |
| `pnpm test:spike` | 0 | 기존 로컬 데모 Chromium 검사 1/1 |
| `pnpm verify:renderers` | 0 | 전체 SFC 15개에서 각 모드의 컴파일 helper 확인 |
| `pnpm build:vapor`, `pnpm build:vdom` | 0 | apps/web/dist/vapor 및 dist/vdom |
| `pnpm test:smoke`, `pnpm test:smoke:build` | 0 | Playground 개발 2/2, Preview 2/2 |
| `pnpm test:e2e`, `pnpm test:e2e:build` | 0 | 개발 8/8, Preview 8/8. 각 모드별 프로젝트 1건과 시나리오 3건. 수정 후 ID와 버전, 새로고침, 충돌, 삭제, 초안, 모바일 키보드, 200단계 포함 |
| `sloplint.mjs src/shared/styles.css --scope app --render` (임시 Vapor Preview에서 생성·수정·상세 URL 지정), `impeccable detect --json` | 0 | 15장 캡처. 최종 FAIL/REFLEX/WARN 각 0, Impeccable 지적 없음 |

첫 `pnpm --dir apps/web exec playwright test scenarios.spec.ts`에서 양쪽 모두 오류 요약 순서가 단계 순서와 달라 실패했다.
스키마와 Origin 오류를 단계순으로 합쳐 재검증했다. Hallmark의 첫 렌더링 검사에서 단계 행이 80px로 지적되어
두 줄을 유지하며 52px로 줄였다. Chromium에서 375·768·1280·1440·1920px 편집 화면을 확인했다.
기존 프로젝트 테스트와 시나리오 테스트가 서로 빈 목록 상태에 영향을 주지 않도록 제품 E2E는 한 워커로 순차 실행한다.

### 다음 작업

현재 차단 사항 없음. 실제 8개 동작 실행과 로그인 성공·실패 판정은 Day 5의 고정 Playwright Runner에서 검증한다.
편집기의 JSON 미리보기는 일부 값만 가린다. 저장 파일은 평문이므로 테스트 전용 데이터를 사용한다.

## Day 5 완료 (2026-12-21 KST, 예정일 12월 28일)

- [x] packages/contracts/src/run.ts 및 index.ts에 Run, Snapshot, 단계 결과와 오류 코드 계약을 추가했다.
- [x] apps/server/src/runs의 run.routes.ts, run.storage.ts, run.coordinator.ts, run.runner.ts, run.spec.ts,
  run.actions.ts, run.locator.ts와 playwright.runner.config.ts로 실행 접수, 고정 테스트, 단일 실행,
  영속화와 재시작 복구를 구현했다. app.ts, main.ts와 scenario.routes.ts에 종료 및 삭제 보호를 연결했다.
- [x] examples/demo-app의 로컬 데모, 로그인 성공·잘못된 비밀번호·없는 버튼 예시, 루트 package.json과 .env.example을 갱신했다.
- [x] apps/web/src의 scenarios/ScenarioPage.vue, app/router.ts, runs/, shared/styles.css에 명시적 실행,
  결과 조회와 재실행을 추가했다. apps/web/package.json, tests/runs.spec.ts, 서버 projects/test-server.ts로 격리된 E2E를 구성했다.
- [x] 서버 run.test.ts 및 run.integration.ts에서 실패 원인, 이전 결과 유지, 실행 제한 및 정리를 확인했다.

### 검증 결과

| 명령 | 종료 코드 | 실제 결과 |
|---|---|---|
| `pnpm typecheck`, `pnpm lint` | 0 | 세 패키지 타입 검사, ESLint 통과 |
| `pnpm test` | 0 | Vitest 6개 파일 18/18. 초안·잘못된 Locator 거부, 중단 복구, 실행 잠금 해제 포함 |
| `pnpm test:runner` | 0 | Node 통합 테스트 2/2. 실제 Chromium API 실행 8건과 자식 프로세스 예외 처리 3건 |
| `pnpm test:spike` | 0 | Day 2 데모 제목 및 예상 실패 검증 유지 |
| `pnpm verify:renderers` | 0 | 전체 SFC 17개 양쪽 변환 확인 |
| `pnpm build:vapor`, `pnpm build:vdom` | 0 | 두 프로덕션 빌드 생성 |
| `pnpm test:smoke`, `pnpm test:smoke:build` | 0 | 개발 2/2, Preview 2/2 |
| `pnpm test:e2e`, `pnpm test:e2e:build` | 0 | 개발 10/10, Preview 10/10. 각 렌더러에서 초안 비활성, 실행 중 새로고침, 성공, 새 ID 재실행, 실패 및 건너뜀 표시 확인 |
| `sloplint.mjs src/shared/styles.css --scope app --render` (임시 Vapor Preview의 성공·실패 URL), `impeccable detect --json` | 0 | 10개 캡처, FAIL/REFLEX/WARN 각 0. Impeccable 지적 없음 |
| `git diff --check` | 0 | 추적 파일 공백 검사 통과 |

정상 로그인 9단계와 재실행, 잘못된 비밀번호의 오류 문구 검증은 passed였다. 없는 버튼은 STEP_TIMEOUT 이후 skipped,
중복 요소는 AMBIGUOUS, 다른 텍스트와 URL은 각각 TEXT_MISMATCH와 URL_MISMATCH로 실패했다.
초기 리다이렉트 검사는 허용하지 않은 주소 차단을 NAVIGATION_FAILED로 분류해 실패했다. 이동 전 about:blank와
실제 정책 차단을 분리하고 재실행해 BLOCKED 및 목적지 요청 0건을 확인했다. UI import 오타로 실패한 타입 검사와 린트도 수정 후 통과했다.

전체 제한 검사는 테스트 전용 2.5초로 단축했고 RUN_TIMEOUT(2511ms)을 확인했다. 잘못된 Snapshot은 RUNNER_ERROR,
실행 중 종료는 INTERRUPTED로 기록됐다. 각 테스트의 임시 결과와 Playwright 출력이 정리되고 run.json과 Snapshot만 남았다.
실행 중 동시 요청·삭제는 409, 다른 버전은 412, 서버 승인 없는 대상은 403이었다. API 재시작 후 과거 결과가 유지됐다.

### 남은 범위와 다음 작업

로컬 macOS 및 Chromium에서 검증했다. 실제 5분 대기, Windows 프로세스 종료 방식, 외부 스테이징은 미검증이다.
실행 시간과 전체 결과는 REST에서 제공한다. 스크린샷·Trace 수집은 Day 7, 실시간 Reporter·SSE는 Day 8에 진행한다.
Day 6에는 선택적 서버 키로 AI 초안을 생성하고 검토 후 명시적으로 저장하는 흐름을 구현한다. 현재 차단 사항 없음.

## Day 6 — AI 시나리오 초안 (2026-12-22 KST)

요구사항과 선택적 요소 힌트로 초안을 생성하고 기존 편집기에서 검토, 수정, 저장한 뒤 명시적으로 실행하는 흐름을 구현했다.
키나 모델이 없으면 직접 작성으로 이동한다. 설정 확인은 외부 요청을 만들지 않는다. 모델 거절, 시간 초과, 인증 오류,
요청 제한, 불완전한 응답과 잘못된 단계는 원문을 숨기고 처리한다. 미교체 임시 입력값은 UI와 API에서 실행을 차단한다.

### 검증 기록

- `pnpm install --frozen-lockfile --offline`, `pnpm typecheck`, `pnpm lint` 통과. 초기 타입 검사에서 Zod 유니온의 omit 호출과 테스트의 Promise.withResolvers 호환 문제를 수정했다.
- `pnpm test` 7개 파일 25개 통과. 생성 관련 7개 테스트가 SDK 요청 구조, 데이터 최소화, 미설정, 동시 요청, 오류 처리, 검증과 실행 차단을 확인했다.
- `pnpm test:spike` 1개, `pnpm test:runner` 2개 통과. 실제 Chromium 성공·실패 판정과 재실행, 종료 처리 확인.
- `pnpm verify:renderers`, `pnpm build:vapor`, `pnpm build:vdom` 통과. `pnpm test:smoke`와 `pnpm test:smoke:build` 각각 2개 통과.
- `pnpm test:e2e` 개발 서버 12개 통과. SDK의 HTTP 응답을 모의 처리하고 실제 API와 임시 파일 저장소, 실제 Chromium을 사용했다.
  Vapor와 VDOM에서 거절 후 입력 유지, 자동 저장·실행 방지, 임시 값 교체, 검토와 저장, 새로고침 후 로그인 9단계 성공 및 키 미설정 안내를 확인했다.
- 375px 화면의 글자 수 표시를 오류색에서 안내색으로 수정했다. hallmark sloplint가 Vapor 생성 화면을 5가지 크기와 범위로 점검해 FAIL, REFLEX, WARN 모두 0건이었다. impeccable detect 결과도 0건이었다.
- `pnpm test:e2e:build` 빌드 미리보기 12개 통과. 두 렌더러에서 동일한 생성·검토·수정·저장·실행 흐름을 재확인했다.

### 미검증 사항과 다음 작업

`pnpm test:ai:live`는 OPENAI_API_KEY와 OPENAI_MODEL이 없어 SKIP(종료 코드 2)으로 끝났다. 실제 모델의 스키마 수용과
생성 품질은 미검증이다. 설정 후 위 명령으로 구조를 확인하고 실제 생성 초안의 요소와 검증을 검토한 뒤 데모에서 직접 실행한다.
Day 7 범위는 실행 증거 수집과 저장이다.

## Day 7 — 실행 증거 (2026-12-22 KST)

실행 종료 시 성공 또는 실패 화면을 캡처하고 실패 시에만 Playwright Trace를 보존한다. 실행별 진단 파일과
evidence.json을 저장한다. 결과 화면에서 진단 요약과 수집 오류를 확인하고 ID 기반 API로 PNG, JSON과 ZIP을 열 수 있다.
기존 실행, 일부 파일 누락, 저장 실패, 실행 중단과 재실행을 구분해 처리한다. 상세 뷰어와 보고서는 범위에서 제외했다.

### 실제 Chromium 확인

- 로그인 성공과 재실행에서 서로 다른 실행 ID를 확인했다. 서버를 다시 시작한 뒤 최초 실행의 메타데이터와 PNG가 동일했고 실패 실행의 목록도 유지됐다.
- 없는 버튼 클릭이 2단계에서 STEP_TIMEOUT으로 실패했다. 실패 단계 ID가 연결된 PNG와 Trace ZIP을 확인했다. 성공 실행에는 Trace가 없었다.
- /diagnostics에서 콘솔 경고 1건, 콘솔 오류 4건, 페이지 예외 1건, 요청 실패 1건, HTTP 오류 2건(404, 500)을 기록했다. 기대 문구가 보인 실행은 PASS였다.
- 화면 저장 경로를 사용할 수 없게 만든 실행은 PASS와 partial을 함께 반환했다. 실패 실행에서 Trace 파일을 제거하자 partial로 바뀌고 기존 다운로드 요청은 404가 됐다.
- 다른 실행의 증거 ID는 404, 파일명을 직접 전달한 요청은 400이었다. 기존 실행과 링크 거부, 입력값 정제, 205개 중 5개 초과 기록 처리도 별도로 검사했다.
- 브라우저에서 다운로드한 ZIP에 대해 `unzip -t`로 trace.trace, trace.network, trace.stacks를 검사했다. 설치된 Playwright 1.66.1의 Trace Viewer를 로컬에서 Chromium으로 열어 /diagnostics 이동, ‘없는 결과’ 요소의 toBeVisible 검증과 1.2초 제한, 오류 1건을 확인했다.

### 회귀 검증

- `pnpm typecheck`, `pnpm lint`, `pnpm test` 8개 파일 27개, `pnpm test:spike` 1개, `pnpm test:runner` 2개 통과.
- 초기에 테스트 대역에 context가 없었고 저장 실패 테스트가 수정 전 시나리오 버전을 요청해 412를 받았다. 대역과 최신 버전 조회, 수정 과정의 줄바꿈 오류를 고쳐 재검증했다.
- `pnpm verify:renderers`, `pnpm build:vapor`, `pnpm build:vdom` 통과. `pnpm test:smoke`와 `pnpm test:smoke:build` 각각 2개 통과.
- `pnpm test:e2e` 14개, `pnpm test:e2e:build` 14개 통과. Vapor와 VDOM에서 성공·실패 PNG 열기, 진단 집계, 새로고침, Trace 다운로드, 누락 응답 표시와 375px 폭을 검증했다.
- 375px 화면을 직접 확인했다. hallmark sloplint가 지적한 행 간격을 6px에서 8px로 조정했다. Vapor 결과 화면 재검사에서 FAIL, REFLEX, WARN 모두 0건이었다. impeccable detect도 0건이었다.

### 한계와 다음 작업

강제 종료나 브라우저 연결 단절 시 마지막 화면과 Trace는 누락될 수 있다. 단계별로 저장된 기록은 유지한다.
이미지와 Trace는 완전한 비식별화를 보장하지 않는다. 검증은 로컬 macOS Chromium에서 수행했다.
Day 6 실제 모델 호출은 설정이 없어 미검증 상태로 남아 있다. 다음 작업은 Day 8 Reporter와 SSE 기반 실행 진행 상황과 재연결 처리다.

## Day 8 — 실시간 실행과 상태 복구 (2026-12-22 KST)

- [x] Playwright Reporter, NDJSON 줄 조립과 공유 이벤트 계약을 연결했다. 단계별 상태와 seq를 저장한 뒤 SSE로 전달한다.
- [x] 최근 256개 이벤트 재전송, REST 동기화와 종료 처리를 구현했다. 연결 종료와 Runner 수명은 독립적이다.
- [x] 실행 화면에 현재 단계, 완료 수, 경과 시간, 증거·진단 집계와 연결 상태를 추가했다. 기존 결과 목록과 재실행을 유지했다.

### 검증 기록

- pnpm typecheck, pnpm lint, pnpm test(9개 파일 30개), pnpm test:spike(1개), pnpm test:runner(2개) 통과.
- 실제 Chromium 로그인 실행의 단계 성공 수, 연속 seq, 스크린샷 저장 이벤트와 마지막 이벤트만 재전송하는 응답을 확인했다.
  API 재시작 후 같은 실행 결과와 증거를 읽고 버퍼가 비었을 때 sync 응답을 확인했다. 시간 초과, 잘못된 실행 사본과 중단도 검사했다.
- Chromium 오프라인 전환으로는 기존 연결이 유지됐다. 테스트 서버에서 실제 SSE 소켓을 끊자 Vite가 종료를 전달하지 않아 프록시를 수정했다.
  재연결 요청의 전체 헤더에서 Last-Event-ID를 확인했다. 실행 중 새로고침을 거쳐 실패·건너뜀, Trace 저장과 종료 순번을 검증했다.
- pnpm verify:renderers, pnpm build:vapor, pnpm build:vdom 통과. pnpm test:smoke와 pnpm test:smoke:build 각각 2개,
  pnpm test:e2e와 pnpm test:e2e:build 각각 16개 통과. 마지막 진단 간격과 재조회 버튼 조정 후 타입·린트·두 빌드와
  run-events.spec.ts 개발·미리보기 × Vapor·VDOM 4개를 다시 통과했다.
- ui-ux-pro-max의 단계 표시 지침을 적용했다. 375px에서 진단 항목을 단위별로 줄바꿈했다. hallmark가 분리된 전역 스타일을 읽지 못해
  RunPage와 공용 CSS를 함께 검사했다. 최종 sloplint --render 5개 화면에서 FAIL·REFLEX·WARN 0건, impeccable detect 0건이었다.

### 한계와 다음 작업

실행 전체 이벤트 이력은 보관하지 않는다. 버퍼 유실 시 저장된 최신 상태로 복구하며 서버 중단 시 브라우저 실행을 이어서 재개하지 않는다.
검증 환경은 로컬 macOS Chromium이다. Day 6 실제 OpenAI 호출은 설정이 없어 미검증 상태다.
Day 9는 휴식 및 미완료 P0 점검 일정이다. 실행 이력과 상세 증거 뷰어, 보고서는 Day 10 범위로 유지한다.

## Day 9 — P0 장애 복구 및 회귀 점검 (2026-12-24 KST)

- [x] 수정 전 run.test.ts에서 손상 기록과 최종 쓰기 실패 테스트 3건이 실패했다. 수정 후 7건 모두 통과했다.
  일시적 오류는 같은 순번으로 재시도하고 지속적 오류는 503으로 알린다. 저장소 복구 후 기존 판정을 저장한다.
- [x] 실행 기록별 읽기 오류를 격리했다. 임시 저장소의 잘린 JSON을 보존한 채 서버를 재시작했다.
  실제 Chromium에서 Vapor·VDOM 빌드 모두 손상 기록 오류와 다른 실행의 중단 상태를 확인했다.
- [x] 재연결 중 REST 오류 안내가 덮어써지던 문제를 수정했다. 256개 버퍼 초과와 구독 해제도 검사했다.
- [x] 원본 수정·삭제 후 재실행 동선을 분리했다. 역할과 CSS 제한을 공유하고 200·201단계 경계, 중복 ID와 수정 충돌을 점검했다.
- [x] 증거 목록 누락·손상, 여러 줄 인증 정보, URL 경로 인코딩, 겹치는 입력 및 긴 입력의 정제를 검사했다.

### 실제 검증

- 로컬 macOS에서 누락된 Chromium 실행 파일을 pnpm --dir apps/web exec playwright install chromium --only-shell로 설치했다.
- pnpm typecheck, pnpm lint, pnpm test(9개 파일 37개), pnpm test:spike(1개), pnpm test:runner(2개) 통과.
- pnpm verify:renderers, pnpm build:vapor, pnpm build:vdom 통과. pnpm test:smoke 및 pnpm test:smoke:build 각각 2개 통과.
- pnpm test:e2e와 pnpm test:e2e:build 각각 22개 통과. 실제 Chromium과 테스트용 저장 실패 주입을 사용했다.
  저장 보류 중 새 실행 거부, 같은 결과 복구, 수정·삭제 후 증거 보존, SSE·REST 동시 단절 중 종료 후 복구,
  자동 재연결 중 수동 재조회 시 구독 1개를 확인했다.
- ui-ux-pro-max의 오류 복구 지침을 적용하고 375px 화면을 확인했다. hallmark sloplint --render는 공용 CSS를 포함한
  실행 화면 5개 캡처에서 FAIL·REFLEX·WARN 0건, impeccable detect --json --changed는 0건이었다.
- pnpm test:ai:live는 OPENAI_API_KEY와 OPENAI_MODEL 미설정으로 SKIP(종료 코드 2). 실제 모델 요청은 수행하지 않았다.

### 한계와 다음 작업

지속적인 쓰기 장애 중 서버까지 종료되면 메모리에 보류한 최종 판정은 유실될 수 있다. 손상 기록은 자동 복구하거나 삭제하지 않는다.
이미지와 Trace는 여전히 공유 전 검토가 필요하다. Day 10은 실행 이력 화면, 상세 증거 뷰어, HTML·Markdown·JSON 보고서와 통합 데모다.

## Day 10 — 실행 이력, 증거 상세와 보고서 (2026-12-24 KST)

- 프로젝트 최근 실행 3건, 전체 이력과 상태·시나리오 필터, 손상 기록 제외 안내를 추가했다.
- PNG 확대·저장, 콘솔과 네트워크 필터, 페이지 예외, 재시도와 Trace 열람 안내를 제공한다.
- 실행 당시 사본에서 HTML·Markdown·JSON 보고서를 생성한다. 증거 링크에는 원래 로컬 웹 앱이 필요하다. D041–D043 참고.
- pnpm typecheck, pnpm lint, pnpm test (41건), pnpm test:spike, pnpm test:runner (2건), pnpm verify:renderers, pnpm build:vapor, pnpm build:vdom 통과.
- 실제 Chromium에서 pnpm test:smoke와 pnpm test:smoke:build 각각 2건, pnpm test:e2e와 pnpm test:e2e:build 각각 24건 통과. 두 렌더러에서 성공·실패 데모, 이력 필터, 증거 상세, 원본 시나리오 삭제 후 세 형식 다운로드와 집계 일치, 저장한 HTML에서 증거로 복귀하는 흐름을 확인했다.
- 서버 재시작 후 양쪽 빌드에서 정상 이력 3건과 손상 기록 1건 제외 안내를 확인했다. 다운로드한 Vapor Trace ZIP 무결성 검사와 로컬 Trace Viewer에서 missing 클릭 1,100ms 시간 초과 확인.
- ui-ux-pro-max의 반응형 표 지침을 적용했다. hallmark 렌더 검사 10개 캡처에서 FAIL·REFLEX·WARN 0건, impeccable detect 결과 0건. HTML 보고서의 375px 화면과 인쇄 에뮬레이션에서 가로 넘침이 없었다.
- API 키와 모델 설정이 없어 OpenAI 실호출은 미검증이다. AI 흐름은 SDK 모의 응답으로 검증했다.
- 다음 Day 11에는 로컬 설치와 데모 절차를 재점검하고 알려진 제약과 릴리스 노트를 정리한다. 태그와 배포는 별도 승인 후 진행한다.

## Day 11 — v0.1.0 로컬 릴리스 후보 (2026-12-24 KST)

- **조건부 릴리스 가능**. 검증한 로컬 사용 범위에서 미해결 차단 결함은 발견하지 못했다. [릴리스 기록](RELEASE.md)에 재현 환경, 제약과 남은 확인 절차를 정리했다.
- 첫 시도는 샌드박스 DNS 오류로 중단했다. 네트워크 허용 후 빈 저장소에 pnpm install --frozen-lockfile로 277개를 새로 받고 별도 경로에 Chromium을 설치했다. 잠금 파일 변경 없이 두 번째 복사본에서 오프라인 설치도 통과했다.
- preview:vapor, preview:vdom, verify:release를 추가했다. 실행 화면과 세 보고서에 페이지 오류의 판정 기준을 명시하고 중복 안내 회귀 검사를 추가했다. D044–D046 참고.
- 최종 pnpm verify:release 종료 코드 0. typecheck, lint, verify:renderers, build:vapor, build:vdom 통과. test 41건, test:spike 1건, test:runner 2건, test:smoke와 test:smoke:build 각각 2건, test:e2e와 test:e2e:build 각각 24건으로 총 96건 통과.
- README의 수동 작성부터 실제 Chromium 실행, 실패 Trace 열람, 재실행과 다운로드를 검증했다. 서버 재시작 후 두 빌드에서 5건의 이력을 확인했다. [한국어 자막 데모](assets/proofkit-demo.mp4)는 영상 전체 디코딩 검사를 통과했다.
- ui-ux-pro-max 지침에 따라 반응형과 키보드 접근성을 검토했다. 72개 조합에서 가로 넘침이 없었다. hallmark는 공용 스타일을 포함해 5개 SFC와 두 URL의 캡처 10개를 검사했고 FAIL·REFLEX·WARN 모두 0건이었다. impeccable detect --json --changed 결과는 빈 배열이었다.
- pnpm test:ai:live는 키와 모델이 없어 SKIP(종료 코드 2). 두 빌드에서 수동 전환과 모의 응답 흐름을 검증했다. 다음 확인 항목은 실제 모델 응답과 검토 후 실행이다. 커밋·태그·게시 작업은 진행하지 않았다.

## Day 12 — v0.2 명세와 생성 검증 (2026-12-25 KST, 실호출 보류)

- v0.1.0 태그의 0e150dd에서 codex/v0.2-ai-failure-analysis 브랜치를 생성했다. SPEC에 v0.2 인수 기준을 확정하고 D047–D049와 Day 12–17 일정을 기록했다. 분석 API와 화면은 아직 구현하지 않았다.
- pnpm test:ai:review는 SDK 모의 응답을 기존 생성 경로로 파싱한 뒤 실제 Chromium에서 두 렌더러로 검증했다. 제목 변경, JSON 검토, 명시적 저장, 새로고침, 버전과 단계 보존, 명시적 실행 및 두 단계 성공을 확인했다. 허용하지 않은 대상·동작·순서는 단위 테스트에서 거절했다.
- pnpm typecheck, pnpm lint, pnpm test(42건), pnpm verify:renderers, pnpm build:vapor, pnpm build:vdom 통과. pnpm test:smoke와 pnpm test:smoke:build 각각 2건, pnpm test:ai:review 2건 통과. apps/web의 playwright test scenario-generation.spec.ts를 기본 설정과 playwright.preview.ts에서 각각 2건 통과했다. 총 52건의 선별 검증이며 전체 회귀와 실호출은 포함하지 않는다.
- pnpm test:ai:live와 pnpm test:ai:live:review 모두 OPENAI_API_KEY와 OPENAI_MODEL 미설정으로 SKIP(종료 코드 2). 실제 모델 및 계정 호환성, 실제 초안의 검토와 실행은 미확인이다. 사용자 요청으로 실호출 검증은 별도 보류한다. 다음 작업은 Day 13 분석 계약과 증거 정제다.

## Day 13 — 분석 데이터 계약과 로컬 미리보기 (2026-12-29 KST)

- v0.2 공유 계약에 입력·결과·저장 기록·승인 요청과 실제 전송 후보에 존재하는 참조만 받는 검증 함수를 추가했다. [미리보기 사용법](../README.md#실패-분석에-사용할-내용-미리보기-v02-개발-중)과 D050–D052를 기록했다.
- GET /api/runs/:id/analysis/preview는 디스크에 확정된 실패 결과와 당시 사본만 읽는다. 원본 파일을 변경하지 않고 요구사항은 기본 제외한다. 중복을 통합하고 실패 단계 관련 기록을 우선해 전송 후보를 16 KiB로 제한한다. ID는 실행과 옵션에 묶어 5분간 최대 100개를 보관한다.
- 실제 Chromium에서 정상 로그인과 잘못된 비밀번호 안내 검증의 성공 결과를 제외했다. 없는 요소 클릭 실패와 진단 페이지 텍스트 불일치에서 실패 단계, 콘솔과 페이지 오류, HTTP 404·500, 요청 실패를 확인했다. 시나리오 삭제, 서버 재시작, Trace 누락, 저장 보류도 검사했다.
- 별도 가짜 데이터 검사에서 SESSION_ID, X-Session-Id, 공백을 +로 바꾼 폼 값의 마스킹 누락을 발견해 보완했다. 보완 후 20개 샘플에서 테스트용 민감값이 남지 않았다. 임의의 자유 텍스트 전체에 대한 제거 보장은 없으므로 전송 전 검토는 계속 필요하다.
- Node.js 26.14.0과 pnpm 12.29.0에서 pnpm verify:release, pnpm test:ai:review 통과. typecheck, lint, verify:renderers와 두 빌드 통과. 단위 51건(분석 전용 pnpm test:analysis 9건 포함), Spike 1건, Runner 2건, 개발·빌드 Smoke 각 2건, 개발·빌드 E2E 각 24건, 모의 AI 검토 2건으로 총 108건 통과했다. 마스킹 변경 후 typecheck, lint, test, test:runner와 개발 E2E 전체를 별도 재실행했다. 중복 검사는 합계에서 제외했다.
- 실제 OpenAI API 호출은 계속 보류한다. 다음 Day 14에는 미리보기 소비 함수를 분석 요청에 연결하고 분석 결과 저장과 재조회, 재분석을 구현한다.

## Day 14 — 실패 분석 요청과 기록 보존 (2026-12-30 KST)

- 미리보기 승인과 최신 분석 ID를 대조한 뒤 모델 응답과 근거 참조를 검증하고 실행별 JSON으로 저장한다. 최신·목록 조회, 재분석, 손상 기록 분리와 동시 요청 차단을 구현했다.
- pnpm test:analysis 17건 통과. 동시 요청 10건당 모의 모델 호출 1회, 저장 실패 시 기존 기록 보존, 승인 재사용 거절, 인증·한도·시간 초과·응답 오류를 확인했다.
- pnpm verify:release 통과. 타입 검사, 린트, 단위 51건, spike 1건, 실제 Chromium Runner 2건, 두 렌더러 검사와 빌드, 개발·빌드 smoke 4건과 E2E 48건을 확인했다. 실제 실패 증거를 이용해 모의 분석, 서버 재시작 후 재조회와 재분석, 판정 보존을 검증했다.
- 새 단위 검사 8건 추가 후 pnpm typecheck, pnpm lint 통과. pnpm test는 로컬 바인딩 EPERM으로 1건 실패 후 권한을 받아 재실행해 59건 모두 통과했다. pnpm test:ai:review는 모의 초안으로 Vapor·VDOM 2건 통과했다.
- 실제 OpenAI 호출은 보류했다. 실제 응답 호환성, 분석 품질과 과금은 미검증이다. 다음 작업은 Day 15 실패 상세 화면의 검토·승인, 근거 연결 및 이전 분석 조회다.

## Day 15 — 실패 분석 화면과 증거 탐색 (2026-12-30 KST)

- 실패 실행 상세에 전송 JSON 검토, 요구사항 선택, 명시적 승인, 원인과 한계, 이전 기록 선택 및 재분석을 연결했다. 설정 상태는 키를 노출하지 않는 GET /api/analysis/status로 확인한다.
- 실제 Chromium의 진단 데모에서 단계와 콘솔·페이지 오류·네트워크 근거 이동, 필터 변경 후 인용 위치 유지, 증거 조회 실패와 복구를 확인했다. 승인 전 POST 0건, 옵션 변경 시 승인 해제, 만료 후 갱신, 연속 클릭 차단과 응답 유실 후 이력 복구를 검증했다.
- 재분석 거절 시 기존 결과 유지, 원본 시나리오 삭제 후 조회, 설정 없음, 근거 부족, 읽지 못한 기록 표시와 HTML 문자열의 일반 텍스트 표시를 검사했다. 일부 오류와 손상 상태는 Playwright 응답 대체로 재현했다.
- Vapor에서 Esc 직후 다시 열기가 누락되는 문제를 동기 취소 처리로 수정했다. 첫 회귀에서 새 테스트가 프로젝트를 먼저 생성해 기존 빈 화면 검사 2건이 실패했다. pnpm test:e2e 및 test:e2e:build에서 projects.spec.ts를 독립 서버로 분리한 뒤 전체 재실행했다.
- pnpm verify:release 및 pnpm test:ai:review 최종 통과. 타입·린트, 렌더러 검사, Vapor·VDOM 빌드 성공. 단위 60건, spike 1건, Runner 2건, smoke 4건, 개발 E2E 26건, 빌드 E2E 26건, 모의 초안 검토 2건으로 총 121건 통과했다. pnpm test:analysis 17건은 단위 검사에 포함된다.
- 기존 Slate·Indigo 디자인을 유지했다. 360px 화면과 키보드 포커스를 Chromium에서 확인했다. Hallmark는 원본 Vue·CSS와 로컬 모의 결과 화면을 검사해 FAIL·REFLEX·WARN 모두 0건이었다. Impeccable 컨텍스트 로더는 실행 권한 제한으로 프로젝트 지침과 실제 렌더링을 직접 확인했다.
- OpenAI 실호출은 계속 보류한다. 실제 모델 호환성·품질·과금은 미검증이다. Day 16에는 기본 보고서 호환성을 유지하며 분석 선택 포함과 품질 평가를 진행한다.
