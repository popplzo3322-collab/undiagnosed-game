(function () {
  "use strict";

  const saved = UGProgress.read();
  const language = saved.settings.language;
  const tr = UGLocale.translator(language);
  const lookup = id => document.getElementById(id);

  function labelFor(entry, id) {
    if (!entry) return id;
    return entry.title[language] ?? entry.title.ko;
  }

  function stats(entry, id, record, active, caseData) {
    const caseText = UGLocale.translator(language, caseData?.translations, caseData?.defaultLanguage);
    const display = (ids, items, metadata = {}) => ids?.map(key => {
      const authored = items?.find(item => item.id === key);
      return authored ? caseText(authored.label) : metadata[key]?.[language] ?? metadata[key]?.ko ?? key;
    }).join(", ") || "—";
    const item = document.createElement("li");
    const details = document.createElement("details");
    const title = document.createElement("summary");
    title.textContent = labelFor(entry, id) + (active ? " · " + tr("unfinished") : "");
    const metrics = document.createElement("dl");
    const rows = [
      ["cleared", record?.clears ?? 0],
      ["attempts", record?.plays ?? 0],
      ["endings", display(record?.endings, caseData?.endings)],
      ["achievements", display(record?.achievements, caseData?.achievements, entry?.achievementTitles)],
      ["apSpent", record?.apSpent ?? 0],
      ["testsOrdered", record?.testsOrdered ?? 0],
      ["turnsPlayed", record?.turnsPlayed ?? 0],
      ...(record?.lastAssessment ? [["lastAssessment", record.lastAssessment.grade]] : []),
      ...(record?.bestAssessment ? [["bestAssessment", record.bestAssessment.grade]] : [])
    ];
    for (const [key, value] of rows) {
      const label = document.createElement("dt");
      const stat = document.createElement("dd");
      label.textContent = tr(key);
      stat.textContent = value;
      metrics.append(label, stat);
    }
    details.append(title, metrics);
    if (record?.diagnosticReports?.length) {
      const archive = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = tr("diagnosticArchive");
      archive.append(heading);
      for (const report of record.diagnosticReports) {
        if (report?.subjects && report?.evidence) UGDiagnosticUI.append(archive,report,tr,{signature:true});
      }
      details.append(archive);
    }
    if (entry) {
      const link = document.createElement("a");
      link.href = UGCatalog.caseUrl(entry);
      link.textContent = labelFor(entry, id);
      details.appendChild(link);
    }
    item.appendChild(details);
    return item;
  }

  async function render() {
    document.documentElement.lang = language;
    document.title = "UNDIAGNOSED · " + tr("progress");
    lookup("progress-title").textContent = tr("progress");
    lookup("back").textContent = tr("cases");
    const empty = lookup("progress-empty");
    const warning = lookup("save-warning");
    warning.hidden = !saved.readOnly;
    warning.textContent = tr("saveVersion");
    const catalog = await UGCatalog.load().catch(() => null);
    empty.textContent = catalog ? tr("noRecords") : tr("loadError");
    if (!catalog) { empty.hidden = false; return; }
    const entries = UGCatalog.publishedPackages(catalog).flatMap(pack => UGCatalog.orderedCases(pack));
    const ids = entries.map(entry => entry.id)
      .filter(id => Object.hasOwn(saved.cases, id) || Object.hasOwn(saved.runs, id));
    empty.hidden = ids.length > 0;
    const byId = new Map(entries.map(item => [item.id, item]));
    const entriesForProgress = await Promise.all(ids.map(async id => {
      const entry = byId.get(id);
      const caseData = entry?.path ? await UGCatalog.json(entry.path).catch(() => undefined) : undefined;
      return stats(entry, id, saved.cases[id], Object.hasOwn(saved.runs, id), caseData);
    }));
    lookup("progress-list").replaceChildren(...entriesForProgress);
  }

  render();
})();
