# Proofkit v0.1.0 아키텍처

로컬 개발자 한 명이 허가받은 앱을 Chromium으로 검증한다. 설치와 실행은 [README](../README.md), 검증 범위는 [릴리스 기록](RELEASE.md)을 참고한다.

## 실행 경계

```mermaid
flowchart LR
  UI["Vue · Vapor / VDOM"] -->|REST via Vite| API["Fastify"]
  API -->|초안 요청| GEN["시나리오 생성"]
  GEN -->|설정 시| AI["OpenAI Responses API"]
  GEN -->|JSON 검증| REVIEW["편집 · 검토 · 저장"]
  REVIEW --> UI
  API -->|명시적 실행| COORD["실행 관리"]
  COORD -->|고정된 테스트 파일| RUN["Playwright Test · Chromium"]
  RUN --> APP["허가된 대상"]
  RUN -->|NDJSON| COORD
  COORD -->|SSE| UI
  RUN -->|증거| FILES[".proofkit"]
  COORD -->|사본 · 상태| FILES
  API -->|프로젝트 · 시나리오| FILES
  FILES --> REPORT["보고서 모델"]
  REPORT -->|HTML · Markdown · JSON| API
```

## 저장소와 의존성

- `apps/web/src`와 `apps/server/src`에서 projects, scenarios, runs, evidence, reports가 각 업무의 UI와 서버 동작을 소유한다. 웹의 app은 라우팅과 부트스트랩, 서버의 app.ts와 main.ts는 조립과 실행을 담당한다. shared에는 공용 기반 코드만 둔다.
- `packages/contracts/src`에서 Zod 4.6.7로 입력, 단계, 실행, 이벤트, 증거와 보고서의 런타임 스키마 및 추론 타입을 공유한다. `examples/demo-app`에는 로컬 대상과 테스트용 JSON 예제가 있다.
- 검증 환경은 Node.js 26.14.0, pnpm 12.29.0, TypeScript 6.0.3이다. 의존성은 각 package.json과 pnpm-lock.yaml을 기준으로 재현한다.
- 프런트엔드는 Vue와 @vue/compiler-sfc 3.6.0-rc.20, Vue Router 5.7.6, Vite 8.4.4, @vitejs/plugin-vue 6.1.2, Tailwind CSS 4.3.5, ofetch 1.5.1을 사용한다.
- 백엔드는 Fastify 5.12.10, @playwright/test 1.66.1, OpenAI SDK 7.80.0을 사용한다. Node로 TypeScript 진입점을 실행한다.

## 렌더러 전환

모든 SFC는 일반 script setup을 사용한다. [Vite 설정](../apps/web/vite.config.ts)이 모드에 맞춰 features.vapor와 @proofkit/renderer 별칭을 함께 바꾼다. app/renderer.vapor.ts는 createVaporApp과 vue-router/experimental/vapor를, app/renderer.vdom.ts는 일반 Vue와 라우터를 사용한다. 결과물은 apps/web/dist/vapor와 dist/vdom으로 분리한다. 두 모드 모두 루프백의 Vite 개발 서버 또는 미리보기 서버에서 /api를 Fastify로 프록시한다.

1. Vapor에만 문제가 있으면 동일 RC의 VDOM으로 전환한다. 기본값을 바꾸면 이유와 검증 결과를 기록한다.
2. RC 자체가 실패하면 안정판 Vue와 호환되는 컴파일러, 라우터, 플러그인을 함께 선정한다. 실험용 import와 설정을 격리하고 VDOM 타입 검사, 빌드, Smoke 및 E2E를 다시 수행한다. 이 안정판 조합은 아직 검증하지 않았다.

## 시나리오와 실행

1. 수동 편집은 API 키 없이 동작한다. AI 요청 시 서버는 요구사항과 허용된 메타데이터를 Structured Outputs로 보내고 반환된 JSON의 구조와 의미를 검증한다. 모델은 DOM을 볼 수 없다. 초안은 사용자가 검토하고 저장하며 실행은 별도 동작이다.
2. 실행 요청은 If-Match로 검토한 버전을 전달한다. 서버는 허용된 대상과 명시적 검증 단계를 확인하고 실행 ID, 프로젝트와 시나리오의 사본, queued 상태를 저장한다. 동시에 한 건만 처리한다.
3. [Runner](../apps/server/src/runs/run.runner.ts)는 고정된 Playwright Test를 자식 프로세스로 실행한다. 새 브라우저 컨텍스트에서 허용한 8개 동작만 처리한다. 콘솔·페이지·네트워크 진단 자체는 실패 조건이 아니다.
4. Reporter가 표준 출력에 단계 이벤트를 NDJSON으로 쓴다. 서버가 순번을 부여하고 EventSource에 실행·단계·증거·종료 이벤트를 보낸다. 최근 256개 이벤트로 재생할 수 없으면 sync를 통해 REST 사본을 다시 읽는다. 브라우저 연결이 끊겨도 실행은 계속된다.
5. 최종 기록 쓰기가 실패하면 100ms와 300ms 뒤 재시도한다. 계속 실패하면 메모리에 결과를 보관하고 새 실행을 보류한다. 재시작 시 디스크의 미완료 실행은 중단으로 처리한다. 재실행은 별도 ID를 사용한다.

## 저장과 공유

```text
.proofkit/projects/<project-id>/
├── project.json
├── scenarios/<scenario-id>.json
└── runs/<run-id>/
    ├── scenario.snapshot.json
    ├── run.json
    ├── evidence.json
    ├── console.json
    ├── page-errors.json
    ├── network.json
    ├── screenshots/       # success.png 또는 failure.png
    └── trace.zip          # 실패 시 수집에 성공한 경우
```

서버는 JSON을 같은 디렉터리의 임시 파일에서 이름을 바꿔 저장한다. 증거 조회는 실행과 증거 ID로 제한한다. 보고서는 종료된 실행 사본을 대조하고 요청 시점에 생성한다. 보고서 파일은 서버에 저장하지 않는다. 증거 링크는 원래 웹 주소의 실행 화면으로 돌아간다.

연결 확인과 브라우저 실행의 허용 목록은 분리한다. 루프백 서버는 Host와 Origin을 확인한다. 테스트 계정만 사용하고 외부에 서버를 공개하지 않는다. 시나리오와 실행 사본은 평문이며 PNG와 Trace에는 화면이나 요청 정보가 남을 수 있다. 공유 전 직접 확인한다.

## v0.2 · 생성 검증과 분석 설계

Day 12의 검증 진입점은 서버의 scenarios/generation.live.ts다. 실제 또는 모의 SDK 응답을 draftFor로 검증한다. 브라우저 검증 모드에서는 generation.review.ts가 데모의 두 단계와 정확히 대조한다. API 키와 모델 환경 변수를 제거한 자식 프로세스가 Playwright를 실행한다. 두 테스트 서버는 동일한 데모 요청에만 전달받은 초안을 재생한다. 각 렌더러가 독립된 임시 프로젝트에 검토 결과를 저장하고 기존 Runner를 실행한다. 제품의 생성 API에는 재생 경로를 추가하지 않는다.

Day 15에는 실행 상세까지 연결했다. 보고서 연동은 Day 16 범위다.

- 웹의 [AnalysisPanel.vue](../apps/web/src/analysis/AnalysisPanel.vue)는 실행 ID별로 생성한다. [useAnalysis.ts](../apps/web/src/analysis/useAnalysis.ts)는 분석 목록과 설정 상태를 독립적으로 조회한다. 목록 첫 항목이 최신 정상 기록이다.
- 미리보기는 다이얼로그 안에서만 보관한다. 옵션 변경과 닫기 시 조회를 중단한다. 모델 응답은 텍스트로만 표시한다. 공유 계약으로 검증한 참조를 단계 위치 또는 증거 유형과 원본 순번으로 해석한다.

- 보고서와 분석은 [run.storage.ts](../apps/server/src/runs/run.storage.ts)의 verifiedSnapshot 함수로 동일한 실행 사본을 확인한다. 미리보기는 저장 보류 여부만 읽고 저장 재시도를 유발하지 않는다.
- 서버의 [analysis.context.ts](../apps/server/src/analysis/analysis.context.ts)는 evidence.json의 메타데이터와 허용 파일명을 확인한 뒤 Console, Page Error, Network JSON만 각각 기존 Zod 계약으로 다시 검증한다. 손상된 채널은 제외하고 원본을 보존한다.
- `step-2`는 실행 당시 두 번째 단계다. `console-3`은 그 실행의 콘솔 파일에서 세 번째 항목이다. 번호는 1부터 시작하며 중복 통합 후에도 최초 항목의 번호를 유지한다. 단계가 불명인 기록에 단계 번호를 추측해 넣지 않는다.
- 각 Fastify 인스턴스는 미리보기 저장소를 하나씩 갖는다. 만료 항목을 발급 시와 1분 간격으로 정리하며 사용 시에도 만료를 검사한다. 프로세스 종료 시 정리 타이머와 기록을 제거한다. 분석 요청에는 일회성 소비 함수가 반환한 payload만 사용한다.

```mermaid
flowchart LR
  Run["실패한 실행과 사본"] --> Filter["analysis · 허용 필드 선별과 정제"]
  Evidence["단계별 진단 발췌"] --> Filter
  Filter --> Preview["전송 내용 확인"]
  Preview -->|사용자 승인| Server["서버에서 확인 내용 재대조"]
  Server --> Model["OpenAI Structured Outputs"]
  Model --> Validate["Zod와 증거 참조 검증"]
  Validate --> History["실행별 analyses"]
  History --> UI["실패 상세와 로컬 증거"]
  History -->|선택 시| Report["분석 포함 보고서"]
```

서버의 analysis 도메인과 웹은 [공유 계약](../packages/contracts/src/analysis.ts)을 사용한다. [analysis.ts](../apps/server/src/analysis/analysis.ts)가 실행별 요청을 제어하고 [analysis.openai.ts](../apps/server/src/analysis/analysis.openai.ts)가 모델 통신을 담당한다. [analysis.storage.ts](../apps/server/src/analysis/analysis.storage.ts)는 실행 디렉터리의 `analyses/<analysis-id>.json`에 결과를 원자적으로 저장하고 조회 시 파일명과 실행 ID, 스키마를 확인한다. Runner와 SSE는 분석 완료를 기다리지 않는다. AI는 증거 경로와 실행 권한을 받지 않는다.
