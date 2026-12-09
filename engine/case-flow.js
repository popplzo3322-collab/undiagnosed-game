(function (root) {
  "use strict";

  const catalogApi = typeof module === "object" && module.exports ? require("./catalog.js") : root.UGCatalog;
  const revealKey = "misdiagnosed.case-reveals";

  function caseLabel(entry) {
    const number = catalogApi.caseNumber(entry);
    return Number.isSafeInteger(number) ? "CASE " + String(number).padStart(3, "0") : "";
  }

  function survival(entry, ending) {
    const outcomes = entry.endingSurvival;
    return outcomes && Object.hasOwn(outcomes, ending) ? outcomes[ending] : "UNDETERMINED";
  }

  function createSequence(catalog) {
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
      const { pack, previous } = position;
      if (pack.unlock !== "surviving-ending" || !previous) return true;

      const record = progress.cases?.[id];
      if (record?.plays > 0 || record?.clears > 0 || record?.endings?.length ||
          Object.hasOwn(progress.runs ?? {}, id)) return true;

      for (const entry of pack.cases) {
        const grants = progress.cases?.[entry.id]?.unlockedCases;
        if (Array.isArray(grants) && grants.includes(id)) return true;
      }

      // Older saves preserve exact ending IDs and do not have explicit grants.
      const history = progress.cases?.[previous.id]?.endings ?? [];
      return history.some(ending => survival(previous, ending) === "SURVIVED");
    }

    function next(id, progress) {
      const candidate = positions.get(id)?.next;
      return candidate && available(candidate.id, progress) ? candidate : null;
    }

    function grant(id, ending) {
      const position = positions.get(id);
      if (position?.pack.unlock === "surviving-ending" && survival(position.entry, ending) === "SURVIVED") {
        return position.next?.id;
      }
    }

    function assignment(id, ending, before, after) {
      const granted = grant(id, ending);
      return granted && !available(granted, before) && available(granted, after) ? positions.get(granted).entry : null;
    }

    function blockedOutcome(id, ending, progress) {
      const position = positions.get(id);
      if (position?.pack.unlock !== "surviving-ending" || !position.next) return null;
      const verdict = survival(position.entry, ending);
      if (verdict === "DECEASED" || (verdict === "UNDETERMINED" && !available(position.next.id, progress))) return verdict;
      return null;
    }

    return { available, next, grant, assignment, blockedOutcome };
  }

  function revealQueue() {
    try {
      const queue = JSON.parse(root.sessionStorage.getItem(revealKey));
      if (Array.isArray(queue)) return queue.filter(id => typeof id === "string");
    } catch { /* Storage restrictions do not affect access. */ }
    return [];
  }

  function queueReveal(id) {
    try { root.sessionStorage.setItem(revealKey, JSON.stringify([...new Set([...revealQueue(), id])])); }
    catch { /* The animation is optional when session storage is unavailable. */ }
  }

  function takeReveals() {
    const queue = revealQueue();
    try { root.sessionStorage.removeItem(revealKey); } catch { /* Ignore unavailable storage. */ }
    return queue;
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
    const closeOnLeave = () => { if (dialog.open) dialog.close(); };
    open.addEventListener("click", closeOnLeave);
    root.addEventListener("pagehide", closeOnLeave);
    actions.append(later, open);
    dialog.append(system, heading, details, status, actions);
    dialog.addEventListener("close", () => {
      root.removeEventListener("pagehide", closeOnLeave);
      dialog.remove();
    }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
    return dialog;
  }

  function connect(id) {
    let version = 0;
    let panel;
    let dialog;
    let sequence;
    let preview = false;
    const ready = catalogApi.load().then(catalog => {
      sequence = createSequence(catalog);
      // Unpublished routes exist only in the all-cases QA workspace.
      preview = catalog.packages.some(pack => pack.released === false && pack.cases.some(entry => entry.id === id));
      return true;
    }).catch(() => false);

    function clear() {
      version++;
      panel?.remove();
      if (dialog?.open) dialog.close();
    }

    async function complete(ending, before, after, retry) {
      const current = version;
      if (!await ready || current !== version) return;
      const unlock = after.temporary ? null : sequence.assignment(id, ending, before, after);
      if (unlock) queueReveal(unlock.id);
      if (!after.temporary) root.dispatchEvent(new Event("case-progress-changed"));
      const language = after.settings.language;
      const tr = UGLocale.translator(language);
      const blocked = sequence.blockedOutcome(id, ending, after);
      const entry = sequence.next(id, after.temporary ? before : after);
      if (!blocked && !entry) return;
      panel = document.createElement("div");
      panel.className = "ug-case-next";
      if (blocked) {
        const message = document.createElement("p");
        message.textContent = tr(blocked === "DECEASED" ? "survivalRequired" : "survivalUnconfirmed");
        panel.append(message, UGUI.button(tr("caseRetry"), retry, { className: "ug-btn" }));
      } else {
        const link = document.createElement("a");
        link.className = "ug-btn";
        link.href = catalogApi.caseUrl(entry);
        link.dataset.caseId = entry.id;
        link.textContent = [tr("nextCase"), caseLabel(entry), entry.title[language] ?? entry.title.ko]
          .filter(Boolean).join(" · ");
        panel.appendChild(link);
      }
      document.getElementById("ending")?.after(panel);
      if (unlock) {
        root.UGSFX?.cue("assignment");
        dialog = showAssignment(unlock, language, tr);
      }
    }

    return {
      ready, clear, complete,
      canEnter: progress => preview || Boolean(sequence?.available(id, progress)),
      grant: ending => sequence?.grant(id, ending)
    };
  }

  const api = { caseLabel, survival, createSequence, takeReveals, connect };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGCaseFlow = api;
})(globalThis);
