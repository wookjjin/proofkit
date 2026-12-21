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
