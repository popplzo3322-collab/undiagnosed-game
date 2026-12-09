# Misdiagnosed Windows PC 테스트 빌드와 Steam 준비

## 실행

대상은 Windows 10/11 64비트다. `Misdiagnosed-Windows-x64.zip`을 풀고 `Misdiagnosed-win32-x64\Misdiagnosed.exe`를 실행한다. EXE와 같은 폴더의 DLL, 로케일 및 `resources/app.asar`를 함께 유지한다. 설치 프로그램과 별도 브라우저 없이 실행되며, 20개 증례와 JSON 예제는 모두 패키지에 들어 있다. 이 테스트 빌드는 서명되지 않았다.

- **화면** 메뉴에서 창 크기를 선택한다. 제공하는 크기는 1024×768부터 2560×1440까지다. 작은 화면에서는 작업 영역 안으로 창 크기가 제한되며 기존 반응형 레이아웃이 적용된다.
- `F11` 또는 `Alt+Enter`로 전체 화면을 전환한다. `Ctrl+=`, `Ctrl+-`, `Ctrl+0`으로 UI를 확대·축소하거나 기본 크기로 돌린다.
- 기존 음향 설정에서 BGM과 효과음의 볼륨을 각각 조절한다. 시작 화면과 파인트리힐 스튜디오 로고는 웹판과 같은 자산을 사용한다.

## 저장 및 복구

기본 저장 경로는 `%APPDATA%\Misdiagnosed\saves`다. 실행 폴더를 옮기거나 빌드를 교체해도 같은 Windows 프로필에서 이어할 수 있다.

| 파일 | 용도 |
| --- | --- |
| `progress.json` | 진행 중 세션, 발견한 엔딩, 성취, 집계 및 음향·언어 설정 |
| `progress.backup.json` | 공통 엔진이 확인하는 로컬 복구 사본 |
| `progress.before-restore.json` | 메뉴에서 백업을 가져오기 직전에 보관한 직전 기록 |

게임 메뉴에서 **진행 기록 백업 내보내기**를 선택하면 다른 폴더에 JSON 파일을 저장할 수 있다. **백업에서 진행 기록 복구**에서 파일을 선택하고 복구를 확인하면 게임이 시작 화면으로 돌아간다. 버전 1 저장은 공통 엔진의 마이그레이션으로 읽힌다. 현재보다 새로운 저장 버전은 보호된다. 예전 웹판 기록을 옮길 경우 브라우저의 `misdiagnosed.progress` JSON이 유효한 버전이라면 같은 복구 기능으로 가져올 수 있다.

## 실행 환경과 보안 범위

`desktop/`은 Electron 창, 로컬 프로토콜, 저장 어댑터와 Windows 패키징만 담당한다. 빌드는 저장소의 HTML·CSS·JS·JSON·음향·로고를 읽어 배포용 ASAR에 넣는다. 웹과 PC의 진단 판정, AP 비용, 검사 대기, 엔딩, 도전과제, 저장 데이터 형식은 같은 소스에서 유지한다.

- 게임 리소스는 `misdiagnosed://game/` 로컬 오리진에서 제공하며 HTTP 서버를 띄우지 않는다. 외부 탐색, 팝업, 다운로드, 권한 요청 및 외부 리소스 요청을 차단한다. 예제 BGM의 바이트 범위 요청은 로컬 파일에서 처리한다.
- 렌더러는 샌드박스와 컨텍스트 격리를 사용하며 Node API 접근을 끈다. 저장 IPC는 게임 창의 메인 프레임과 두 진행 키로 제한한다. 내보내기·가져오기는 네이티브 메뉴와 파일 대화 상자가 담당한다.
- 기존 인라인 버튼 핸들러를 허용한다. HTML 안의 인라인 스크립트는 본문 해시로 제한하고 외부 및 임의 인라인 스크립트 로딩은 CSP로 제한한다.
- 배포 EXE에서 Run-as-Node와 Node 옵션·검사기 환경 진입을 끄고, ASAR 전용 로딩과 Windows ASAR 무결성 검증을 켠다. 추후 서명을 도입할 때는 리소스와 퓨즈가 완성된 최종 EXE에 서명한다.

## Electron과 Tauri 비교

| 항목 | Electron | Tauri 2 |
| --- | --- | --- |
| 렌더링 환경 | 지정한 Chromium과 Web Audio를 함께 배포한다. 버전이 고정되어 오프라인 재현과 기존 테스트 활용이 쉽다. | Windows의 WebView2를 사용한다. 시스템에 런타임이 없는 PC에서 완전 오프라인 설치를 제공하려면 오프라인 설치 또는 Fixed Version 배포를 설계해야 한다. |
| 크기와 런타임 | Chromium 포함으로 다운로드와 디스크 사용량이 크다. | 설치된 WebView2를 공유하면 앱 자체 크기를 줄일 수 있다. 오프라인 런타임을 함께 제공하면 배포 크기가 늘어난다. |
| 네이티브 개발 | 현재 JS 스택에서 창, IPC, 테스트와 빌드 스크립트를 함께 관리한다. | Rust 빌드 도구와 권한 설정, WebView2별 회귀 검수가 추가된다. |
| 선택 | 고정 브라우저 엔진, 기존 Playwright 경로 활용, 압축 해제 후 오프라인 실행을 우선해 Electron을 선택했다. | 패키지 용량이 출시 요건이 되면 Windows WebView2 배포 방식과 함께 다시 평가한다. |

## 빌드 및 검수

Node.js 22.12 이상을 사용한다. CI는 Node.js 24를 사용한다. 패키지 의존성과 Electron 다운로드는 최초 **빌드**에 인터넷이 필요하다. 만들어진 게임은 오프라인에서 시작하고 플레이할 수 있다.

```sh
npm ci --prefix desktop
node desktop/node_modules/electron/install.js
npm --prefix desktop start
node --test tests/core.test.cjs
npm --prefix desktop test
npm --prefix desktop run test:desktop -- --all-routes
npm --prefix desktop run package:win
```

`desktop/dist/Misdiagnosed-win32-x64/` 전체가 배포 입력이다. Windows에서 패키징된 실행 파일의 직접 기동을 검사하려면 `node desktop/test/windows-package.cjs`를 실행한다. 이 테스트는 임시 디버깅 포트로 로컬 게임 창이 열리고 묶인 증례 경로가 제공되는지 확인한다. Windows PC 개발 브랜치의 GitHub Actions는 같은 빌드와 검증을 실행하고 테스트 ZIP을 생성한다.

## Steam 배포 준비

1. 배포할 커밋에서 잠금 파일을 기준으로 빌드한 뒤 Windows x64의 경로, 저장 재개, UI 배율과 전체 화면, 음향을 고정된 테스트 목록으로 검수한다.
2. SteamPipe Windows depot의 `ContentRoot`를 `desktop/dist/Misdiagnosed-win32-x64/`로 설정한다. depot에는 ZIP을 넣는 대신 압축을 푼 앱 폴더의 내용을 넣는다. 실행 항목은 depot 루트의 `Misdiagnosed.exe`를 대상으로 설정한다.
3. 출시 승인 이후 Steamworks 어댑터에서 `desktop/platform.cjs`의 `syncAchievements([{ caseId, id }])`에 기존 10개 성취의 Steam API 이름을 연결한다. 런타임 초기화 후 Steam 사용자 통계를 가져와 이미 서버에 기록된 성취와 로컬 성취를 합친다. 성취 API 호출은 로컬 저장 이후에 하며 연결이 돌아오면 전체 ID 집합을 재동기화한다.
4. Steam Cloud의 초기 선택지는 Auto-Cloud다. Windows의 `WinAppDataRoaming` 아래 `Misdiagnosed/saves/progress.json`를 동기화 대상으로 삼고 자동 백업과 복구 직전 사본은 PC에 보관한다. 실제 연동 때에는 오프라인 후 동기화, 두 PC가 각각 플레이한 뒤의 충돌과 이전 버전 롤백을 검수한다.

이 빌드에는 Steamworks 모듈, App ID, Steam 인증·업로드 설정이 포함되어 있지 않다. PC 전용 변경은 별도 개발 브랜치에 유지한다.

[Electron 보안 가이드](https://www.electronjs.org/docs/latest/tutorial/security) · [Tauri의 Windows WebView2 배포 옵션](https://v2.tauri.app/distribute/windows-installer/#webview2-installation-options) · [SteamPipe 빌드 업로드](https://partner.steamgames.com/doc/sdk/uploading) · [Steam Auto-Cloud](https://partner.steamgames.com/doc/features/cloud)
