(function (root) {
  "use strict";

  const catalogApi = typeof module === "object" && module.exports ? require("./catalog.js") : root.UGCatalog;

  function caseLabel(entry) {
    const number = catalogApi.caseNumber(entry);
    return Number.isSafeInteger(number) ? "CASE " + String(number).padStart(3, "0") : "";
  }

  // The release does not set a new eligibility rule. A confirmed rule can be
  // supplied independently of ordering, without changing case IDs or saved data.
  function createSequence(catalog, eligible = () => true) {
    const positions = new Map();
    for (const pack of catalogApi.publishedPackages(catalog)) {
      const cases = catalogApi.orderedCases(pack);
      cases.forEach((entry, index) => {
        positions.set(entry.id, { entry, previous: cases[index - 1], next: cases[index + 1], pack });
      });
    }

    function available(id, progress) {
      const position = positions.get(id);
      if (!position) return false;
      const record = progress.cases?.[id];
      if (record?.plays > 0 || record?.clears > 0 || record?.endings?.length ||
          Object.hasOwn(progress.runs ?? {}, id)) return true;
      return !position.previous || eligible(position, progress);
    }

    function next(id, progress) {
      const candidate = positions.get(id)?.next;
      return candidate && available(candidate.id, progress) ? candidate : null;
    }

    function assignment(id, before, after) {
      const candidate = next(id, after);
      return candidate && !available(candidate.id, before) ? candidate : null;
    }

    return { available, next, assignment };
  }

  function showAssignment(entry, language, tr) {
    const dialog = document.createElement("dialog");
    dialog.className = "ug-emr";
    const system = document.createElement("small");
    system.textContent = "UNDIAGNOSED · EMR SYSTEM";
    const heading = document.createElement("h2");
    heading.id = "emr-assignment-title";
    heading.textContent = tr("emrAssignment");
    dialog.setAttribute("aria-labelledby", heading.id);
    const details = document.createElement("p");
    details.textContent = [caseLabel(entry), entry.title[language] ?? entry.title.ko].filter(Boolean).join(" · ");
    const status = document.createElement("p");
    status.textContent = tr("emrAvailable");
    const actions = document.createElement("div");
    actions.className = "ug-emr-actions";
    const later = UGUI.button(tr("emrLater"), () => dialog.close());
    const open = document.createElement("a");
    open.href = catalogApi.caseUrl(entry);
    open.textContent = tr("emrOpen");
    actions.append(later, open);
    dialog.append(system, heading, details, status, actions);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
    return dialog;
  }

  function connect(id, eligible) {
    let version = 0;
    let panel;
    let dialog;

    function clear() {
      version++;
      panel?.remove();
      if (dialog?.open) dialog.close();
    }

    async function complete(before, after) {
      const current = version;
      root.dispatchEvent(new Event("case-progress-changed"));
      const catalog = await catalogApi.load().catch(() => null);
      if (!catalog || current !== version) return;
      const sequence = createSequence(catalog, eligible);
      const entry = sequence.next(id, after);
      if (!entry) return;
      const language = after.settings.language;
      const tr = UGLocale.translator(language);
      panel = document.createElement("p");
      panel.className = "ug-case-next";
      const link = document.createElement("a");
      link.className = "ug-btn";
      link.href = catalogApi.caseUrl(entry);
      link.dataset.caseId = entry.id;
      link.textContent = [tr("nextCase"), caseLabel(entry), entry.title[language] ?? entry.title.ko]
        .filter(Boolean).join(" · ");
      panel.appendChild(link);
      document.getElementById("ending")?.after(panel);
      if (!after.temporary && sequence.assignment(id, before, after)) dialog = showAssignment(entry, language, tr);
    }

    return { clear, complete };
  }

  const api = { caseLabel, createSequence, connect };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGCaseFlow = api;
})(globalThis);
