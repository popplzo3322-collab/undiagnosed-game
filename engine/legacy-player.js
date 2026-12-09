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
    const session = UGCore.createSession({ ...rules, onComplete(result) {
      if (active && !run.isCurrent()) notify();
      else if (active) {
        const before = UGProgress.read();
        if (run.complete(result)) void flow.complete(before, UGProgress.read());
      }
      active = false;
    } });

    function flush() {
      const state = active && capture();
      if (!state) return;
      if (!run.save(state, achievements())) notify({ status: "stale" });
      else if (UGProgress.isTemporary()) notify({ temporary: true });
    }

    function connect({ useState, render, renderBook, getView, setView, restoreExtra, getAchievements }) {
      if (getAchievements) achievements = getAchievements;
      const start = get(id === "case-001" ? "startCase" : "start");
      const intro = get(id === "case-001" ? "introScreen" : "intro");
      const open = start.onclick;
      const originalLabel = start.textContent;
      const translate = UGLocale.translator("ko");
      const resume = UGUI.button(translate("resumeRun"), () => resumeFrom(inspect()), { className: start.className });
      resume.id = "resumeRun";
      start.before(resume);
      const notice = document.createElement("p");
      notice.className = "ug-run-notice";
      notice.setAttribute("role", "status");
      start.parentElement.after(notice);
      const liveNotice = notice.cloneNode();
      liveNotice.hidden = true;
      document.querySelector("main .ug-header").after(liveNotice);

      function inspect() {
        return run.inspect();
      }

      function refresh(inspected = inspect()) {
        resume.hidden = inspected.status !== "ready";
        start.textContent = inspected.status === "empty" ? originalLabel : translate("newRun");
        UGRuns.showNotice(notice, inspected, translate);
      }

      notify = (status = { status: "stale" }) => UGRuns.showNotice(liveNotice, status, translate);
      capture = () => {
        const game = session.checkpoint();
        return game && { game, view: getView(), form: captureForm(), report: UGReports.checkpoint() };
      };

      start.onclick = function (event) {
        const previous = inspect();
        if (!UGRuns.allowNew(previous.status, translate)) return;
        if (!run.begin(capture(), previous)) { refresh(); return; }
        active = true;
        open.call(this, event);
        UGRuns.showNotice(liveNotice, inspect(), translate);
      };

      function resumeFrom(inspected) {
        if (inspected.status !== "ready") { refresh(inspected); return; }
        const data = inspected.data;
        const initial = session.checkpoint();
        const state = data.form && data.view && session.restore(data.game);
        if (!state) { refresh({ ...inspected, status: "damaged" }); return; }
        if (!run.begin(data, inspected)) { useState(session.restore(initial)); refresh(); return; }
        active = true;
        useState(state);
        setView(data.view);
        render();
        renderBook();
        applyForm(data.form);
        open.call(start);
        if (data.report) UGReports.restore(data.report);
        restoreExtra?.(data.view);
        UGRuns.showNotice(liveNotice, inspected, translate);
      }

      // The action handler and its synchronous rendering finish before the checkpoint.
      root.addEventListener("click", event => {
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
      for (const type of ["input", "change"]) root.addEventListener(type, flush);
      root.addEventListener("keydown", event => { if (event.key === "Escape") flush(); });
      root.addEventListener("pagehide", flush);
      document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
      root.addEventListener("storage", event => {
        if (event.key && event.key !== "misdiagnosed.progress") return;
        if (!intro.classList.contains("hidden")) refresh();
        else if (active && !run.isCurrent()) notify();
      });
      refresh();
    }

    return {
      ...session,
      reset(initial) {
        flow.clear();
        return session.reset(initial);
      },
      connect,
      checkpointRun: flush
    };
  }

  root.UGGame = { openCase };
})(globalThis);
