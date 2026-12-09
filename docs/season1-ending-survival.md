# 시즌 1 엔딩 생존 분류표

CASE 001부터 시작해 환자가 생존하는 엔딩을 저장하면 바로 다음 번호의 증례에 접근할 수 있다. 생존은 엔딩이 묘사하는 시점의 환자 상태를 뜻한다. 집중치료실 이송, 불완전한 진단이나 후유증도 그 시점에 환자가 살아 있다면 생존으로 기록한다. CASE 003은 응급실 사람 환자의 생존으로 판단한다. CASE 010은 시즌의 마지막 증례다.

| 증례 | `SURVIVED` | `DECEASED` | `UNDETERMINED` |
| --- | --- | --- | --- |
| 001 | `A`, `A2`, `B`, `C` | `D`, `D-shock` | — |
| 002 | `A`, `B`, `C`, `D` | `D-respiratory-failure` | — |
| 003 | `both`, `bothIncomplete`, `human` | `dog`, `none` | — |
| 004 | `A`, `B`, `C`, `C-followup`, `D`, `D-missed-exposure` | `D-hypoxia` | — |
| 005 | `A`, `B`, `C` | `D` | — |
| 006 | `A`, `B`, `C`, `D` | `D-systemic-complications` | — |
| 007 | `A`, `B`, `B-recovery`, `C`, `D`, `D-alarm` | `D-arrhythmia`, `D-untreated` | — |
| 008 | `A`, `B`, `B-heart-failure`, `B-stroke`, `C`, `C-stroke` | `D` | — |
| 009 | `A`, `B`, `B-rescue`, `B-source`, `C`, `D`, `D-support` | `D-circulatory-failure` | — |
| 010 | `A`, `B`, `B-no-dialysis`, `B-rescue`, `C`, `D` | `D-electrolyte-crisis` | — |
| **합계** | **49** | **13** | **0** |

CASE 001의 `D`와 `D-shock`, CASE 005와 CASE 008의 `D`는 제작자 확정에 따라 사망으로 분류했다. CASE 003의 두 사망 ID는 이전 판정과 동일하다. CASE 007의 `D-untreated`를 포함해 실제 저장 키 기준 62개를 집계했다. [CASE 007 무처치 사망 판정](case007-untreated-ending.md) [분류 데이터](../cases/catalog.json) · [분기별 판정과 검증 경로](season1-death-endings.md)

## 저장 호환

기존 버전 1·2 저장을 불러올 수 있으며, 진행 중 체크포인트의 버전과 구조를 유지한다. 과거에 저장한 생존 ID에서 다음 증례 접근 권한을 복원한다. 이미 열었거나 플레이를 시작한 증례는 재잠금되지 않는다. 기존 데이터에 저장된 네 개의 확정 사망 ID는 새 분류로 읽으며, 당시 달성 기록과 통계는 보존한다. 사망 후의 다음 배정 판단은 기존 해금 기록도 함께 사용한다.

앞으로 추가되는 엔딩에 분류가 없으면 엔진은 `UNDETERMINED`로 처리한다. 이 상태는 새로운 증례를 해금하지 않는다. CASE 011 이후의 기존 사용자 기록은 저장에 남으며 시즌 1 화면과 패키지에는 노출되지 않는다. [공통 저장·해금 검수](../tests/case-flow.test.cjs)
