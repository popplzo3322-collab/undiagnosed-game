(function (root) {
  "use strict";

  const find = id => document.getElementById(id);
  let language = UGProgress.read().settings.language;
  let translate = UGLocale.translator(language);
  let game, data, library, tab, book, base, run;
  let previousPhase;
  let active = false;

  function labels() {
    document.documentElement.lang = language;
    for (const element of document.querySelectorAll("[data-label]")) {
      element.textContent = translate(element.dataset.label);
    }
    const toggle = find("ugSoundToggle");
    toggle.dataset.onLabel = translate("effects") + " ON";
    toggle.dataset.offLabel = translate("effects") + " OFF";
    UGAudio.apply();
  }

  function step(command) {
    if (!run.isCurrent()) { notice({ status: "stale" }); return; }
    // Preserve keyboard focus across list refreshes while the selected action remains visible.
    const focused = document.activeElement?.dataset.actionId;
    if (!game.perform(command)) return;
    render();
    save();
    if (focused && game.snapshot().phase === "playing") {
      const buttons = [...find("actions").querySelectorAll("button")];
      const original = buttons.find(button => button.dataset.actionId === focused);
      (original && !original.disabled ? original : buttons.find(button => !button.disabled) ?? find("next")).focus({ preventScroll: true });
    }
  }

  function actionList(state) {
    const tabs = find("tabs");
    const actionContainer = find("actions");
    if (state.phase !== "playing") {
      tabs.replaceChildren();
      actionContainer.replaceChildren();
      return;
    }
    const categories = [...new Set(data.actions.map(action => action.kind))];
    tabs.replaceChildren(...categories.map(kind => UGUI.button(translate(kind), () => {
      tab = kind;
      actionList(state);
      save();
      [...tabs.children][categories.indexOf(kind)].focus();
    }, { className: tab === kind ? "active" : "", pressed: tab === kind })));
    const status = new Map(game.availableActions().map(action => [action.id, action]));
    const visible = data.actions.filter(action => action.kind === tab && status.get(action.id).visible);
    actionContainer.replaceChildren(...visible.map(action => {
      const button = UGUI.actionButton(translate(action.label), action.detail ? translate(action.detail) : "",
        action.cost, !status.get(action.id).enabled, () => step({ type: "act", id: action.id }), translate("free"));
      button.dataset.actionId = action.id;
      return button;
    }));
  }

  function openReport(report) {
    const visible = {
      title: translate(report.title), patient: translate(data.patient.name),
      sample: report.sample && translate(report.sample), time: translate("turn") + " " + report.taken,
      taken: report.taken, status: report.status, text: report.text && translate(report.text),
      rows: report.rows?.map(([a, b, c, flag]) => [translate(a), translate(b), translate(c), flag])
    };
    if (report.image) {
      const image = document.createElement("img");
      image.src = UGCatalog.asset(report.image, base);
      image.alt = translate(report.imageLabel);
      visible.figure = "<figure>" + image.outerHTML + "</figure>";
      visible.figureLabel = image.alt;
    }
    UGReports.open(visible, translate);
  }

  function renderBook() {
    const entries = Object.fromEntries(library.map(entry => [translate(entry.label), translate(entry.body)]));
    const selected = library.find(entry => entry.id === book);
    UGUI.referenceBook(find("book-tabs"), find("book"), entries, selected && translate(selected.label), key => {
      book = library.find(entry => translate(entry.label) === key).id;
      renderBook();
      save();
    });
    find("reference").hidden = library.length === 0;
  }

  function renderDiagnosis() {
    const form = find("diagnosis-form");
    const prior = new FormData(form);
    const fields = data.diagnosis.map(question => {
      const label = document.createElement("label");
      const title = document.createElement("span");
      title.textContent = translate(question.label);
      const select = document.createElement("select");
      select.name = question.id;
      select.required = true;
      select.add(new Option(translate("select"), ""));
      for (const option of question.options) select.add(new Option(translate(option.label), option.id));
      select.value = prior.get(question.id) ?? "";
      label.append(title, select);
      return label;
    });
    find("diagnosis-options").replaceChildren(...fields);
    form.onsubmit = event => {
      event.preventDefault();
      step({ type: "submit", answers: Object.fromEntries(new FormData(form)) });
    };
  }

  function render() {
    const state = game.snapshot();
    find("turn").textContent = state.turn + " / " + game.rules.turns;
    find("ap").textContent = state.ap + " AP";
    find("count").textContent = state.count + " / " + game.rules.testSlots;
    find("wasted").textContent = state.wastedAp + " / " + game.rules.wasteBudget;
    const difficulty = game.difficulty;
    find("wasted").title = difficulty ? translate("spareAp") + " " + difficulty.spareAp + " AP" : translate("allowance");

    const vitals = [];
    for (const vital of data.patient.vitals) {
      const label = document.createElement("dt");
      const value = document.createElement("dd");
      label.textContent = translate(vital.label);
      value.textContent = state.patient[vital.key] + (vital.unit ? " " + vital.unit : "");
      vitals.push(label, value);
    }
    find("vitals").replaceChildren(...vitals);
    find("patient-intro").textContent = translate(data.patient.intro);
    find("patient-name").textContent = translate(data.patient.name);
    actionList(state);
    find("next").hidden = state.phase !== "playing";

    find("reports").replaceChildren(...state.reports.map(report =>
      UGUI.button((report.status === "pending" ? translate("pending") + " · " : "") +
        translate(report.title) + " · " + translate("turn") + " " + report.taken, () => openReport(report))
    ));
    if (!state.reports.length) find("reports").textContent = translate("noReports");

    find("journal").replaceChildren(...state.journal.map(entry => {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      const details = document.createElement("p");
      title.textContent = (entry.title ? translate(entry.title) + " · " : "") + translate("turn") + " " + entry.turn;
      details.textContent = entry.text ? translate(entry.text) : "";
      item.append(title, details);
      return item;
    }));
    game.renderExtensions(find("extensions"), translate);
    find("extensions").hidden = !find("extensions").childElementCount;

    find("assessment").hidden = state.phase !== "diagnosis";
    find("ending").hidden = state.phase !== "finished";
    if (state.phase === "finished") {
      const ending = data.endings.find(item => item.id === state.ending);
      find("ending-title").textContent = translate(ending.label);
      find("ending-story").textContent = translate(ending.body);
      find("explanation").textContent = ending.explanation ? translate(ending.explanation) : "";
      const achievements = state.achievements.map(id => {
        const entry = data.achievements.find(item => item.id === id);
        const item = document.createElement("li");
        item.textContent = translate(entry.label);
        return item;
      });
      find("achievement-list").replaceChildren(...achievements);
      find("achievements").hidden = !achievements.length;
    }
    if (state.phase !== previousPhase) {
      if (previousPhase && state.phase !== "playing") find(state.phase === "finished" ? "ending-title" : "assessment-title").focus();
      previousPhase = state.phase;
    }
  }

  function setLanguage(wanted) {
    language = wanted;
    translate = UGLocale.translator(language, data.translations, data.defaultLanguage);
    labels();
    find("case-title").textContent = translate(data.title);
    document.title = "UNDIAGNOSED · " + translate(data.title);
    UGSettings.audioPanel(find("audio"), translate,
      Object.fromEntries(Object.keys(data.translations).map(id => [id, id === "ko" ? "한국어" : id === "en" ? "English" : id])),
      setLanguage);
    renderBook();
    renderDiagnosis();
    render();
    if (!active) choices(run.inspect());
  }

  function notice(inspected) {
    UGRuns.showNotice(find("notice"), inspected, translate);
  }

  function capture(checkpoint = game.checkpoint()) {
    return checkpoint && { game: checkpoint, view: { tab, book },
      answers: Object.fromEntries(new FormData(find("diagnosis-form"))),
      report: UGReports.checkpoint() };
  }

  function save() {
    const data = active && capture();
    if (!data) return;
    if (!run.save(data)) notice({ status: "stale" });
    else if (UGProgress.isTemporary()) notice({ temporary: true });
  }

  function choices(inspected) {
    find("resumeRun").hidden = inspected.status !== "ready";
    notice(inspected);
    find("run-choice").hidden = false;
  }

  function showGame(inspected) {
    active = true;
    find("run-choice").hidden = true;
    find("restart").hidden = false;
    find("play-area").hidden = false;
    notice(inspected);
    render();
  }

  function startNew(inspected) {
    if (!UGRuns.allowNew(inspected.status, translate)) return;
    UGReports.close();
    find("diagnosis-form").reset();
    tab = data.actions[0].kind;
    book = library[0]?.id;
    previousPhase = undefined;
    if (!game.restart(checkpoint => run.begin(capture(checkpoint), inspected))) {
      active = false;
      find("play-area").hidden = true;
      choices(run.inspect());
      return;
    }
    showGame({ ...run.inspect(), status: inspected.status === "future" || inspected.status === "future-run" ? inspected.status : "ready" });
    save();
  }

  function resume() {
    const inspected = run.inspect();
    if (inspected.status !== "ready") { choices(inspected); return; }
    const saved = inspected.data;
    if (!game.restore(saved.game)) { choices({ ...inspected, status: "damaged" }); return; }
    if (data.actions.some(action => action.kind === saved.view?.tab)) tab = saved.view.tab;
    if (library.some(item => item.id === saved.view?.book)) book = saved.view.book;
    renderBook();
    for (const field of find("diagnosis-form").elements) {
      if (field.name && typeof saved.answers?.[field.name] === "string") field.value = saved.answers[field.name];
    }
    if (!run.begin(capture(), inspected)) { choices(run.inspect()); return; }
    showGame(inspected);
    if (saved.report) UGReports.restore(saved.report, translate);
    save();
  }

  async function load() {
    labels();
    find("notice").textContent = translate("loading");
    const id = new URL(location.href).searchParams.get("case");
    const catalog = await UGCatalog.load();
    const pack = UGCatalog.publishedPackages(catalog).find(group => group.cases.some(item => item.id === id));
    const entry = pack?.cases.find(item => item.id === id);
    if (!entry?.path) throw new Error("Unknown case");
    base = UGCatalog.asset(entry.path);
    data = await UGCatalog.json(entry.path);
    for (const path of pack.modules ?? []) await UGCatalog.loadModule(path);
    if (data.id !== entry.id) throw new Error("Case id does not match the catalog");
    data.actions?.forEach(action => { if (action.report?.image) UGCatalog.asset(action.report.image, base); });
    const music = data.audio?.bgm && UGCatalog.asset(data.audio.bgm, base);
    run = UGRuns.open(UGProgress, id, "json", data.revision);
    game = UGCaseData.createCase(data, {
      onComplete: result => run.complete(result),
      onCue: UGAudio.cue,
      deferStart: true
    });
    UGAudio.setTrack(music);
    library = data.reference ?? [];
    tab = data.actions[0].kind;
    book = library[0]?.id;
    let audioStarted = false;
    find("game").addEventListener("click", () => {
      if (!audioStarted) {
        audioStarted = true;
        UGAudio.begin();
      }
    }, { capture: true });
    find("next").onclick = () => step({ type: "next" });
    find("resumeRun").onclick = resume;
    find("new-run").onclick = () => startNew(run.inspect());
    find("restart").onclick = () => {
      startNew(run.inspect());
      find("case-title").scrollIntoView({ block: "start" });
    };
    for (const type of ["click", "change", "pagehide"]) root.addEventListener(type, save);
    root.addEventListener("keydown", event => { if (event.key === "Escape") save(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
    root.addEventListener("storage", event => {
      if (event.key && event.key !== "misdiagnosed.progress") return;
      if (!active) choices(run.inspect());
      else if (!run.isCurrent() && game.checkpoint()) notice({ status: "stale" });
    });
    setLanguage(Object.hasOwn(data.translations, language) ? language : data.defaultLanguage);
    const inspected = run.inspect();
    if (inspected.status === "empty") startNew(inspected);
  }

  load().catch(error => {
    find("notice").textContent = translate("loadError");
    console.error(error.message);
  });
})(globalThis);
