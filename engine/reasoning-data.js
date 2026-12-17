/* The board is a read-only projection of the case journal and released reports. */
(function (root) {
  "use strict";

  const model = typeof module === "object" && module.exports ? require("./reasoning-board.js") : root.UGReasoningBoard;
  const history = /^(?:H-\d+\s*·|(?:보호자 |구조화 보호자 )?문진\s*·|구조화 보호자 문진$)/;
  const record = /^(?:R-\d+\s*·|(?:의무기록|기록(?: 열람)?|영상 기록)\s*·)/;
  const therapy = /^(?:TX-\d+\s*·|(?:처치|치료|진행)\s*·|P-\d+\s*·)/;
  const valid = value => value && typeof value === "object" && !Array.isArray(value);
  const journal = state => [...(state.events ?? state.logs ?? [])].reverse();

  function visibleReport(report) {
    const fields = ["title", "name", "patient", "sample", "time", "status", "context", "figure", "figureLabel", "text", "note"];
    const visible = Object.fromEntries(fields.filter(key => typeof report[key] === "string").map(key => [key, report[key]]));
    if (Array.isArray(report.rows)) visible.rows = report.rows.filter(Array.isArray).map(row => row.slice(0, 4).map(value => String(value ?? "")));
    const taken = report.taken ?? report.turn;
    if (Number.isInteger(taken)) visible.taken = taken;
    return visible;
  }

  function refresh(state, board, caseId, actions = []) {
    board.turn = state.turn;
    board.ap = state.ap;
    const acquired = [];
    const answerExcerpt = text => text.startsWith("의료진:") && text.includes("\n") ? text.slice(text.indexOf("\n") + 1).trim() : text;
    const detailed = new Set(Object.values(board.records).map(item => item.report.title));
    journal(state).forEach((item, index) => {
      const title = String(item.title ?? "");
      const isDogRecord = caseId === "case-003" && /^DOG-(?:01|05)\s*·/.test(title);
      const recordedTreatment = actions.some(action => /^TX-/.test(action.id) && action.turn === item.turn && action.label === title);
      const type = history.test(title) ? "문진" : isDogRecord ? "특수 조사" : record.test(title) ? "의무기록" :
        therapy.test(title) || recordedTreatment ? "처치" : null;
      const text = item.txt ?? item.body;
      if (type && !detailed.has(title.replace(/^(?:의무기록|기록)\s*·\s*/,"")) && typeof text === "string" && text.trim()) acquired.push({ id: `clue-${index}`, type, title, text, excerpt: type === "문진" ? answerExcerpt(text) : text, turn: item.turn });
    });
    const reports = state.reportList ?? state.reports ?? state.labs ?? [];
    reports.forEach((report, index) => {
      const title = report.title ?? report.name;
      if (!title || ![undefined, "done", "preliminary"].includes(report.status)) return;
      const id = `report-${index}`;
      const taken = report.taken ?? report.turn ?? state.turn;
      const scheduled = report.ready ?? (caseId === "case-002" && report.index === 7 ? taken + 1 : taken);
      const ready = Number.isInteger(scheduled) ? Math.min(scheduled, state.turn) : taken;
      // Legacy checkpoints may not have a release clock. Recover the known scheduled turn.
      board.releaseTurns[id] ??= Math.max(taken, board.legacy ? ready : state.turn);
      const visible = visibleReport(report);
      const text = visible.text || visible.rows?.slice(0, 3).map(row => row.slice(0, 2).join(" · ")).join("\n") || visible.note || visible.context || "";
      const type = report.type === "record" ? "의무기록" : /(?:CT|MRI|초음파|방사선|X-ray|영상)/i.test(title) ? "영상검사" :
        /(?:반려견|강아지|동물병원)/.test(title) ? "특수 조사" : "검사";
      acquired.push({ id, type, code: report.status === "preliminary" ? "중간 보고" : undefined,
        title, text, turn: board.releaseTurns[id], report: visible, index });
    });
    for (const [key, item] of Object.entries(board.records)) {
      acquired.push({ id: key, title: item.report.title, type: item.report.sample === "영상 기록" ? "특수 조사" :
        item.report.sample === "문진" ? "문진" : "의무기록", text: item.report.text || item.report.note || "원본 의무기록 보기", turn: item.turn, report: item.report });
    }
    board.acquired = acquired;
    board.legacy = false;
  }

  function create(saved, legacy = false) {
    const data = valid(saved) ? saved : {};
    const positions = valid(data.positions) ? data.positions : {};
    const reasoningLinks = Array.isArray(data.reasoningLinks) ? data.reasoningLinks : [];
    const placed = Array.isArray(data.placed) ? data.placed : [
      ...Object.keys(positions), ...reasoningLinks.filter(Array.isArray).flat()
    ];
    return {
      reasoningNotes: model.notes(data), reasoningLinks,
      reasoningNoteSeq: data.reasoningNoteSeq, positions, height: data.height,
      placed: [...new Set(placed.filter(id => typeof id === "string" && /^(?:clue|report|record)-\d+$/.test(id)))],
      snap: data.snap !== false,
      camera: valid(data.camera) ? data.camera : null, releaseTurns: valid(data.releaseTurns) ? data.releaseTurns : {},
      records: Object.fromEntries(Object.entries(valid(data.records) ? data.records : {}).filter(([key,item]) =>
        /^record-\d+$/.test(key) && valid(item?.report) && typeof item.report.title === "string" && Number.isInteger(item.turn))),
      legacy, acquired: []
    };
  }

  function rememberRecord(board, report, turn) {
    if (Object.values(board.records).some(item => item.report.title === report.title)) return;
    board.records[`record-${Object.keys(board.records).length}`] = { turn, report: visibleReport(report) };
  }

  function save(board) {
    const { reasoningNotes, reasoningLinks, reasoningNoteSeq, positions, height, camera, releaseTurns, records, placed, snap } = board;
    return { reasoningNotes, reasoningLinks, reasoningNoteSeq, positions, height, camera, releaseTurns, records, placed, snap };
  }

  const api = { create, refresh, save, rememberRecord };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGReasoningData = api;
})(globalThis);
