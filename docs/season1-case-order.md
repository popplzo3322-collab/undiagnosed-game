# 시즌 1 증례 배열과 진료 이동

시즌 1 목록은 Case 001부터 Case 010까지 번호순으로 표시한다. 기존 난이도 분류는 카드에 별도로 표시한다. Case 004·006·007은 입문, 나머지 7개는 일반 난이도다. 진료 종료 화면의 다음 증례 링크와 신규 환자 배정 후보는 같은 카탈로그 순서를 사용한다. 마지막 Case 010에는 다음 증례 링크나 배정 후보가 없다.

## 해금 조건과 기존 기록

검토 기준 `2d0f042`에는 증례 단위의 해금 판정이나 저장 필드가 없다. 기존 증례 선택 화면의 시즌 1 증례는 모두 선택 가능했다. 첨부 기획안의 해금 조건은 미확정이므로 이번 빌드에서도 시즌 1의 기존 접근 상태를 유지한다. 진료가 저장되면 다음 증례 링크를 표시한다. EMR 팝업은 다음 증례가 같은 완료 처리에서 처음 진료 가능 상태가 될 때만 표시하는 공통 흐름으로 연결했다. 현재 빌드에는 새로 해금될 증례가 없으므로 자동 팝업은 표시되지 않는다.

`engine/case-flow.js`의 `createSequence`는 이후 승인된 해금 조건을 순서와 독립적으로 적용할 수 있다. 앞선 증례의 엔딩·점수 조건을 새로 만들지 않았다. 진행 중 진료, 완료·엔딩·성취 기록과 기존 저장 버전은 수정 없이 읽는다. 알려진 미공개 시즌의 기록은 저장에 보존되며 시즌 1의 목록과 기록 화면에는 표시되지 않는다.

증례별 제목·설명·난이도·숫자 순서·공개 여부는 `cases/catalog.json`에서 관리한다. 승인된 썸네일을 받으면 각 증례 ID의 `thumbnail`에 경로를 연결한다. 순서를 변경해도 이미지는 해당 증례에 붙는다. Case 001~010 최종 승인 원본은 검토 파일에 없었다. 이 변경은 원본을 받는 즉시 연결할 수 있는 경로를 제공한다.

## 웹과 Windows 검수 패키지

```sh
node scripts/stage-season1.cjs /tmp/undiagnosed-season-1
python3 -m http.server 3000 --directory /tmp/undiagnosed-season-1
npm ci --prefix desktop
npm --prefix desktop run package:win:season1
```

웹 빌드는 새 디렉터리에 생성한다. Windows 실행 폴더는 `desktop/dist/season-1/Misdiagnosed-win32-x64/`다. 두 빌드 모두 Case 011~020의 HTML과 케이스 스크립트, 시즌 2 참고서 및 튜토리얼을 포함하지 않는다. 원본 저장소와 전체 증례 QA 빌드는 기존 20개 증례의 개발 파일을 유지한다.

```sh
node --test tests/core.test.cjs tests/case-flow.test.cjs
CASE_TARGET=http://127.0.0.1:3100 CASE_RELEASE_TARGET=http://127.0.0.1:3101 node tests/browser-season-flow.cjs
npm --prefix desktop run test:desktop -- --all-routes
node desktop/test/windows-package.cjs --season-1
```

브라우저 테스트는 소스와 빌드의 로컬 서버 주소를 받는다. Windows 테스트는 패키지 안의 EXE를 실행한다. 활성화되지 않은 해금 정책은 테스트에서만 주입해, 실제로 처음 열리는 경우의 팝업과 재표시 방지를 검증한다.
