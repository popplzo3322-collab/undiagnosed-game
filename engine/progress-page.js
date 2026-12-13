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
      ["turnsPlayed", record?.turnsPlayed ?? 0]
    ];
    for (const [key, value] of rows) {
      const label = document.createElement("dt");
      const stat = document.createElement("dd");
      label.textContent = tr(key);
      stat.textContent = value;
      metrics.append(label, stat);
    }
    if (record?.bestAssessment) {
      const label = document.createElement("dt");
      const stat = document.createElement("dd");
      label.textContent = language === "ko" ? "최고 진료 평가" : "Best clinical grade";
      stat.textContent = record.bestAssessment.grade;
      metrics.append(label, stat);
    }
    if (record?.lastAssessment) {
      const label = document.createElement("dt");
      const stat = document.createElement("dd");
      label.textContent = language === "ko" ? "최근 진료 평가" : "Latest clinical grade";
      stat.textContent = record.lastAssessment.grade;
      metrics.append(label, stat);
    }
    details.append(title, metrics);
    if (entry) {
      const link = document.createElement("a");
      link.href = entry.legacyRoute ? UGCatalog.asset(entry.legacyRoute) : UGCatalog.playUrl(entry.id);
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
    const ids = new Set([...Object.keys(saved.cases), ...Object.keys(saved.runs)]);
    const empty = lookup("progress-empty");
    empty.textContent = tr("noRecords");
    empty.hidden = ids.size > 0;
    const warning = lookup("save-warning");
    warning.hidden = !saved.readOnly;
    warning.textContent = tr("saveVersion");
    if (!ids.size) return;
    const catalog = await UGCatalog.load().catch(() => ({ packages: [] }));
    const entries = catalog.packages.flatMap(pack => pack.cases);
    const byId = new Map(entries.map(item => [item.id, item]));
    const entriesForProgress = await Promise.all([...ids].sort().map(async id => {
      const entry = byId.get(id);
      const caseData = entry?.path ? await UGCatalog.json(entry.path).catch(() => undefined) : undefined;
      return stats(entry, id, saved.cases[id], Object.hasOwn(saved.runs, id), caseData);
    }));
    lookup("progress-list").replaceChildren(...entriesForProgress);
  }

  render();
})();
