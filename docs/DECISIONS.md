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

## Day 1 결정 (2026-12-21 KST)

### D016 — Pure Vapor 기본 채택, RC VDOM 유지 (D002, D003 검증 완료)

일반 script setup SFC를 공유한다. Vite mode로 features.vapor와 renderer alias를 함께 선택한다.
Vapor는 createVaporApp과 vue-router/experimental/vapor의 RouterLink 및 RouterView를 등록하고
VDOM은 createApp과 기본 router 등록을 사용한다. interop 플러그인은 사용하지 않는다.

- `pnpm verify:renderers`에서 Vite 변환 직후 App, PlaygroundChild, RendererPlayground,
  PlaygroundDetail 모두 Vapor에서 defineVaporComponent, VDOM에서 defineComponent를 확인했다.
- vue-tsc는 강제 변환 전 SFC 타입을 추론한다. renderer.vapor.ts의 타입 가드는 RC 내부
  표시인 __vapor를 확인하고 불일치 시 마운트를 중단한다. RC 교체 시 이 표시와 검사 스크립트의
  변환 모듈 경로 및 helper 이름을 재검증한다.
- `pnpm build:vapor`, `pnpm build:vdom` 성공. `pnpm test:smoke`, `pnpm test:smoke:build`
  각각 2/2 통과. 전체 명령과 실패 이력은 [PROGRESS.md](PROGRESS.md)에 기록했다.
  Vapor 전용 문제 해결은 60분 제한 내에 끝났다. 별도 소요 시간은 측정하지 않았다.
- 기본 `pnpm dev`, `pnpm build`는 Vapor다. 회귀 시 `pnpm dev:vdom`, `pnpm build:vdom`으로
  전환하고 두 모드의 테스트를 유지한다. RC 자체가 깨지면 실험용 import와 설정을 격리하고
  안정판 Vue/compiler 및 호환 router/plugin으로 VDOM을 다시 검증한다. 안정판 조합은 미검증이다.

### D017 — 설치 버전 고정 (D005, D014 구체화)

macOS arm64, Node 26.14.0, pnpm 12.29.0. Vue 및 웹 compiler-sfc 3.6.0-rc.20,
vue-router 5.7.6, Vite 8.4.4, plugin-vue 6.1.2, Tailwind CSS 및 Vite 플러그인 4.3.5.
plugin-vue는 RC peer 범위와 강제 Vapor 옵션을 확인해 초기 후보 6.0.11을 대체했다.
lockfile상 Vue 런타임은 단일 버전이다. @vue-macros/common의 간접 compiler-sfc 3.5.48은
유지하고 웹 플러그인에는 RC compiler를 명시했다.

Fastify 5.12.10, Zod 4.6.7, Playwright Test 1.66.1, Vitest 5.1.2,
vue-tsc 3.4.4, @types/node 26.6.12, ESLint 10.17.0, eslint-plugin-vue 10.13.0,
vue-eslint-parser 10.5.1. typescript-eslint 8.76.0의 지원 범위(<6.1.0)에 맞춰
TypeScript 6.0.3을 고정했다. 정확한 의존성 트리는 pnpm-lock.yaml에 보존한다.

## Day 2 결정 (2026-12-21 KST)

### D018 — 수동 작성 및 API 계약 (D005, D010 구체화)

프로젝트와 시나리오의 목록은 배열, 상세와 생성·수정은 객체, 삭제는 204를 반환한다.
오류는 code, message, 선택적 details(path, message)를 사용한다. 경로 ID와 본문은 공유 Zod 계약으로 검사한다.
서버가 UUID v4와 시각을 발급한다. 시나리오는 revision 1부터 PATCH마다 1씩 증가한다.
steps를 교체할 때 기존 단계에는 해당 시나리오의 ID를 유지하고 새 단계에는 ID를 생략한다.
초안은 빈 단계나 assertion 없이 저장할 수 있다. 실행 전에는 runnableSchema와 프로젝트 허용 주소를 모두 검증한다.
단계는 최대 200개, 프로젝트 기본값은 1280×720과 10초다. HTTP(S) baseUrl의 Origin을 포함하며
baseUrl 변경 시 이전 기본 Origin은 명시적으로 다시 허용해야 유지된다. 기존 시나리오와 충돌하면 409를 반환한다.
실제 도달 가능성 검사는 Day 3으로 배치했다.

### D019 — 단일 로컬 서버의 JSON 영속성 (D009, D011 구체화)

기본 저장소는 저장소 루트 .proofkit/projects/<project-id> 아래 project.json 및 scenarios/<scenario-id>.json이다.
시나리오 상세 조회는 프로젝트 디렉터리를 순회한다. 요청과 개별 JSON 파일은 각각 1 MiB로 제한한다.
동일 디렉터리의 임시 파일을 rename하고 읽을 때 스키마와 ID를 재검사한다.
작은 로컬 데이터셋을 전제로 동기 파일 작업으로 한 프로세스의 읽기·수정·쓰기를 직렬화한다.
큰 목록 조회는 이벤트 루프를 막을 수 있으며 여러 서버 프로세스의 동시 쓰기는 지원하지 않는다.
하위 시나리오나 runs 등 추가 항목이 있으면 프로젝트 삭제를 409로 거부한다. 연쇄 삭제는 제공하지 않는다.

### D020 — 수동 브라우저 검증 범위 (D012 첫 단계 완료)

pnpm test:spike로 명시적으로 시작한다. 고정된 데모 HTML과 수동 JSON을 사용하며
허용한 로컬 페이지 한 곳에서 navigate와 heading 대상 expectVisible만 처리한다.
60분 범위 안에 성공과 예상 실패를 확인했다. Day 5에는 나머지 실행 동작, 고정 Runner 프로세스,
단계별 결과와 실행 상태 관리가 필요하다. 이번 결과는 일반 시나리오 실행 지원을 의미하지 않는다.

## Day 3 결정 (2026-12-21 KST)

### D021 — 프로젝트 작업 화면과 디자인 기준

기본 진입점은 /projects다. 목록과 검색, /projects/new, /projects/:projectId,
그 하위 edit 화면으로 구분한다. 한 가지 메뉴를 위해 별도 사이드바를 두지 않고 상단 탐색을 사용한다.
시나리오는 읽기 전용 목록으로 제공한다. 기존 렌더러 검증은 /playground 아래에서 유지한다.

- ui-ux-pro-max의 프로젝트 관리용 Flat Design을 적용했다. src/shared/styles.css의 Slate 및 Indigo 색상,
  시스템 글꼴, 4px 간격 단위, 본문 최대 1040px와 폼 최대 680px를 공유한다.
- hallmark의 앱 화면 기준에 따라 실제 레코드와 주요 작업에 집중한다. 첫 화면에는 등록 안내와 단일 생성 동작을 둔다.
- impeccable로 입력 오류 해제, 키보드 포커스, 삭제 확인의 취소 우선, 긴 주소 줄바꿈과 좁은 화면의 단일 열을 점검했다.
- 폼과 로딩 상태를 재사용하고 버튼은 네이티브 요소와 CSS로 통일했다. 별도 UI 라이브러리나 전역 상태 저장소는 도입하지 않았다.

### D022 — 로컬 API와 연결 검사

웹에서 ofetch 1.5.1을 고정하고 /api 상대 경로와 공유 Zod 응답 계약을 사용한다.
Vite 개발 및 Preview 프록시는 원래 Host와 Origin을 유지한다. 기본 API 포트는 3100이다.
입력 중이거나 목록을 조회할 때 대상 앱에 요청하지 않는다.

POST /api/projects/:id/check는 본문을 받지 않는다. 사용자가 연결 확인을 누르면 서버가 저장된 기본 URL에
HEAD 한 번을 보낸다. 프로젝트 허용 목록과 서버 환경 변수 PROOFKIT_CHECK_ORIGINS 양쪽에 있는
정확한 Origin만 허용한다. 서버 설정의 기본값은 빈 목록이다. 쉼표로 여러 Origin을 구분하며 경로와 끝 슬래시는 제외한다.
예를 들어 본인이 관리하는 로컬 앱이 3000번 포트에서 실행 중이면 다음과 같이 서버를 시작한다.

```sh
PROOFKIT_CHECK_ORIGINS=http://127.0.0.1:3000 pnpm dev:server
```

프로젝트 제한 시간과 5초 중 짧은 값을 적용한다. 리다이렉트는 따라가지 않는다. 404나 405도 HTTP 응답으로 표시한다.
이 결과는 네트워크 도달 여부만 나타내며 로그인 성공이나 화면 정상 동작을 보장하지 않는다. 결과를 파일에 저장하지 않는다.

## Day 4 결정 (2026-12-21 KST)

### D023 — 수동 편집과 검토 (D018 확장, D021의 읽기 전용 목록 대체)

프로젝트 아래 scenarios/new, scenarios/:scenarioId, scenarios/:scenarioId/edit로 이동한다.
편집 중 상태와 임시 키는 페이지에만 유지한다. 위·아래 이동 시 현재 선택과 서버 ID를 보존하고 새 단계의 ID는 서버가 발급한다.
단계 수는 공유 계약의 200개 제한을 따른다. 검토 후 명시적으로 저장하며 assertion이 없으면 초안으로 표시한다.
별도 초안 플래그나 자동 저장은 추가하지 않았다. expectText는 정확한 텍스트 일치로 정했다. 실행 구현과 검증은 Day 5에 진행한다.

검토 JSON에서는 fill, selectOption의 값과 URL 쿼리·해시를 가린다. 제목, 설명, 요구사항, Locator 등 자유 입력에 포함된
비밀값은 자동 식별하지 않는다. 편집 필드와 로컬 JSON에는 실제 값이 남는다.

### D024 — Revision 충돌 처리

편집기 PATCH와 DELETE는 로드한 revision을 따옴표로 감싼 If-Match 헤더로 전송한다.
단일 프로세스의 동기 저장 구간에서 비교하며 다르면 412 REVISION_CONFLICT로 거부한다.
편집 내용은 유지하고 자동 덮어쓰기나 병합은 하지 않는다. 기존 클라이언트 호환을 위해 헤더 없는 요청은 종전처럼 처리한다.

### D025 — 단계 편집 화면

ui-ux-pro-max의 접근성 지침을 적용해 검토 실패 시 요약에 포커스를 주고 각 항목에서 문제 필드로 이동한다.
hallmark의 앱 화면 기준으로 단계 목록은 동작과 대상만 두 줄로 표시한다. 760px 이하에서는 선택한 행 아래에서 바로 편집한다.
impeccable로 실제 화면의 대비, 긴 주소와 대상, 키보드 포커스를 확인했다. 데스크톱에서는 긴 목록 옆 설정 영역을 고정한다.

## Day 5 결정 (2026-12-21 KST)

### D026 — 고정 Chromium Runner 채택 (D006, D010, D020 확장)

POST /api/scenarios/:id/runs는 본문 없이 검토한 버전의 If-Match(예: "3")를 요구한다.
없거나 다르면 412, 진행 중인 실행이 있으면 409, 검증 단계가 없으면 400이다.
접수하면 202와 새 id, queued를 반환한다. 실행 전체를 대기시키는 큐는 없다.
재실행도 같은 API를 사용한다. 버전이 바뀌면 시나리오 확인 화면에서 최신 내용을 검토한 뒤 실행한다.

서버는 .proofkit/projects/<project-id>/runs/<run-id>에 프로젝트 설정과 저장 시나리오를
scenario.snapshot.json으로 고정하고 run.json의 상태를 관리한다. GET /api/runs/:id와
GET /api/projects/:id/runs는 실행 결과만 반환한다. Snapshot은 입력값을 평문으로 포함하므로 테스트 계정만 사용한다.
실행 중 원본 수정은 현재 실행에 영향을 주지 않으며 시나리오 삭제는 409로 거부한다.

Playwright CLI를 고정 인자와 shell:false로 실행한다. 전용 설정에서 단일 worker, 재시도 0,
고정 run.spec.ts, 격리된 Chromium 컨텍스트를 사용한다. 각 test.step은 기존 단계 ID로 식별한다.
임시 steps.json과 종료 코드를 함께 검증한다. 첫 실패 이후 단계는 skipped다.
expectText는 Playwright toHaveText 문자열 비교(공백 정규화 후 전체 일치), expectUrl은
프로젝트 URL 기준으로 해석한 전체 주소 일치다. CSS는 css=로 한정하고 선택자 체인은 거부한다.

### D027 — 실행 대상과 프로세스 수명

PROOFKIT_RUN_ORIGINS는 연결 확인용 PROOFKIT_CHECK_ORIGINS와 별도로 관리한다.
기본값은 빈 목록이며 프로젝트에 등록된 모든 Origin이 서버 승인 목록에 있어야 한다.
Origin은 경로 없이 쉼표로 구분한다. 사용자가 관리하는 로컬 데모 실행 예시는 다음과 같다.
각 명령은 저장소 루트에서 별도 터미널로 실행한다.

```sh
pnpm dev:demo
PROOFKIT_RUN_ORIGINS=http://127.0.0.1:3900 pnpm dev:server
pnpm dev
```

웹에서 기본 URL이 http://127.0.0.1:3900인 프로젝트를 만들고 examples/demo-app/scenarios의
수동 예시를 참고해 저장한 뒤 실행한다. 연결 확인도 사용하려면 같은 서버 프로세스에 PROOFKIT_CHECK_ORIGINS도 설정한다.
브라우저 요청은 컨텍스트와 Chromium Fetch에서 검사하며 팝업, WebSocket, 서비스 워커는 제한한다.
승인한 개발 앱 전용이고 외부 호스팅을 위한 보안 격리 환경은 아니다.

기본 단계 제한은 프로젝트의 10초다. 전체 제한은 15초 + 단계 수 × 단계 제한, 최대 300초다.
종료 요청 후 최대 5초 뒤 강제 종료한다. macOS에서 자식 프로세스 그룹을 관리한다.
실행 프로세스에는 필요한 환경 변수만 전달하고 원본 출력은 버린다. 일반 동작 실패는 assertion,
실행기·전체 시간 문제는 infrastructure, 종료·재시작 중단은 interrupted로 분류한다.
서버 시작 시 queued/running을 failed로 복구하며 자동 재실행하지 않는다.

### D028 — 결과 화면과 다음 단계

`/runs/:runId`에서 약 1초마다 REST로 조회한다. 화면을 벗어나면 조회만 중단한다.
종료 후 단계별 결과와 시간을 표시하며 실행 중인 단계별 진행 데이터는 Day 8에 다룬다.
ui-ux-pro-max의 단일 상태 안내, hallmark의 절제된 목록과 실데이터, impeccable의 시간 정렬과
모바일 줄바꿈을 적용했다. Evidence, SSE, 이력 화면 및 보고서는 후속 일정으로 유지한다.

## Day 6 결정 (2026-12-22 KST)

### D029 — 선택적 OpenAI 설정과 전송 범위

서버에서만 openai 7.80.0의 Responses API와 zodTextFormat을 사용한다. 키와 모델은 서버 환경 또는 루트 .env에서 읽는다.
GET /api/scenarios/generation-status는 두 값의 설정 여부만 알린다. 인증이나 모델 지원 여부는 실제 호출에서 확인한다.
POST /api/projects/:id/scenarios/generate는 요구사항, 선택적 요소 힌트와 기본 URL의 pathname만 모델에 보낸다.
프로젝트 이름, 전체 URL, 기존 시나리오와 실행 결과는 제외한다. store는 false, SDK 로그는 끄고 자동 재시도는 하지 않는다.
프로세스당 한 요청만 허용하며 SDK 제한 시간은 30초다. 오류 응답에는 제공자의 원문을 넣지 않는다.

### D030 — 생성 데이터와 실행 승인

공용 단계와 요소 스키마에서 ID를 제외하고 중첩 선택지를 anyOf로 구성한다. 서버가 최대 30단계, 검증 존재,
프로젝트 Origin, 지원 역할과 CSS 규칙을 다시 확인한다. fill은 지정된 임시 값만 허용하고 나머지는 <TEST_VALUE>로 바꾼다.
기존 초안 판정에 미교체 입력값 검사를 추가했다. 수동 작성에도 같은 예약 문자열 규칙이 적용된다.
검토 후 저장할 때 서버가 ID를 발급한다. 실행은 별도 요청이며 Runner의 대상 승인과 버전 확인을 그대로 적용한다.

### D031 — 편집기 재사용과 검증 경계

요구사항과 힌트는 생성 화면 메모리에 유지한다. 생성 직후부터 미저장 변경으로 취급하고 요구사항으로 돌아갈 때 폐기를 확인한다.
ui-ux-pro-max의 오류 복구 지침에 따라 실패 시 입력을 보존한다. hallmark의 앱 화면 원칙에 따라 기존 목록에 생성 진입점을 두고,
impeccable의 점검 기준에 맞춰 모바일 줄바꿈과 입력 포커스, 오류색을 확인한다.
테스트 서버는 SDK의 HTTP 전송만 대체한다. 일반 서버에는 모의 응답을 연결하지 않는다.
실제 모델 호환성은 별도 명령으로 검증하며 모의 응답 결과와 분리해 기록한다.

## Day 7 결정 (2026-12-22 KST)

### D032 — 실행 판정과 증거 수집 상태

D028의 후속 범위 중 증거 수집과 최소 요약을 구현한다. Runner가 첫 탐색 전에 현재 페이지의 이벤트를 구독하고
수집 시점의 단계 ID와 시각을 붙인다. 콘솔 경고·오류, 처리되지 않은 페이지 예외, 요청 실패, HTTP 400~599 응답을 구분한다.
진단 건수와 개별 파일 저장 실패는 단계의 성공·실패 판정에 영향을 주지 않는다. 실행 전체 제한과 프로세스 종료 규칙은 D027을 유지한다.

실행별 evidence.json은 Run과 독립적으로 collecting, complete, partial, unavailable 상태를 제공한다.
단계 종료 시 변경된 진단 JSON을 저장하고 종료된 실행에 collecting 상태가 남으면 부분 수집으로 표시한다.
기존 실행은 마이그레이션 없이 조회할 수 있다. 목록이 없으면 unavailable로 처리하며 파일을 추측해 링크하지 않는다.

### D033 — 캡처와 Trace의 수명

최종 성공 또는 첫 실패 시 전체 페이지 PNG 한 장을 시도한다. 입력 영역은 마스킹하고 캡처 대기는 3초로 제한한다.
Playwright의 임시 출력은 기존대로 정리한다. context.tracing을 직접 시작하고 성공 시 폐기하며 실패 시에만
ZIP을 실행 폴더로 옮긴다. DOM 스냅샷, 연속 화면 캡처와 소스 포함을 끄므로 Viewer에서는 동작과 시간, 오류를 확인한다.
Trace의 동작 인자와 콘솔 출력, PNG의 페이지 텍스트에는 민감한 정보가 남을 수 있다. 테스트 전용 데이터 사용을 전제로 한다.

진단 JSON은 요청·응답 본문과 헤더를 수집하지 않는다. URL에서 인증 정보, 쿼리와 해시를 제거하고 입력값 및 일부 인증 패턴을 가린다.
콘솔, 페이지 오류, 네트워크 각각 최대 200건과 메시지당 512자까지 보존한다. 건수를 초과하면 생략한 개수를 알린다.
최종 보존 한도는 JSON 파일당 1 MiB, PNG 16 MiB, Trace 64 MiB다. 바이너리 크기는 캡처 또는 ZIP 생성 후 검사한다.

### D034 — 증거 API와 결과 화면

GET /api/runs/:id/evidence와 GET /api/runs/:id/evidence/:evidenceId에 공용 계약과 실행별 목록을 사용한다.
파일 종류별 허용 이름, MIME, 크기, 일반 파일 여부와 심볼릭 링크를 검사한다. 로컬 경로는 반환하지 않는다.
Trace는 첨부 파일로 제공한다. 파일이 없어졌거나 크기가 달라지면 해당 링크를 제거하고 사유를 표시한다.
실행 종료 후 결과 화면에서 목록을 조회한다. ui-ux-pro-max의 오류 복구 지침을 적용하고 hallmark의 목록 구성과
impeccable의 모바일 정렬 기준에 맞춰 기존 실행 화면의 글꼴, 간격, 색을 재사용한다.
실시간 Reporter와 SSE는 Day 8, 상세 뷰어와 보고서는 Day 10에 다룬다.

## Day 8 결정 (2026-12-22 KST)

### D035 — Runner 이벤트와 최종 판정

D027의 출력 폐기 방침 중 stdout 처리를 변경한다. 고정 Custom Reporter가 최상위 test.step과 증거 저장 신호만 NDJSON으로 보낸다.
서버는 줄당 4096자까지 조립하고 Zod 계약을 통과한 메시지에서 현재 단계 ID와 상태 전이를 확인한다.
원본 오류, 입력값, 일반 로그, stderr는 전송하거나 저장하지 않는다. 단계 실패 사유는 허용된 코드로 제한한다.
증거 저장 알림은 실행별 목록에서 확인한 파일 ID와 종류만 전달한다. 최종 판정에는 기존 프로세스 종료 코드와 steps.json 검증을 유지한다.

### D036 — 실행별 순서와 재연결

D008을 구현하고 D028의 1초 REST 조회를 Native EventSource로 대체한다. Coordinator가 실행별 seq를 부여해
run.json에 저장한 뒤 발행한다. 기존 실행의 seq는 없어도 읽을 수 있다. 한 번에 하나만 실행하므로 가장 최근 실행의
이벤트 256개를 메모리에 보관한다. Last-Event-ID 이후를 재전송하고 범위를 벗어나면 sync로 REST 재조회를 요청한다.
15초마다 주석을 전송한다. 느린 소비자는 연결을 닫아 재연결하도록 하고 실행은 유지한다.
종료 이벤트 수신 시 REST로 최종 결과와 건너뛴 단계를 확정한다. 재시작 후 미완료 실행은 D027을 따른다.

### D037 — 실행 화면과 연결 장애

D034를 확장해 진행 중에는 저장된 증거 수와 진단 집계를 갱신하고 종료 후 기존 증거 패널을 표시한다.
단계 완료 수는 성공과 실패의 합이다. 현재 단계는 색상, 상태 텍스트와 aria-current로 표시한다.
네트워크 장애 시 마지막 상태를 유지하고 자동 재연결과 수동 재조회 경로를 제공한다.
Vite 개발·미리보기 프록시에서 API 소켓 중단을 브라우저 응답 종료로 전달한다. 소켓 강제 종료용 경로는 테스트 서버에만 둔다.

## Day 9 결정 (2026-12-24 KST)

### D038 — 최종 판정 저장 장애

D036의 저장 후 발행 원칙을 유지한다. 저장에 성공한 뒤 seq를 올린다. 최종 쓰기 실패 시 100ms, 300ms 간격으로
같은 순번을 두 번 더 시도한다. 계속 실패하면 단일 실행의 결과를 메모리에 보류하고 SSE에 sync를 보낸 뒤 연결을 닫는다.
해당 실행 조회·구독, 프로젝트 실행 목록 조회 또는 새 실행 요청에서 저장을 재시도한다. 저장할 수 없으면
503 RUN_SAVE_PENDING을 반환한다. 기존 판정을 유지하며 새 테스트를 시작하지 않는다.
서버가 종료되면 미저장 판정은 유실될 수 있다. 재기동 시 D027의 미완료 실행 처리 규칙을 따른다.

### D039 — 실행 기록 단위의 복구

실행 목록과 시작 시 복구에서 읽을 수 없는 run.json만 제외한다. 시작 로그에는 실행 ID를 남기고 목록 응답에서는
제외 건수를 X-Proofkit-Unreadable-Runs 헤더로 전달한다. 기존 배열 형식은 유지한다. 직접 조회는 500 RUN_UNREADABLE로
응답한다. 손상된 원본을 변경하거나 삭제하지 않는다. 범위는 개별 실행 기록이며 프로젝트 전체 저장소의 장애는 별도다.

### D040 — 원본 확인과 검증 일관성

종료된 실행을 열 때 현재 시나리오 버전을 확인한다. 동일 버전만 다시 실행할 수 있고 수정 후에는 최신 버전 검토로 안내한다.
삭제 후에도 실행 결과와 증거는 보존한다. 실행 요청 시 If-Match를 계속 검사하며 기존 PATCH·DELETE의 선택적 헤더 정책은 유지한다.
지원 역할과 CSS 연결 구문 제한은 공유 계약에서 관리한다. 편집기, AI 검증, 실행 요청과 Runner가 같은 함수를 사용한다.
D033의 진단 정제는 긴 입력부터 처리하고 URL 인코딩된 입력과 여러 줄 인증 정보까지 확장한다.

## Day 10 결정 (2026-12-24 KST)

### D041 — 이력과 증거 탐색

기존 프로젝트 실행 배열과 D039의 제외 건수 헤더를 사용한다. 프로젝트에서는 최근 3건만 표시하고
전체 목록은 시나리오 ID와 실행 상태로 필터링한다. 목록 자체는 조회 시점의 결과이며 실시간 구독은 실행 상세에서만 유지한다.
진단 본문과 이미지는 선택할 때 불러온다. 진단은 기존 공유 계약으로 검증한 후 텍스트로 렌더링한다.
D033의 Trace 수집 정책을 유지하며 검증된 ZIP을 내려받아 로컬 Playwright Trace Viewer로 연다.

### D042 — 보고서 생성과 원본 보존

GET /api/runs/:id/report에 format=html, markdown 또는 json을 지정한다. D038의 보류 저장을 먼저 시도한다.
종료된 실행과 저장된 프로젝트·시나리오 사본의 ID, 버전, 단계 ID 및 동작을 대조한 뒤 하나의 Zod 보고서 모델을 만든다.
ARCHITECTURE의 report.* 보관 예시 대신 요청 시점에 생성해 첨부 파일로 전송한다. 서버에 별도 사본을 남기지 않는다.
실행 결과는 불변이며 생성 시각과 증거 가용성은 내보내기 시점에 달라질 수 있다. 증거가 없으면 진단을 null로 표시한다.
증거 일부가 누락되면 경고와 남은 링크를 제공한다. 필수 사본이 손상되면 최신 시나리오로 대체하지 않는다.

### D043 — 내보내기와 로컬 증거 링크

단계별 동작, 상태, 시간과 허용된 오류 코드만 사용한다. 입력값, Locator, 원본 로그와 파일 경로는 내보내지 않는다.
제목·프로젝트명·요구사항은 입력값 및 경로를 정제한다. HTML은 텍스트를 이스케이프하고 스크립트와 외부 리소스를 차단한다.
Markdown은 자유 입력의 구두점을 문자 참조로 변환한다. 증거는 검증된 루프백 웹 주소와 실행·증거 ID로
/runs/:id#evidence-<id> 링크를 만든다. 링크는 증거 행에 포커스를 두며 파일을 자동 전송하지 않는다.

## Day 11 결정 (2026-12-24 KST)

### D044 — 로컬 빌드 실행과 회귀 검증

기존 모드별 Vite 설정과 루프백 프록시를 그대로 사용하는 preview:vapor와 preview:vdom을 추가한다.
웹 빌드와 Fastify 실행은 분리한다. verify:release는 로컬 검사를 순서대로 실행하고 첫 실패에서 멈춘다.
실 OpenAI 검증은 자격 증명과 과금이 필요한 독립 명령으로 유지한다. 모의 응답 통과로 실호출 검증을 대체하지 않는다.

### D045 — 진단과 판정의 구분

콘솔·페이지·네트워크 오류 자체는 실패 조건이 아니다. 기존 보고서 모델의 warnings에 페이지 오류를 명시하고
화면 안내도 일치시킨다. 세 가지 내보내기 형식마다 해당 안내가 한 번만 포함되는지 검사한다.
JSON 스키마 버전은 1을 유지한다.

### D046 — 릴리스 산출물과 범위

README가 상대 경로로 참조할 수 있도록 테스트 전용 데이터로 만든 무음 MP4와 실행 이력 PNG를 docs/assets에 둔다.
원본 녹화, Trace ZIP, 다운로드한 보고서와 .proofkit 데이터는 제외한다.
로컬 릴리스 후보의 검증 결과와 실호출 미검증 상태를 분리해 공개한다. 버전 태그와 게시에는 별도 승인이 필요하다.

## Day 12 결정 (2026-12-25 KST)

### D047 — 실제 생성과 브라우저 검증 분리 (D029, D044 확장)

실제 모델 요청은 명시적 명령에서 한 번만 수행한다. 응답 차이와 이중 과금을 피하기 위해 검증한 동일 초안을 두 테스트 서버에서 재생한다. 브라우저 테스트는 고정된 데모 동작과 정확히 일치할 때만 진행한다. 두 렌더러의 재생 성공, 모의 SDK 성공, 실제 모델 응답 성공을 구분한다.

### D048 — 분석 전 사용자 확인과 근거 검증

실패 판정은 Runner가 담당한다. 분석은 전송 직전에 확인한 정제 데이터와 일치해야 한다. 미리보기는 실행별로 5분간 유효하며 한 번만 사용할 수 있다. 근거 참조는 실제 전송된 항목으로 제한한다. PNG와 Trace는 로컬에서만 연다.

### D049 — 분석 이력과 내보내기 호환성 (D042–D043 확장)

분석은 실행과 별도 파일로 보존한다. 재분석 시 새 ID를 발급하고 이전 결과를 유지한다. 기존 JSON 보고서는 버전 1을 유지한다. 분석 포함을 선택하면 동일 실행의 지정한 분석을 연결하고 JSON만 버전 2를 사용한다.

## Day 13 결정 (2026-12-29 KST)

### D050 — 미리보기는 실행 기록을 변경하지 않는다

보고서와 미리보기는 runs 도메인의 verifiedSnapshot으로 프로젝트·시나리오·버전·단계 ID와 동작을 대조한다.
보고서의 저장 재시도 동작은 유지한다. 분석 미리보기는 저장 재시도 없이 보류 중인 실행에 503을 반환한다.
필수 기록이 손상되면 생성을 중단한다. 선택적인 진단 기록이 손상되면 해당 채널을 제외하고 경고를 남긴다.

### D051 — 전송 데이터와 로컬 확인 정보 분리

새로운 분석용 객체를 허용 필드로만 구성한다. 외부 참조에는 파일 경로나 실제 ID 대신 원본 순서에 따른 번호를 쓴다.
네트워크 기록은 요청 방식, 리소스 종류와 HTTP 오류 상태만 남기고 요청 자체의 실패와 구분한다.
입력·기대값, URL, 원본 로그, 화면과 Trace 파일은 포함하지 않는다. 요구사항은 선택할 때만 정제한다.
자유 텍스트의 민감정보와 로그 속 지시문을 모두 식별할 수는 없다. 후속 모델 요청에서는 이를 신뢰하지 않는 데이터로 취급한다.

### D052 — 일회성 승인과 전송량 제한 (D048 구체화)

5분간 유효한 UUID를 실행과 옵션, 직렬화한 정제 데이터에 연결한다. 프로세스별 최대 100건을 메모리에 유지한다.
동일 실행의 소비 요청은 동기적으로 항목을 먼저 제거한 후 다시 읽은 데이터를 대조한다. 차이가 있으면 다시 미리보기를 요청한다.
전체 실행 기록은 보존한다. 모델에 전달할 사용자 데이터만 UTF-8 16 KiB로 제한한다. 이는 모델별 토큰 비용 상한을 의미하지 않는다.
분석 결과의 참조는 analysisResultFor에 실제 전송한 context를 제공해 확인한다. 결과 스키마만으로는 참조 소속을 검증할 수 없다.

## Day 14 결정 (2026-12-30 KST)

### D053 — 실행별 동시 요청 차단과 재분석 승인

Fastify 인스턴스별로 분석 중인 실행 ID를 저장 완료까지 점유하고 실패 시에도 해제한다. 승인에 최신 정상 분석 ID를 함께 묶는다. 다른 탭에서 분석을 완료했다면 이전에 확인한 미리보기로 재분석할 수 없다. 여러 서버가 동일 저장소를 공유하는 환경은 지원하지 않는다.

### D054 — 모델 요청과 저장 재시도 분리

Responses API에 store=false와 30초 제한을 지정하고 SDK 자동 재시도를 끈다. 모델 호출 전에 승인을 소비한다. 저장 실패에 한해 같은 ID와 내용으로 100ms, 300ms 후 다시 쓴다. 요청 도중 프로세스가 종료되거나 응답이 유실되면 외부 과금 여부를 로컬 기록으로 확정할 수 없다.

### D055 — 분석별 파일과 독립적인 조회

정제한 결과와 전송한 근거 ID, 요구사항 포함 여부, 모델과 제공된 사용량을 기록한다. 승인 원문과 키는 저장하지 않는다. 각 파일을 검증해 정상 기록만 최신순으로 반환하고 손상 건수를 알린다. 모든 기록이 손상되면 추가 호출을 막아 사용자가 저장소를 확인할 수 있게 한다. 조회에는 모델 설정이 필요 없다.

## Day 15 결정 (2026-12-30 KST)

### D056 — 실패 상세에서 전송 승인과 조회 분리

분석은 실행 판정 아래에 별도로 배치한다. 설정 여부는 분석 제공자 주입 여부로만 확인하며 키나 외부 인증 정보를 반환하지 않는다. 조회와 미리보기는 설정 없이 허용한다. 승인 전 실제 JSON을 펼쳐 보여주고, 요구사항 포함 옵션 변경 시 이전 동의를 무효화한다.

### D057 — 근거 연결은 실행 범위 안에서만 처리

분석 결과는 일반 텍스트로 표시한다. 근거 ID만 허용된 유형과 1부터 시작하는 순번으로 해석한다. 진단 필터를 적용해도 원본 순번을 유지한다. 화면과 Trace는 로컬 참고 자료로만 안내한다.

### D058 — 응답 유실 시 기록 우선 확인

서버의 30초 모델 요청과 로컬 저장 시간을 고려해 분석 POST에만 40초를 적용한다. 실패 시 새 모델 요청 없이 목록을 확인한다. 대기 중인 요청의 완료나 과금 여부를 화면에서 단정하지 않는다. 재분석에는 별도 승인이 필요하다.
