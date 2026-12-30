# Proofkit 릴리스 기록

## v0.2.0 개발 중

실제 생성과 실패 분석을 각각 확인한 뒤 출시 여부를 판정한다. 실제 OpenAI 호출은 보류 중이다. Day 15까지 분석 승인, 근거 탐색, 재분석 및 기록 복구를 모의 응답으로 검증했다. 두 렌더러의 개발·빌드 검사는 통과했다. 분석 포함 보고서는 Day 16 범위다. 실제 모델의 스키마 호환성과 분석 품질은 미확인이다. [검증 진행 기록](PROGRESS.md)을 참고한다.

## v0.1.0 게시 완료

2026-12-24 KST 기준 **조건부 릴리스 가능**. macOS Apple Silicon에서 직접 작성한 시나리오를 실행하고 결과를 공유하는 로컬 용도로 검증했다. 이 범위에서 확인된 미해결 P0 결함은 없다. 실제 OpenAI 응답 검증은 남아 있다. 2026-12-25 KST에 커밋 `0e150dd`로 [v0.1.0을 게시](https://github.com/wookjjin/proofkit/releases/tag/v0.1.0)하고 실호출 미검증을 명시했다. 아래는 해당 버전의 게시 전 검증 기록이다.

[빠른 시작](../README.md#빠른-시작) · [데모 영상](assets/proofkit-demo.mp4) · [변경 이력](../CHANGELOG.md) · [설계 결정](DECISIONS.md)

## 설치 재현

1. Node.js 26.14.0과 pnpm 12.29.0을 사용했다. be02a07의 Git 추적 파일만 임시 경로로 내보내고 빈 pnpm 저장소로 `pnpm install --frozen-lockfile --store-dir <임시 경로>`를 실행했다. 277개 패키지를 새로 받았다. 잠금 파일은 원본과 일치했다.
2. 별도의 PLAYWRIGHT_BROWSERS_PATH를 지정하고 `pnpm --dir apps/server exec playwright install chromium`을 실행했다. Playwright 1.66.1과 Chromium 빌드 1260을 사용했다. 별도 경로를 지정했다면 서버와 테스트에도 같은 값을 전달해야 한다.
3. .env 없이 README의 두 허용 목록을 지정해 데모, Fastify, 웹을 실행했다. 연결 확인에서 HTTP 200을 받고 직접 작성한 제목 확인 시나리오가 통과했다.
4. 최종 코드를 두 번째 독립 경로에 복사하고 첫 설치의 저장소로 `pnpm install --offline --frozen-lockfile --store-dir <같은 경로>`를 실행했다. 277개 모두 재사용했다. vue-router의 skills 승인 대기 항목은 활성화하지 않았다.

## 최종 회귀 결과

`pnpm verify:release`가 종료 코드 0으로 완료됐다. 아래 테스트는 총 96건이며 실 OpenAI 검증은 포함하지 않는다.

| 실행한 pnpm 명령 | 결과 |
| --- | --- |
| typecheck, lint, verify:renderers | 통과 |
| build:vapor, build:vdom | 두 빌드 통과 |
| test | 41건 통과 |
| test:spike, test:runner | 1건, 2건 통과 |
| test:smoke, test:smoke:build | 각각 2건 통과 |
| test:e2e, test:e2e:build | 각각 24건 통과. 개발과 빌드 각각 Vapor 12건, VDOM 12건 |

## 데모와 검증 근거

- [영상](assets/proofkit-demo.mp4)은 2분 9초, 한국어 자막이 있는 무음 MP4다. 실제 Chromium 녹화에 다운로드한 ZIP을 로컬 Trace Viewer로 연 화면을 삽입했다. 로그인 예제는 [테스트용 JSON](../examples/demo-app/scenarios)을 사용했다.
- 00:00 프로젝트 연결과 직접 작성, 00:31 정상 로그인, 00:44 잘못된 비밀번호 안내 검증, 00:53 없는 버튼 실패, 01:20 Trace, 01:26 이력과 재실행, 01:48 보고서 다운로드와 증거 링크 복귀를 보여 준다.
- 없는 버튼을 클릭하다 10초 후 실패했다. 후속 단계는 건너뛰었고 새 ID로 재실행해 같은 실패를 확인했다. 내려받은 ZIP의 무결성을 확인했다. Fastify 재시작 후 두 빌드에서 [성공 3건과 실패 2건](assets/run-history.png)을 복원했다.
- 두 렌더러의 프로젝트 목록과 상세, 편집기, AI 설정 안내, 성공과 실패, 이력, 증거 뷰어, HTML 보고서에서 375·768·1280·1440px 너비로 가로 넘침을 검사했다. 총 72개 조합에서 넘침이 없었고 Esc로 증거 창을 닫은 후 포커스가 복귀했다.
- [통합 데모 테스트](../apps/web/tests/reports.spec.ts)는 시나리오 삭제 후의 내보내기도 확인한다. [이벤트 테스트](../apps/web/tests/run-events.spec.ts)는 재접속 후 SSE 순번과 REST 결과를 대조한다.

## 미완료 항목과 제약

- **실제 AI 호출** — OPENAI_API_KEY와 OPENAI_MODEL이 없어 `pnpm test:ai:live`는 SKIP과 종료 코드 2를 반환했다. SDK 모의 응답과 키 없는 수동 경로를 검증했다. 두 값을 서버에 설정한 뒤 별도 명령으로 실제 초안을 검증하고 UI에서 검토·수정·저장·실행까지 확인해야 실연동 검증이 끝난다. 모델 호출에는 비용이 발생할 수 있다.
- **검증 범위** — Chromium과 macOS Apple Silicon에서 확인했다. 다른 OS, 다른 브라우저, 안정판 Vue 전환은 미검증이다. 두 모드는 같은 Vue RC를 사용한다.
- **운영 범위** — 허가된 로컬·개발·스테이징 앱에 한해 한 번에 한 시나리오를 실행한다. 공개 호스팅과 다중 사용자를 지원하지 않는다. 디스크 장애로 결과가 저장 보류되면 서버를 종료하기 전에 복구해야 한다.
- **공유** — 로컬 JSON에는 입력값이 평문으로 남는다. 자유 입력, PNG와 Trace는 직접 검토한다. Trace는 실패 시 수집하며 DOM 스냅샷, 소스와 화면 녹화는 제외한다. 보고서의 증거 링크에는 원래 웹 주소와 로컬 데이터가 필요하다.

## 후속 릴리스

게시 전 환경 파일, 로컬 데이터와 원본 증거가 포함되지 않았는지 확인한다. 커밋, 푸시, 태그, GitHub Release 게시는 별도 승인 후 진행한다.
