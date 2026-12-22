# Proofkit

Proofkit은 브라우저 테스트를 작성하고 Chromium에서 실행하는 로컬 개발 도구입니다. 요구사항으로 AI 초안을 만들거나 테스트 단계를 직접 작성하고, 저장할 JSON을 검토한 뒤 직접 실행합니다. 실패한 단계와 소요 시간, 화면과 진단 기록을 확인하고 같은 시나리오를 다시 실행해 이전 결과와 비교할 수 있습니다.

**수동 시나리오 작성과 실행에는 API 키가 필요 없습니다.** 실시간 이벤트, 실행 이력 화면과 보고서 내보내기는 [후속 개발 범위](docs/ROADMAP.md)입니다.

## 빠른 시작

macOS Apple Silicon에서 Node.js `26.14.0`과 pnpm `12.29.0`으로 검증했습니다. 아래 명령은 저장소 루트에서 실행합니다.

### 1. 의존성과 Chromium 설치

```sh
pnpm install --frozen-lockfile
pnpm --dir apps/server exec playwright install chromium
```

실행 환경만 먼저 확인하려면 `pnpm test:runner`를 실행하세요. 테스트가 임시 저장소와 로컬 데모 서버를 준비하고, 실제 Chromium으로 로그인 성공과 실패 판정을 확인합니다.

### 2. 데모 앱과 Proofkit 실행

터미널 세 개를 열고 각 명령을 실행한 상태로 둡니다. 환경 변수 예시는 zsh와 bash 기준입니다.

**터미널 1 · [로그인 데모](http://127.0.0.1:3900)**

```sh
pnpm dev:demo
```

**터미널 2 · [Fastify 서버](http://127.0.0.1:3100/health)**

```sh
PROOFKIT_CHECK_ORIGINS=http://127.0.0.1:3900 \
PROOFKIT_RUN_ORIGINS=http://127.0.0.1:3900 \
pnpm dev:server
```

**터미널 3 · [Proofkit 웹](http://127.0.0.1:5173/projects)**

```sh
pnpm dev
```

### 3. 첫 테스트 실행

1. [프로젝트 목록](http://127.0.0.1:5173/projects)에서 **새 프로젝트**를 선택합니다. 이름은 `Proofkit Demo`, 기본 URL은 `http://127.0.0.1:3900`으로 입력합니다.
2. **프로젝트 생성** 후 상세 화면에서 **연결 확인**을 누릅니다. 데모가 실행 중이면 HTTP 200이 표시됩니다.
3. **새 시나리오**를 선택하고 이름에 `데모 페이지 확인`을 입력합니다. **단계 추가**를 눌러 아래 두 단계를 순서대로 만듭니다.

   | 순서 | 동작 | 입력할 값 |
   | --- | --- | --- |
   | 1 | 페이지 이동 (`navigate`) | 이동 URL에 `/` 입력 |
   | 2 | 요소 표시 검증 (`expectVisible`) | 요소 찾기에서 역할(`role`) 선택, 역할에 `heading`, 접근 가능한 이름에 `Proofkit Demo` 입력 |

4. **검토 및 저장**에서 [예시 JSON](examples/demo-app/scenario.json)과 단계를 비교하고 **저장**을 누릅니다.
5. 시나리오 상세 화면에서 **실행**을 누릅니다. 두 단계가 모두 성공하면 데모 페이지에서 제목을 확인한 것입니다.

실패 결과도 확인하려면 두 번째 단계의 **접근 가능한 이름**을 `없는 제목`으로 바꿔 저장하고 실행하세요. 제한 시간이 지나면 두 번째 단계가 실패합니다. 결과 화면에서 **다시 실행**을 누르면 이전 기록을 유지하고 새 실행 ID를 발급합니다.

## 요구사항에서 AI 초안 만들기

저장소 루트의 `.env` 또는 API 서버 환경에 `OPENAI_API_KEY`와 `OPENAI_MODEL`을 설정하고 `pnpm dev:server`를 다시 시작하세요. 모델은 Responses API의 Structured Outputs를 지원해야 합니다. 두 값 중 하나라도 없으면 **AI로 생성** 화면에서 직접 작성으로 이동할 수 있습니다. 키는 서버에서만 사용하며 `VITE_` 접두사를 붙이지 않습니다.

1. 프로젝트에서 **AI로 생성**을 열고 “/login에서 로그인 버튼이 보이는지 확인한다”처럼 경로와 기대 결과를 적습니다. 필요하면 **요소 힌트 추가**에서 요소 설명과 역할, 접근 가능한 이름 등을 지정합니다.
2. **초안 생성**을 누르면 요구사항(최대 4,000자), 힌트(최대 20개), 기본 URL의 경로가 OpenAI로 전송됩니다. 개인정보와 비밀값은 제외하세요. 서버는 일부 키와 비밀번호 패턴만 감지합니다.
3. AI는 실제 화면을 볼 수 없습니다. 최대 30단계의 초안에서 URL, 요소, 동작과 검증 내용을 확인하세요. `<TEST_EMAIL>`, `<TEST_PASSWORD>`, `<TEST_VALUE>`는 로컬 편집기에서 테스트용 값으로 바꿉니다. 임시 입력값이 남으면 초안 저장만 가능합니다.
4. **검토 및 저장**에서 내용을 확인하고 **저장**을 누릅니다. 실제 브라우저를 열려면 저장된 시나리오에서 **실행**을 따로 누르세요. 실행 대상 설정은 수동 시나리오와 같습니다.

일반 테스트는 SDK의 HTTP 응답을 모의 처리하고 실행에는 실제 Chromium을 사용합니다. `pnpm test:ai:live`는 설정된 모델에 데모 요구사항을 한 번 전송해 생성 결과를 검사합니다. 비용이 발생할 수 있으며 저장이나 실행은 하지 않습니다. 설정이 없으면 `SKIP`과 종료 코드 2를 반환합니다.

## 시나리오 작성과 결과 해석

시나리오 하나에 최대 200단계를 넣을 수 있습니다. 검증 단계가 없어도 초안으로 저장할 수 있으며, 실행하려면 `expectVisible`, `expectText`, `expectUrl` 중 하나 이상이 필요합니다.

| 동작 | 동작 방식 |
| --- | --- |
| `navigate` | 프로젝트 기본 URL을 기준으로 상대 경로나 허용된 절대 URL로 이동합니다. |
| `click`, `fill`, `selectOption`, `check` | 요소를 클릭하거나 값을 입력하고, 옵션을 값으로 선택하거나 체크박스를 선택합니다. |
| `expectVisible` | 대상 요소가 화면에 보이는지 확인합니다. |
| `expectText` | 공백과 줄바꿈을 정규화한 뒤 전체 텍스트를 비교합니다. |
| `expectUrl` | 예상 주소를 기본 URL 기준으로 해석한 뒤 현재 URL과 비교합니다. |

요소는 `role`, `label`, `placeholder`, `text`, `testId`, `css`로 찾습니다. 대상이 하나만 일치하도록 지정하세요. 첫 실패에서 실행을 멈추고 이후 단계는 **건너뜀**으로 표시합니다.

다음 파일은 편집기에서 같은 단계를 작성할 때 참고할 수 있는 예시입니다.

| 데모 시나리오 | 예상 결과 |
| --- | --- |
| [로그인 성공](examples/demo-app/scenarios/login-success.json) | 9단계를 거쳐 대시보드 주소와 제목을 확인하면 성공합니다. |
| [잘못된 비밀번호 안내](examples/demo-app/scenarios/login-invalid.json) | 로그인에 실패하고 예상한 오류 문구가 표시되면 테스트는 성공합니다. |
| [없는 버튼 클릭](examples/demo-app/scenarios/missing-locator.json) | 클릭 단계에서 시간이 초과되고 마지막 URL 검증은 건너뜁니다. |

실행 결과는 시나리오에 작성한 동작과 검증 범위에만 적용됩니다. 콘솔이나 네트워크 경고만으로 실패를 판정하지 않습니다.

## 실행 증거 확인하기

실행 결과 화면의 **실행 증거**에서 화면 이미지와 진단 기록을 열 수 있습니다. 다시 실행하면 별도의 실행 ID로 저장되며 기존 증거는 유지됩니다.

| 증거 | 확인할 내용 |
| --- | --- |
| 성공 화면 또는 실패 화면 | 마지막 단계가 끝나거나 실패한 시점의 전체 페이지 PNG입니다. 브라우저가 종료되면 캡처하지 못할 수 있습니다. |
| 콘솔 | 브라우저가 출력한 경고와 오류입니다. |
| 페이지 오류 | 페이지에서 처리하지 않은 JavaScript 예외입니다. |
| 네트워크 | 연결 실패 등으로 응답을 받지 못한 요청과 HTTP 4xx·5xx 응답을 구분합니다. |
| Playwright Trace | 실패 시에만 보존합니다. 다운로드한 ZIP에서 동작 순서와 소요 시간, 실패한 요소를 확인할 수 있습니다. |

데모에서 첫 단계로 `/diagnostics`를 열고 다음 단계에서 텍스트 `진단 완료`의 표시 여부를 검증해 보세요. 이 페이지는 의도적으로 콘솔 오류, 페이지 예외, HTTP 404·500과 연결 실패를 만듭니다. 검증은 성공합니다. 기대 문구를 `없는 결과`로 바꾸고 다시 실행하면 실패 화면과 Trace를 확인할 수 있습니다.

다운로드한 파일의 경로를 지정해 로컬 Trace Viewer를 엽니다.

```bash
pnpm --dir apps/server exec playwright show-trace "$HOME/Downloads/trace.zip"
```

**증거 파일은 테스트 전용 환경에서만 수집하세요.** PNG는 입력 영역을 가리고 Trace는 DOM 스냅샷과 소스, 연속 화면 녹화를 끕니다. 화면의 다른 텍스트와 Trace의 동작 인자, URL, 콘솔 출력에는 민감한 값이 남을 수 있습니다. 외부에 공유하기 전에 직접 확인하세요.

진단 JSON은 요청·응답 본문과 헤더를 저장하지 않습니다. URL 쿼리와 해시를 제거하고 알려진 입력값과 일부 인증 정보를 가립니다. 각 기록 종류별로 최대 200건을 저장하며 초과 건수는 별도로 표시합니다. 일부 파일을 저장하지 못해도 기존 테스트 판정은 유지합니다. 증거 수집을 도입하기 전의 실행은 증거가 없는 상태로 표시됩니다.

## 내 앱 연결하기

본인이 관리하거나 테스트 권한을 받은 로컬·개발·스테이징 앱에만 사용하세요. Proofkit 서버는 로컬에서 실행하고 외부에 공개하지 마세요.

| 서버 환경 변수 | 용도 |
| --- | --- |
| `PROOFKIT_CHECK_ORIGINS` | **연결 확인**에서 기본 URL로 HEAD 요청을 보낼 수 있는 대상입니다. 리다이렉트는 따라가지 않습니다. |
| `PROOFKIT_RUN_ORIGINS` | Chromium이 접근할 수 있는 대상입니다. 프로젝트의 기본 Origin과 추가 허용 Origin을 모두 등록해야 합니다. |

두 목록은 기본적으로 비어 있습니다. [환경 변수 예시](.env.example)를 참고해 서버 시작 명령에 직접 지정하세요. 값을 바꾸면 API 서버를 다시 시작합니다.

- Origin은 프로토콜, 호스트, 포트까지 적고 경로와 끝의 `/`는 제외합니다. 여러 개는 쉼표로 구분합니다.
- `http://localhost:3900`과 `http://127.0.0.1:3900`은 서로 다른 Origin입니다.
- 앱이 다른 Origin의 리소스를 사용한다면 프로젝트의 **고급 설정 → 추가 허용 Origin**과 서버의 `PROOFKIT_RUN_ORIGINS` 양쪽에 등록합니다.

### 실행과 데이터 보관

**테스트 전용 계정과 입력값을 사용하세요.** 미리보기에서 가린 값도 시나리오 파일과 실행 시점의 사본에 평문으로 저장됩니다. 저장소 루트의 `.proofkit/`은 Git에서 제외됩니다.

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

한 번에 한 시나리오만 실행합니다. 단계별 기본 제한은 10초이며 전체 실행은 최대 5분입니다. 결과 화면은 약 1초마다 서버에 상태를 요청합니다. 화면을 닫아도 실행은 계속되며 `/runs/<run-id>`에서 결과를 다시 볼 수 있습니다.

### 문제가 생겼을 때

| 증상 | 확인할 내용 |
| --- | --- |
| API 서버에 연결할 수 없음 | [Health 응답](http://127.0.0.1:3100/health)이 `{"status":"ok"}`인지 확인합니다. |
| 연결 확인은 되지만 실행이 거부됨 (`403`) | 두 환경 변수는 독립적입니다. 서버의 실행 허용 목록과 프로젝트에 저장한 Origin을 비교합니다. |
| 다른 실행이 진행 중임 (`409`) | 현재 실행이 끝난 뒤 다시 요청합니다. 추가 요청은 대기열에 쌓이지 않습니다. |
| 시나리오 버전이 달라짐 (`412`) | 최신 시나리오를 다시 열고 변경된 단계를 검토한 뒤 실행합니다. |
| 프로젝트 삭제가 거부됨 | 하위 시나리오와 실행 기록을 확인합니다. 기존 기록을 보호하기 위해 연쇄 삭제를 막습니다. |

## 개발과 검증

pnpm 워크스페이스에서 [웹](apps/web)은 Vue 3.6 RC, Vite, Vue Router, Tailwind CSS 4, ofetch를 사용합니다. [서버](apps/server)는 Fastify로 API를 제공하고 OpenAI SDK로 초안을 생성하며 Playwright Test로 실행을 관리합니다. 두 앱이 사용하는 Zod 스키마와 타입은 [공유 계약](packages/contracts/src)에 있습니다.

기본 렌더러는 Pure Vapor입니다. 같은 Vue 컴포넌트를 VDOM으로 실행하려면 `pnpm dev:vdom`을 사용하세요. [Playground](http://127.0.0.1:5173/playground)에서 렌더러별 동작을 확인할 수 있습니다.

```sh
# 타입, 린트, 단위 테스트
pnpm typecheck
pnpm lint
pnpm test

# 실제 Chromium 실행과 예외 처리
pnpm test:runner

# 두 렌더러의 컴파일 결과와 개발 서버 검증
pnpm verify:renderers
pnpm test:smoke
pnpm test:e2e

# Preview 테스트 전에 두 모드를 모두 빌드합니다.
pnpm build:vapor
pnpm build:vdom
pnpm test:smoke:build
pnpm test:e2e:build
```

[개발 진행 상황과 검증 기록](docs/PROGRESS.md) · [설계 결정](docs/DECISIONS.md) · [제품 명세](docs/SPEC.md) · [아키텍처](docs/ARCHITECTURE.md) · [로드맵](docs/ROADMAP.md) · [개발 지침](AGENTS.md)
