# 신규 증례 제작 매뉴얼

[빈 양식](../cases/templates/case.json)을 복사하고 [실행 가능한 예제](../cases/example/manifest.json)를 참고한다. [JSON Schema](../cases/case.schema.json) 필드를 이해하는 편집기에서 오탈자와 데이터 구조를 확인할 수 있다. 예제는 사건 목록의 **엔진 예제 → 짧은 휴식**에서 열린다.

## 작성 순서

1. `cases/<폴더>/manifest.json`을 만들고 고유한 `id`를 정한다. 첫 `revision`은 1이다. 새 콘텐츠의 비용·조건을 변경하면 숫자를 올린다. 이미 배포한 증례, 행동, 엔딩 ID는 저장 기록에 쓰인다.
2. `patient.state`에 상태 변수의 초기값을 적고 `patient.vitals`에 화면에 보여줄 변수를 연결한다. 화면 문구는 `translations.ko`에 등록하고 영문은 같은 키에 대응하게 작성한다.
3. `actions`에 문진(`history`), 검사(`test`), 처치(`treatment`), 기록(`record`)을 추가한다. 행동마다 `cost`를 정한다. `when`이 충족된 항목은 화면에서 활성 여부를 확인할 수 있다. 검사는 기본 1슬롯이며 `slots`로 묶음을 지정한다. `repeat`은 `once`, `turn`, `always` 중 하나다.
4. 검사의 `report`에서 결과 텍스트, 표, 선택적 그림과 지연 턴을 작성한다. 보고서 그림과 BGM은 증례 파일 기준의 상대 경로를 사용한다. `events`에서 이후 활력징후와 상태를 바꾼다.
5. `diagnosis`와 `endings`에 선택지, 조건, 결말과 해설을 작성한다. 엔딩 조건은 배열 순서대로 비교한다. 마지막 엔딩에는 조건 없는 기본 결말을 둔다. 정상적인 클리어 엔딩에는 `clear: true`를 지정한다. 선택지의 대안 진단과 원인 판단 근거를 `reference`에서 균형 있게 다룬다.
6. `achievements`에 엔딩이나 행동·검사 확인 조건을 적는다. `difficulty.referenceAp`를 사용하려면 먼저 가능한 최선 경로를 실행해 비용을 측정한다. 환자에게 도움이 없는 선택으로 분류하는 행동에만 `distractor: true`를 지정한다.
7. `cases/catalog.json`의 패키지에 표시용 제목과 `path`를 등록한다. 시즌 또는 DLC를 추가하려면 별도의 패키지 ID와 해당 패키지의 `cases`를 추가한다. 예제처럼 실행 페이지 경로는 `play.html?case=<id>`이다.
8. 케이스를 열고 필수 행동이 제때 열리는지, 검사 결과를 제출 전에 읽을 수 있는지, 모든 엔딩과 도전과제에 도달할 수 있는지 확인한다. 입력 경로와 예상 결과를 함께 기록한다.

## 자주 쓰는 표현

| 목표 | 데이터 |
| --- | --- |
| 문진을 거쳐 처치 개방 | `"when": {"action": "ask"}` |
| 검사 결과를 받은 뒤 사건 발생 | `"when": {"report": "panel"}` |
| 두 선행조건을 모두 충족 | `"when": {"all": [{"action": "ask"}, {"report": "panel"}]}` |
| 첫 번째 턴 종료 이후 상태 변화 | `"on": "turn-end", "when": {"turn": {"op": "eq", "value": 1}}` |
| 상태 수치 변경 | `"effects": [{"op": "add", "key": "pulse", "value": -10}]` |
| 두 턴 뒤 검사 회신 | `"report": {"text": "report.result", "delay": 2}` |
| 선택한 진단 평가 | `"when": {"answer": {"field": "guess", "is": "exertion"}}` |
| 엔딩 연계 도전과제 | `"when": {"ending": "recovered"}` |

이벤트 시점은 `start`, `turn-end`, `turn-start`, `action`, `report-ready`, `before-diagnosis`를 사용한다. 기본 이벤트는 한 번 발생한다. 매번 평가해야 하는 이벤트에 `repeat: true`를 넣는다. `trigger`로 특정 행동 ID와 결과 보고를 지정할 수 있다. `finish`를 쓰면 해당 이벤트에서 지정한 엔딩을 즉시 열 수 있다.

같은 오리진의 리소스를 사용한다. 동작이 추가로 필요한 증례는 개발자가 패키지의 `modules`에 순서대로 JS 파일을 지정하고, 해당 증례의 `extensions`에 등록 ID를 적는다. 기존 이벤트와 상태 변수를 조합하는 일반적인 증례는 JSON 파일과 리소스로 작성할 수 있다.

## 로컬 확인

저장소 루트에서 다음과 같이 정적 서버를 실행한다.

```sh
python3 -m http.server 3000
```

브라우저에서 `http://localhost:3000/`을 연다. 터미널을 사용하는 경우 데이터 검증 명령으로 기본 양식과 예제의 문법 및 참조를 점검할 수 있다.

```sh
node --test tests/core.test.cjs
node tests/validate-case.cjs cases/example/manifest.json
```
