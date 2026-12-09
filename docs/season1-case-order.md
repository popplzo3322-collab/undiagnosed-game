# 시즌 1 증례 배열과 진료 이동

시즌 1 목록은 Case 001부터 Case 010까지 번호순으로 표시한다. 기존 난이도 분류는 카드에 별도로 표시한다. Case 004·006·007은 입문, 나머지 7개는 일반 난이도다. 진료 종료 화면의 다음 증례 링크와 신규 환자 배정 후보는 같은 카탈로그 순서를 사용한다. 마지막 Case 010에는 다음 증례 링크나 배정 후보가 없다.

## 해금 조건과 기존 기록

신규 플레이어는 CASE 001에서 시작하며 환자 생존이 확인된 엔딩을 저장하면 다음 번호의 증례가 열린다. `engine/case-flow.js`는 순서와 해금 정책을 카탈로그에서 읽어 증례 선택, 진료 시작, 다음 증례 이동, EMR 배정에 적용한다. [62개 엔딩의 생존 분류표와 기존 저장 호환](season1-ending-survival.md)

증례별 제목·설명·난이도·숫자 순서·공개 여부는 `cases/catalog.json`에서 관리한다. CASE 001~010의 배포용 썸네일은 증례 ID별 `thumbnail`과 `thumbnailLarge`에 연결한다. 순서를 변경해도 이미지는 해당 증례에 붙는다. [시즌 1 썸네일 및 원본 관리](season1-thumbnails.md)

## 웹과 Windows 검수 패키지

```sh
node scripts/stage-season1.cjs /tmp/undiagnosed-season-1
python3 -m http.server 3000 --directory /tmp/undiagnosed-season-1
npm ci --prefix desktop
npm --prefix desktop run package:win:season1
```

웹 빌드는 새 디렉터리에 생성한다. 웹 검수 ZIP에는 `START-HERE.txt`가 포함된다. 압축을 푼 웹 파일은 로컬 HTTP 서버 또는 HTTPS 미리보기에서 열어야 브라우저가 증례 목록 JSON을 읽을 수 있다. Windows 실행 폴더는 `desktop/dist/season-1/Misdiagnosed-win32-x64/`다. 두 빌드 모두 Case 011~020의 HTML과 케이스 스크립트, 시즌 2 참고서 및 튜토리얼을 포함하지 않는다. 원본 저장소와 전체 증례 QA 빌드는 기존 20개 증례의 개발 파일을 유지한다.

```sh
node --test tests/core.test.cjs tests/case-flow.test.cjs
CASE_TARGET=http://127.0.0.1:3100 CASE_RELEASE_TARGET=http://127.0.0.1:3101 node tests/browser-season-flow.cjs
npm --prefix desktop run test:desktop -- --all-routes
node desktop/test/windows-package.cjs --season-1
```

브라우저 테스트는 소스와 빌드의 로컬 서버 주소를 받는다. `CASE_WEBKIT=1`을 설정하면 아이폰 화면 크기 검수에 Playwright WebKit을 사용한다. Windows 테스트는 패키지 안의 EXE를 실행한다. 첫 환자 배정, 사망 후 재도전, 팝업 재표시 방지는 출시용 해금 정책과 기존 진료 경로를 사용해 검증한다.
