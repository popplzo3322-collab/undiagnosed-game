/* The case still owns its rules, model and special panels. */
(function (root) {
  "use strict";

  const get = id => document.getElementById(id);
  const phaseElements = ["ending", "diagnosisForm", "endingTitle", "endingBody", "endingIntro", "final", "submit", "next"];
  const textElements = new Set(["endingTitle", "endingBody", "endingIntro", "final"]);
  const formFields = () => [...document.querySelectorAll("#memo, #diagnosisForm select[id], #ending select[id]")];

  function captureForm() {
    return {
      fields: Object.fromEntries(formFields().map(field => [field.id, field.value])),
      phase: Object.fromEntries(phaseElements.flatMap(id => {
        const node = get(id);
        if (!node) return [];
        return [[id, { hidden: node.classList.contains("hidden"),
          ...(textElements.has(id) && { text: node.textContent }),
          ...(node instanceof HTMLButtonElement && { disabled: node.disabled }) }]];
      }))
    };
  }

  function applyForm(saved) {
    for (const field of formFields()) if (typeof saved.fields?.[field.id] === "string") field.value = saved.fields[field.id];
    for (const id of phaseElements) {
      const node = get(id), state = saved.phase?.[id];
      if (!node || !state) continue;
      node.classList.toggle("hidden", state.hidden === true);
      if (textElements.has(id) && typeof state.text === "string") node.textContent = state.text;
      if (node instanceof HTMLButtonElement) node.disabled = state.disabled === true;
    }
  }

  function openCase(id, { revision = 1, ...rules } = {}) {
    const run = UGRuns.open(UGProgress, id, "legacy", revision);
    const flow = UGCaseFlow.connect(id);
    let active = false;
    let capture = () => null;
    let notify = () => {};
    let achievements = () => [];
    const hasRoom = /^case-0(0[1-9]|1\d|20)$/.test(id) && Boolean(root.UGReasoningRoom);
    const soundtrack = root.UGSeasonMusic;
    let encounterMusic, formMusic, clinicalMusicActive = false;
    let clinicalState, board, trace, room, finalReview, diagnostic, openBook, draftButton, openPosthoc;

    function showIntroMusic(screen) {
      clinicalMusicActive = false;
      formMusic = undefined;
      if (soundtrack) root.UGAudio?.setSeasonTrack(screen);
    }

    function syncMusic() {
      if (!clinicalMusicActive || !encounterMusic) return;
      const ending = get("ending");
      const form = get("diagnosisForm");
      const finalForm = ending && form && !ending.classList.contains("hidden") && !form.classList.contains("hidden");
      formMusic = finalForm ? formMusic ?? encounterMusic.report(clinicalState) : undefined;
      const scene = encounterMusic.update(clinicalState);
      root.UGAudio?.setSeasonTrack(scene, formMusic);
      if (active) root.UGGuide?.clinical(clinicalState, scene.startsWith("emergency-"));
    }

    function refreshBoard() {
      root.UGReasoningData.refresh(clinicalState, board, id, trace?.actions);
      return board;
    }

    function recordAction(action, cost = 0) {
      if (hasRoom && active && action && typeof action.label === "string" && action.label.trim()) {
        trace.actions.push({ id: action.id, label: action.label, cost, turn: clinicalState.turn });
      }
    }

    function newTrace(saved, isNew) {
      const actions = Array.isArray(saved?.actions) ? saved.actions.filter(item => item &&
        Number.isInteger(item.turn) && typeof item.label === "string" && item.label.length <= 300 &&
        Number.isInteger(item.cost) && item.cost >= 0).slice(0, 500) : [];
      return { complete: isNew || saved?.complete === true && actions.length === saved.actions?.length, actions };
    }

    const session = UGCore.createSession({ ...rules, onComplete(result) {
      if (active && !run.isCurrent()) notify();
      else if (active) {
        const before = UGProgress.readPersisted();
        let assessment;
        if (hasRoom) {
          const decisions = [...document.querySelectorAll("#ending select")].filter(field => field.value)
            .map(field => field.selectedOptions[0]?.textContent.trim()).filter(Boolean);
          if (decisions.length) recordAction({ id: "final-submit", label: "최종 소견 제출 · " + decisions.join(" / ") });
          try {
            assessment = root.UGClinicalReview.assessCase(id, clinicalState, result, trace, refreshBoard(), flow.verdict(result.ending, before));
            if (diagnostic && root.UGClinician.name()) assessment.clinician = root.UGClinician.name();
          } catch (error) {
            console.error("Clinical assessment could not be generated", error);
          }
          board.ended = true;
          room.complete();
        }
        const completion = (UGProgress.read().cases[id]?.plays ?? 0) + 1;
        const report = diagnostic?.consume();
        const authored = report && { ...report, completion };
        const pending = diagnostic && !authored ? {completion, evidence:diagnostic.snapshotEvidence(), draft:diagnostic.checkpoint().draft} : null;
        const completed = run.complete({ ...result, ...(assessment && { assessment }),
          ...(authored && { diagnostic:authored }), ...(pending && { pendingDiagnostic:pending }) }, flow.grant(result.ending));
        if (draftButton) draftButton.hidden = true;
        if (assessment) {
          const currentBoard = board;
          queueMicrotask(() => {
            if (board !== currentBoard || !get("ending")) return;
            finalReview = root.UGClinicalReview.render(get("ending"), assessment, () => room.open(true));
            if (diagnostic) {
              const tr = UGLocale.translator(UGProgress.read().settings.language);
              if (authored) root.UGDiagnosticUI.append(finalReview, authored, tr, {signature:true});
              else if (completed) {
                const late = UGUI.button(tr("diagnosticPosthoc"), () => openPosthoc(entry => {
                  late.remove();
                  root.UGDiagnosticUI.append(finalReview, entry, tr, {signature:true});
                }), {className:"ug-btn"});
                finalReview.append(late);
              }
            }
          });
        }
        const after = UGProgress.read();
        void flow.complete(result.ending, before, after, completed && !after.temporary, () => get("reset")?.click())
          .then(() => { if (completed && !get("ending")?.classList.contains("hidden")) root.UGGuide?.end(); });
      }
      active = false;
    } });

    function flush() {
      if (active) syncMusic();
      const state = active && capture();
      if (!state) return;
      if (!run.save(state, achievements())) notify({ status: "stale" });
      else if (UGProgress.isTemporary()) notify({ temporary: true });
    }

    function connect({ useState, render, renderBook, getView, setView, restoreExtra, getAchievements, openReasoningReport }) {
      if (getAchievements) achievements = getAchievements;
      const start = get(id === "case-001" ? "startCase" : "start");
      const intro = get(id === "case-001" ? "introScreen" : "intro");
      const open = start.onclick;
      const originalLabel = start.textContent;
      const translate = UGLocale.translator(UGProgress.read().settings.language);
      const resume = UGUI.button(translate("resumeRun"), () => resumeFrom(inspect()), { className: start.className });
      resume.id = "resumeRun";
      start.before(resume);
      const notice = document.createElement("p");
      notice.className = "ug-run-notice";
      notice.setAttribute("role", "status");
      start.parentElement.after(notice);
      const liveNotice = notice.cloneNode();
      liveNotice.hidden = true;
      const main = document.querySelector("main");
      main.querySelector(".ug-header").after(liveNotice);
      if (hasRoom) {
        room = root.UGReasoningRoom.mount({ main, id,
          getBoard: () => active || board.ended ? refreshBoard() : null, update: flush, openReport: openReasoningReport,
          openBook: () => openBook?.(), bookLabel:translate("bookTitle"), clinician: () => root.UGClinician?.name() });
        root.addEventListener("ug-report-opened", ({ detail: report }) => {
          if (active && (report.sample === "의무기록 / 환자 제공 기록" || report.title === "가족 식사 기록")) {
            root.UGReasoningData.rememberRecord(board, report, clinicalState.turn);
          }
        });
      }
      const criteria = root.UGDiagnosticData?.cases[id];
      let pendingButton, bookButton;
      if (hasRoom && criteria && root.UGDiagnosticUI) {
        const nav = main.querySelector(".ug-nav");
        root.UGClinician.mount(nav);
        openBook = root.UGReferenceBook.create(Number(id.slice(-3)) <= 10 ? "season-1" : "season-2", root.caseReference, translate);
        const bookPanel = main.querySelector(".ug-book");
        if (bookPanel) bookPanel.hidden = true;
        bookButton = UGUI.button(translate("bookTitle"), openBook, {className:"ug-btn"});
        nav.append(bookButton);
        diagnostic = root.UGDiagnosticUI.mount({ id, criteria, getEvidence:() => refreshBoard().acquired,
          change:flush, getPatient:() => main.querySelector("#patientQuote, #speech, #vitals, .ug-patient h2")?.textContent.trim().slice(0,180),
          finalVisibility: soundtrack ? open =>
            root.UGAudio?.setFinalReport(open ? formMusic ?? encounterMusic.report(clinicalState) : false) : undefined,
          openReference:openBook, openRoom:() => room.open(), tr:translate });
        draftButton = UGUI.button(translate("diagnosticOpen"), () => { if (active) diagnostic.openDraft(); }, {className:"ug-btn"});
        nav.append(draftButton);
        openPosthoc = callback => {
          const snapshot = UGProgress.read().cases[id]?.pendingDiagnostic;
          if (!snapshot) return;
          if (!root.UGClinician.name() && !UGProgress.read().readOnly) {
            root.UGClinician.ensure(() => openPosthoc(callback));
            return;
          }
          diagnostic.posthoc(snapshot, value => {
            const entry = { ...value, completion:snapshot.completion };
            if (!UGProgress.attachDiagnostic(id,snapshot.completion,entry)) { notify(); return; }
            pendingButton.hidden = true;
            callback?.(entry);
          }, draft => UGProgress.savePosthoc(id,snapshot.completion,draft));
        };
        pendingButton = UGUI.button(translate("diagnosticPosthoc"), () => openPosthoc(entry => {
          const presentation = document.createElement("div");
          root.UGDiagnosticUI.append(presentation,entry,translate,{signature:true}).open = true;
          pendingButton.after(presentation);
        }), {className:start.className});
        pendingButton.dataset.posthoc = "";
        resume.before(pendingButton);
        const submit = get("submit");
        if (submit?.onclick) {
          const original = submit.onclick;
          submit.title = translate("diagnosticReport");
          submit.onclick = event => {
            if (!active || !run.isCurrent()) return;
            const selections = [...document.querySelectorAll("#ending select")].filter(field => field.getClientRects().length);
            if (selections.some(field => !field.value)) { original.call(submit,event); return; }
            if (!diagnostic.gate("submit", () => original.call(submit))) original.call(submit,event);
          };
        }
      }

      root.UGPCWorkspace?.mount({ main, intro, roomButton: main.querySelector(".cr-entrance"),
        bookButton, reportButton: draftButton });
      root.UGGuide?.mount(main,room);
      const accessNotice = notice.cloneNode();
      accessNotice.hidden = true;
      notice.after(accessNotice);
      let accessReady;

      function inspect() {
        return run.inspect();
      }

      function refresh(inspected = inspect()) {
        const allowed = flow.canEnter(UGProgress.readPersisted());
        start.disabled = !allowed;
        main.inert = !allowed;
        resume.hidden = !allowed || inspected.status !== "ready";
        if (pendingButton) pendingButton.hidden = !allowed || !UGProgress.read().cases[id]?.pendingDiagnostic;
        accessNotice.hidden = allowed || accessReady === undefined;
        accessNotice.textContent = translate(accessReady ? "casePrerequisite" : "loadError");
        start.textContent = inspected.status === "empty" ? originalLabel : translate("newRun");
        UGRuns.showNotice(notice, inspected, translate);
      }

      notify = (status = { status: "stale" }) => UGRuns.showNotice(liveNotice, status, translate);
      capture = () => {
        const game = session.checkpoint();
        return game && { game, view: getView(), form: captureForm(),
          report: room?.active() ? null : UGReports.checkpoint(),
          ...(encounterMusic && { music: encounterMusic.save() }),
          ...(hasRoom && { reasoning: root.UGReasoningData.save(refreshBoard()), assessmentTrace: trace }),
          ...(diagnostic && { diagnostic:diagnostic.checkpoint() }) };
      };

      start.onclick = function (event) {
        if (diagnostic && !root.UGClinician.name() && !UGProgress.read().readOnly) {
          root.UGClinician.ensure(() => start.click());
          return;
        }
        if (!flow.canEnter(UGProgress.readPersisted())) { refresh(); return; }
        const previous = inspect();
        if (!UGRuns.allowNew(previous.status, translate)) return;
        if (!run.begin(capture(), previous)) { refresh(); return; }
        active = true;
        clinicalMusicActive = true;
        syncMusic();
        open.call(this, event);
        root.UGGuide?.offer("start");
        root.UGAudio?.beginMusic();
        UGRuns.showNotice(liveNotice, inspect(), translate);
      };

      function resumeFrom(inspected) {
        if (diagnostic && !root.UGClinician.name() && !UGProgress.read().readOnly) {
          root.UGClinician.ensure(() => resumeFrom(inspect()));
          return;
        }
        if (!flow.canEnter(UGProgress.readPersisted())) { refresh(); return; }
        if (inspected.status !== "ready") { refresh(inspected); return; }
        const data = inspected.data;
        const initial = session.checkpoint();
        const state = data.form && data.view && session.restore(data.game);
        if (!state) { refresh({ ...inspected, status: "damaged" }); return; }
        if (!run.begin(data, inspected)) {
          clinicalState = session.restore(initial);
          useState(clinicalState);
          refresh();
          return;
        }
        active = true;
        clinicalState = state;
        if (soundtrack) encounterMusic = soundtrack.encounter(id, data.music);
        clinicalMusicActive = true;
        if (hasRoom) {
          board = root.UGReasoningData.create(data.reasoning, !data.reasoning);
          trace = newTrace(data.assessmentTrace, false);
          refreshBoard();
        }
        diagnostic?.hydrate(data.diagnostic);
        useState(state);
        setView(data.view);
        render();
        renderBook();
        applyForm(data.form);
        syncMusic();
        open.call(start);
        root.UGAudio?.beginMusic();
        if (data.report) UGReports.restore(data.report);
        restoreExtra?.(data.view);
        UGRuns.showNotice(liveNotice, inspected, translate);
        if (diagnostic && data.diagnostic?.pending) {
          const target = data.diagnostic.pending === "submit" ? get("submit") : get("next") ?? get("endTurn");
          queueMicrotask(() => { if (active && run.isCurrent()) target?.click(); });
        }
      }

      const guideEvent = event => event.target.closest?.(".guide-ui, .cr-practice");
      // The action handler and its synchronous rendering finish before the checkpoint.
      root.addEventListener("click", event => {
        if (guideEvent(event)) return;
        if (intro.classList.contains("hidden")) { flush(); return; }
        if (event.target.closest("#reset, #replay, #chooseCase001, #ending button")) {
          active = false;
          run.detach();
          refresh();
        }
      });
      root.addEventListener("click", event => {
        if (!active || run.isCurrent() || !event.target.closest("main button, #videoModal button")) return;
        if (event.target.closest("#reset, #replay, #ugSoundToggle, #closeReport, #videoClose")) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        notify();
      }, true);
      for (const type of ["input", "change"]) root.addEventListener(type, event => { if (!guideEvent(event)) flush(); });
      root.addEventListener("keydown", event => { if (event.key === "Escape" && !guideEvent(event)) flush(); });
      root.addEventListener("pagehide", () => { room?.checkpoint(); flush(); });
      document.addEventListener("visibilitychange", () => { if (document.hidden) { room?.checkpoint(); flush(); } });
      root.addEventListener("storage", event => {
        if (event.key && event.key !== "misdiagnosed.progress") return;
        if (!intro.classList.contains("hidden")) refresh();
        else if (active && !run.isCurrent()) notify();
      });
      root.addEventListener("pageshow", () => { if (!active) refresh(); });
      root.addEventListener("case-progress-changed", () => { if (!active) refresh(); });
      void flow.ready.then(ready => { accessReady = ready; refresh(); });
      refresh();
    }

    return {
      ...session,
      spend(cost, slots, action) {
        const accepted = session.spend(cost, slots);
        if (accepted) {
          recordAction(action, cost);
          if (active && (slots || /^H-/.test(action?.id))) root.UGGuide?.offer("action");
        }
        return accepted;
      },
      advance() {
        const turn = clinicalState?.turn;
        const advanced = session.advance();
        if (advanced && hasRoom && active) trace.actions.push({ id: "turn-end", label: "턴 종료", cost: 0, turn });
        return advanced;
      },
      endActions() {
        if (!clinicalState?.ended) recordAction({ id: "actions-closed", label: "진료 행동 종료" });
        return session.endActions();
      },
      gateDiagnosis(kind, callback) {
        if (!active || !diagnostic) return false;
        if (!run.isCurrent()) { notify(); return true; }
        return diagnostic.gate(kind, callback);
      },
      recordAction,
      showIntroMusic,
      recordEvidence(title, text, kind = "문진") {
        if (!hasRoom || !active) return;
        const item = Object.values(board.records).find(record => record.report.title === title);
        if (!item) root.UGReasoningData.rememberRecord(board, { title, text, sample: kind }, clinicalState.turn);
      },
      reset(initial) {
        root.UGGuide?.reset();
        flow.clear();
        diagnostic?.reset();
        if (draftButton) draftButton.hidden = false;
        if (soundtrack) {
          encounterMusic = soundtrack.encounter(id);
          showIntroMusic(get("worldScreen") && !get("worldScreen").classList.contains("hidden") ? "menu" : "prologue");
        } else root.UGAudio?.stopMusic();
        if (hasRoom) {
          room?.reset();
          finalReview?.remove();
          board = root.UGReasoningData.create();
          trace = newTrace(null, true);
        }
        clinicalState = session.reset(initial);
        return clinicalState;
      },
      connect,
      checkpointRun: flush
    };
  }

  root.UGGame = { openCase };
})(globalThis);
