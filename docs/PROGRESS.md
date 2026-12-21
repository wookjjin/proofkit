# Development progress

Last updated 2026-12-21 KST. Day 3 (scheduled 2026-12-26) COMPLETE.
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

다음 Day 4에는 시나리오 편집, 단계 추가·삭제·순서 변경, Locator와 값 입력, 검토 및 저장을 구현한다.
현재 차단 사항 없음.
