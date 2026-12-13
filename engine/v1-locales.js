/* New screens use the existing locale registry and Korean fallback. */
(function (root) {
  "use strict";
  root.UGLocale.extend("ko", {
    clinician:"담당 의료진", clinicianRegister:"신규 의료진 등록", clinicianName:"담당 의료진 성명",
    clinicianHint:"닉네임이나 가명을 사용할 수 있습니다. 입력한 이름과 서명은 이 기기의 진행 기록에 저장됩니다.",
    clinicianChange:"의료진 이름 변경", clinicianSave:"의료진 등록", clinicianGuest:"미등록 의료진", settings:"설정",
    bookTitle:"의학참고서", bookSearch:"질병명 및 의학용어 검색", bookContents:"목차", bookSaved:"책갈피",
    bookPin:"책갈피 추가", bookUnpin:"책갈피 해제", bookPrevious:"이전 페이지", bookNext:"다음 페이지", bookNone:"검색 결과가 없습니다.",
    bookRelated:"관련 개념", bookSameTopic:"같은 분류", reasoningRoom:"임상 추론실", bookLanguage:"다국어 의학용어", bookLabels:"질병학|병태생리학|합병증|진단검사의학|약리학|감별진단|의학용어 사전",
    diagnosticReport:"최종 진단보고서", diagnosticPosthoc:"사후 진단보고서", diagnosticOpen:"진단보고서 작성",
    diagnosticDraft:"진료 자료를 바탕으로 작성하고 자필 서명으로 확정하세요.",
    diagnosticRecordTitle:"제출된 진단보고서", diagnosticReportLabel:"플레이어 제출용 진료 차트", diagnosticEvidence:"확보한 진단 근거",
    diagnosticEvidenceEmpty:"첨부할 수 있는 진료 자료가 없습니다.", diagnosticUnspecified:"미확인 또는 불명을 입력할 수 있습니다.",
    diagnosticPrimary:"주진단명", diagnosticCause:"발병 원인", diagnosticComplications:"합병증 및 동반 질환",
    diagnosticPlan:"시행한 치료 및 향후 진료 계획", diagnosticNotes:"종합 소견", diagnosticConfidence:"진단 확신도",
    diagnosticSign:"담당 의료진 자필 서명", diagnosticClear:"서명 지우기", diagnosticSignHint:"마우스로 서명해 주세요.",
    diagnosticAttest:"본인은 확보된 임상적 근거를 바탕으로 본 진단보고서를 작성하였으며, 최종 진단을 확정합니다.",
    diagnosticConfirm:"작성한 진단보고서를 제출할까요?", diagnosticEdit:"작성 계속", diagnosticSend:"최종 진단 제출",
    diagnosticReview:"최종 진료 평가보고서", diagnosticAuthor:"제출 의료진", diagnosticExpected:"증례 설정의 진단",
    diagnosticAccuracy:"정확성", diagnosticSpecificity:"구체성", diagnosticCompleteness:"완전성", diagnosticNoReview:"판정 기준 검토 중",
    diagnosticSpecificity_specific:"구체적", diagnosticSpecificity_related:"상세도 보완 필요",
    diagnosticSpecificity_general:"포괄적", diagnosticSpecificity_unknown:"평가 유보",
    diagnosticRequirements:"관련 근거 종류", diagnosticAttachments:"첨부한 자료", diagnosticArchive:"진단보고서 기록",
    diagnosticStatus_exact:"정확한 진단", diagnosticStatus_substantial:"상당 부분 일치", diagnosticStatus_partial:"부분 진단",
    diagnosticStatus_broad:"포괄적인 개념 일치", diagnosticStatus_unconfirmed:"진단 미확정",
    diagnosticStatus_mismatch:"진단 불일치", diagnosticStatus_deferred:"자동 판정 유보"
  });
  root.UGLocale.extend("en", {
    clinician:"Attending clinician", clinicianRegister:"Clinician registration", clinicianName:"Clinician name",
    clinicianChange:"Change clinician name", clinicianSave:"Register", bookTitle:"Clinical reference", reasoningRoom:"Clinical Reasoning Room",
    bookSearch:"Search diagnoses and terms", bookContents:"Contents", bookSaved:"Bookmarks", bookPrevious:"Previous page", bookNext:"Next page",
    diagnosticReport:"Final Diagnostic Report", diagnosticPosthoc:"Post-event Diagnostic Report", diagnosticReview:"Clinical Performance Report",
    diagnosticPrimary:"Primary diagnosis", diagnosticCause:"Cause", diagnosticComplications:"Complications and comorbidities",
    diagnosticPlan:"Treatment and follow-up", diagnosticNotes:"Clinical impression", diagnosticConfidence:"Confidence",
    diagnosticSign:"Clinician signature", diagnosticClear:"Clear signature", diagnosticSend:"Submit diagnosis",
    diagnosticEvidence:"Acquired evidence", diagnosticArchive:"Diagnostic report history", diagnosticAuthor:"Submitting clinician"
  });
})(globalThis);
