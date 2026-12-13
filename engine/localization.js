(function (root) {
  "use strict";

  const messages = {
    ko: {
      cases: "전체 사건 목록", progress: "플레이 기록", restart: "처음부터", next: "다음 턴 →",
      nextCase: "다음 증례", caseLocked: "미해금",
      casePrerequisite: "이 증례는 잠겨 있습니다. 앞선 증례에서 환자가 생존하는 엔딩에 도달해 주세요.",
      survivalRequired: "환자가 생존하는 엔딩에 도달해야 다음 증례를 진행할 수 있습니다.",
      survivalUnconfirmed: "이 엔딩에서는 환자의 생존 여부가 확인되지 않아 다음 증례가 열리지 않았습니다.",
      caseRetry: "다시 도전하기", emrAssignment: "신규 환자 배정 알림",
      emrAvailable: "배정 상태 · 진료 가능", emrLater: "나중에 확인", emrOpen: "진료 기록 열기 →",
      finalChart: "최종 진료 기록", patientDied: "환자는 끝내 회복하지 못했습니다.",
      caseNumber: "증례 번호", patientOutcome: "환자 상태", deceased: "사망",
      chartStatus: "진료 기록", chartSaved: "저장 완료", chartUnsaved: "저장되지 않음",
      nextAssignment: "다음 환자 배정", assignmentHeld: "보류", assignmentRetained: "해금 유지",
      retryThisCase: "현재 증례 다시 도전", returnToCases: "증례 목록으로 돌아가기",
      turn: "진료 턴", ap: "남은 행동력", tests: "이번 턴 검사", patient: "환자 현재 상태",
      actions: "행동 선택", history: "문진", test: "검사", treatment: "처치", record: "의무기록",
      reports: "검사 결과 보관함", reportReady: "검사 결과 도착", journal: "진료 기록",
      reference: "의학 참고서", diagnosis: "최종 소견", submit: "제출", select: "선택",
      achievements: "도전과제", sound: "음향", music: "배경음", effects: "효과음", language: "언어",
      free: "무료", loading: "사건을 불러오는 중입니다.", loadError: "사건을 불러오지 못했습니다.",
      caseFileHelp: "이 주소에서는 사건 목록을 열 수 없습니다. 웹 검수 미리보기를 열거나 ZIP에 포함된 START-HERE.txt의 실행 방법을 확인해 주세요.",
      caseListLoadError: "사건 목록을 불러오지 못했습니다.", caseListRetry: "사건 목록 다시 불러오기",
      noRecords: "저장된 플레이 기록이 없습니다.", close: "닫기", cleared: "클리어", attempts: "완료",
      unfinished: "진행 중", endings: "발견한 엔딩", lastAssessment: "최근 진료 평가", bestAssessment: "최고 진료 평가", turnsPlayed: "진행한 턴", testsOrdered: "의뢰한 검사", apSpent: "사용 AP",
      wasted: "낭비 AP", spareAp: "기준 경로의 여유 AP", allowance: "낭비 AP 기준", demo: "엔진 예제", demoCases: "추가 증례",
      resultSheet: "검사 결과지", reportLab: "가상 임상검사실", reportPatient: "환자 / 대상",
      sample: "검체 / 기록", reportTime: "검사 시점", reportState: "검사 상태",
      pending: "검사 진행 중", preliminary: "중간 보고", done: "결과 보고 완료",
      reportItem: "검사항목", reportValue: "결과", reportRange: "참고치 / 판독",
      noReports: "아직 검사한 항목이 없습니다.", figure: "영상", zoomHelp: "확대 후 좌우 이동 가능",
      resumeRun: "이어하기", newRun: "새로 시작하기", replaceRun: "이 증례의 진행 기록을 지우고 새로 시작할까요?",
      damagedRun: "진행 기록이 손상되었습니다. 새 진료를 시작할 수 있습니다.",
      incompatibleRun: "현재 증례 버전에서 이 진행 기록을 읽을 수 없습니다.",
      recoveredRun: "백업에서 저장 기록을 복구했습니다.",
      temporaryRun: "저장 공간을 사용할 수 없습니다. 이 탭을 닫으면 새 진행 내용은 사라집니다.",
      staleRun: "다른 탭에서 이 증례의 진행 기록이 변경되었습니다. 화면을 다시 열어 이어가세요.",
      expand: "확대", originalSize: "원래 크기", saveVersion: "이 저장 데이터는 더 최신 버전에서 작성되었습니다."
    },
    en: {
      cases: "Case selection", progress: "Play history", restart: "Restart", next: "Next turn →",
      nextCase: "Next case", caseLocked: "Locked",
      casePrerequisite: "This case is locked. Reach an ending where the patient survives in the preceding case.",
      survivalRequired: "To continue to the next case, reach an ending where the patient survives.",
      survivalUnconfirmed: "The next case is still locked because the patient's survival was unconfirmed.",
      caseRetry: "Try again", emrAssignment: "New patient assignment",
      emrAvailable: "Assignment ready", emrLater: "Review later", emrOpen: "Open chart →",
      finalChart: "Final clinical record", patientDied: "The patient did not recover.",
      caseNumber: "Case number", patientOutcome: "Patient status", deceased: "Deceased",
      chartStatus: "Clinical record", chartSaved: "Saved", chartUnsaved: "Unsaved",
      nextAssignment: "Next patient assignment", assignmentHeld: "On hold", assignmentRetained: "Access retained",
      retryThisCase: "Retry this case", returnToCases: "Return to case list",
      turn: "Turn", ap: "AP remaining", tests: "Tests this turn", patient: "Patient status",
      actions: "Actions", history: "Interview", test: "Test", treatment: "Treat", record: "Records",
      reports: "Test reports", reportReady: "Result available", journal: "Clinical notes",
      reference: "Clinical reference", diagnosis: "Final assessment", submit: "Submit", select: "Select",
      achievements: "Achievements", sound: "Audio", music: "Music", effects: "Sound effects", language: "Language",
      free: "Free", loading: "Loading case.", loadError: "Could not load the case.",
      caseFileHelp: "The case list cannot open at this address. Open the web preview or follow the launch instructions in START-HERE.txt from the ZIP.",
      caseListLoadError: "Could not load the case list.", caseListRetry: "Reload case list",
      noRecords: "No saved play history.", close: "Close", cleared: "Cleared", attempts: "Completed",
      unfinished: "In progress", endings: "Endings discovered", lastAssessment: "Latest clinical assessment", bestAssessment: "Best clinical assessment", turnsPlayed: "Turns played", testsOrdered: "Tests ordered", apSpent: "AP spent",
      wasted: "Wasted AP", spareAp: "AP available beyond the reference route", allowance: "Wasted AP benchmark", demo: "Engine example", demoCases: "Additional cases",
      resultSheet: "Test report", reportLab: "Virtual clinical lab", reportPatient: "Patient / subject",
      sample: "Specimen / record", reportTime: "Collection time", reportState: "Report status",
      pending: "Pending", preliminary: "Preliminary", done: "Complete",
      reportItem: "Test", reportValue: "Result", reportRange: "Reference range / interpretation",
      noReports: "No tests have been ordered.", figure: "Image", zoomHelp: "Scroll horizontally after zooming",
      expand: "Zoom in", originalSize: "Original size", saveVersion: "This save was created by a newer version of the game."
    }
  };

  function register(language, strings) {
    if (!/^[a-z]{2,3}(?:-[a-zA-Z0-9]+)*$/.test(language)) throw new Error("Invalid locale");
    messages[language] = { ...strings };
  }

  function translator(language, translations, defaultLanguage = "ko") {
    return key => translations?.[language]?.[key] ?? translations?.[defaultLanguage]?.[key] ??
      messages[language]?.[key] ?? messages[defaultLanguage]?.[key] ?? messages.ko[key] ?? key;
  }

  root.UGLocale = { register, translator, extend: (language, strings) => register(language, { ...messages[language], ...strings }) };
})(globalThis);
