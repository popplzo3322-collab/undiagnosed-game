(function (root) {
  "use strict";

  const KEY = "misdiagnosed.progress";
  const BACKUP_KEY = KEY + ".backup";
  const VERSION = 2;
  const defaults = { language: "ko", bgmVolume: 0.35, sfxVolume: 1, sfxEnabled: true };
  const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

  function parseProgress(raw) {
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (data?.version > VERSION) return { readOnly: true };
      if ([1, VERSION].includes(data?.version) && [data.settings, data.cases, data.runs]
        .every(value => value == null || isRecord(value)) &&
        Object.values(data.cases ?? {}).every(entry => isRecord(entry) &&
          ["plays", "clears", "apSpent", "testsOrdered", "turnsPlayed"].every(key => Number.isInteger(entry[key]) && entry[key] >= 0) &&
          Array.isArray(entry.endings) && Array.isArray(entry.achievements))) return data;
    } catch { /* Try the backup before starting with an empty record. */ }
    return null;
  }

  function createStore(storage) {
    let fallback;
    function readStorage(key) {
      try { return storage?.getItem(key) ?? null; }
      catch { return null; }
    }

    function read(includeTemporary = true) {
      const raw = readStorage(KEY);
      const fresh = { version: VERSION, settings: { ...defaults, sfxEnabled: readStorage("ug-sfx") !== "off" }, cases: {}, runs: {} };
      const primary = parseProgress(raw);
      if (primary?.readOnly) return { ...fresh, readOnly: true };
      if (includeTemporary && fallback && raw === fallback.previous) return { ...fallback.data, temporary: true };
      const backup = !primary ? parseProgress(readStorage(BACKUP_KEY)) : null;
      if (backup?.readOnly) return { ...fresh, readOnly: true };
      const data = primary ?? backup;
      if (!data) return raw ? { ...fresh, damaged: true } : fresh;
      return { ...fresh, settings: { ...fresh.settings, ...data.settings }, cases: data.cases ?? {}, runs: data.runs ?? {},
        ...(backup && { recovered: true }) };
    }

    function update(change) {
      const data = read();
      if (data.readOnly) return false;
      if (change(data) === false) return false;
      delete data.recovered;
      delete data.damaged;
      delete data.temporary;
      try {
        if (!storage) throw new Error("Storage unavailable");
        const raw = JSON.stringify(data);
        storage.setItem(KEY, raw);
        fallback = undefined;
        try { storage.setItem(BACKUP_KEY, raw); }
        catch { /* The primary write already succeeded. */ }
      } catch {
        fallback = { previous: readStorage(KEY), data };
      }
      return true;
    }

    function caseEntry(data, caseId) {
      if (!Object.hasOwn(data.cases, caseId)) {
        const entry = { clears: 0, plays: 0, endings: [], achievements: [], apSpent: 0, testsOrdered: 0, turnsPlayed: 0 };
        Object.defineProperty(data.cases, caseId, { value: entry, configurable: true, enumerable: true, writable: true });
      }
      return data.cases[caseId];
    }

    function unlockAchievement(caseId, achievementId) {
      if (typeof caseId !== "string" || typeof achievementId !== "string" ||
          !idPattern.test(caseId) || !idPattern.test(achievementId)) return false;
      return update(data => {
        const entry = caseEntry(data, caseId);
        if (!entry.achievements.includes(achievementId)) entry.achievements.push(achievementId);
      });
    }

    function complete(caseId, result, expectedRun, grant) {
      if (!idPattern.test(caseId) || !idPattern.test(result.ending)) return false;
      return update(data => {
        if (expectedRun !== undefined && data.runs[caseId]?.stamp !== expectedRun) return false;
        const entry = caseEntry(data, caseId);
        entry.plays++;
        if (result.clear) entry.clears++;
        entry.lastEnding = result.ending;
        if (result.diagnostic) {
          entry.diagnosticReports = [...(Array.isArray(entry.diagnosticReports) ? entry.diagnosticReports : []), result.diagnostic];
          delete entry.pendingDiagnostic;
        } else if (result.pendingDiagnostic) entry.pendingDiagnostic = result.pendingDiagnostic;
        else delete entry.pendingDiagnostic;
        const rank = ["F", "C", "B", "A", "S"];
        if (rank.includes(result.assessment?.grade)) {
          const assessment = { grade: result.assessment.grade, ending: result.ending, apSpent: result.apSpent };
          entry.lastAssessment = assessment;
          if (rank.indexOf(assessment.grade) > rank.indexOf(entry.bestAssessment?.grade)) entry.bestAssessment = assessment;
        }
        if (!entry.endings.includes(result.ending)) entry.endings.push(result.ending);
        entry.achievements = [...new Set([...entry.achievements, ...result.achievements])];
        entry.apSpent += result.apSpent;
        entry.testsOrdered += result.testsOrdered;
        entry.turnsPlayed += result.turnsPlayed;
        if (typeof grant === "string" && idPattern.test(grant)) {
          const grants = Array.isArray(entry.unlockedCases) ? entry.unlockedCases : [];
          entry.unlockedCases = [...new Set([...grants, grant])];
        }
        delete data.runs[caseId];
      });
    }

    function attachDiagnostic(caseId, completion, report) {
      return update(data => {
        const entry = data.cases[caseId];
        if (!entry || entry.plays !== completion) return false;
        const reports = Array.isArray(entry.diagnosticReports) ? entry.diagnosticReports : [];
        if (reports.some(item => item.completion === completion)) return false;
        entry.diagnosticReports = [...reports, report];
        delete entry.pendingDiagnostic;
      });
    }

    function savePosthoc(caseId, completion, draft) {
      return update(data => {
        const entry = data.cases[caseId];
        if (!entry || entry.plays !== completion || entry.pendingDiagnostic?.completion !== completion) return false;
        entry.pendingDiagnostic = { ...entry.pendingDiagnostic, draft };
      });
    }

    function settings(patch) {
      return update(data => {
        if (typeof patch.clinician === "string") {
          const name = patch.clinician.normalize("NFC").trim().replace(/[\u0000-\u001f\u007f]/g, "");
          if (name && [...name].length <= 40) data.settings.clinician = name;
        }
        if (["season-1","season-2"].includes(patch.reference?.season) && typeof patch.reference.page === "string" &&
            Array.isArray(patch.reference.bookmarks)) {
          const { season, page, bookmarks } = patch.reference;
          data.settings.reference = { ...data.settings.reference, [season]: { page: page.slice(0,80),
            bookmarks: [...new Set(bookmarks.filter(id => typeof id === "string" && id.length <= 80))].slice(0,150) } };
        }
        if (typeof patch.language === "string" && /^[a-z]{2,3}(?:-[a-zA-Z0-9]+)*$/.test(patch.language)) data.settings.language = patch.language;
        if (typeof patch.sfxEnabled === "boolean") data.settings.sfxEnabled = patch.sfxEnabled;
        for (const key of ["bgmVolume", "sfxVolume"]) {
          if (Number.isFinite(patch[key])) data.settings[key] = Math.min(1, Math.max(0, patch[key]));
        }
      });
    }

    function saveRun(id, run, expected, achievements = []) {
      if (!idPattern.test(id)) return false;
      return update(data => {
        // Versioned checkpoints have a unique stamp. Match an old unwrapped save by content during upgrade.
        const existing = data.runs[id] ?? null;
        if (expected?.stamp ? existing?.stamp !== expected.stamp :
          expected !== undefined && JSON.stringify(existing) !== JSON.stringify(expected)) return false;
        if (run === null) delete data.runs[id];
        else Object.defineProperty(data.runs, id, { value: run, configurable: true, enumerable: true, writable: true });
        if (achievements.length) {
          const entry = caseEntry(data, id);
          entry.achievements = [...new Set([...entry.achievements, ...achievements])];
        }
      });
    }

    function backupRun(id, stamp) {
      const previous = parseProgress(readStorage(BACKUP_KEY))?.runs?.[id];
      return stamp && previous?.stamp === stamp ? previous : null;
    }

    return {
      read: () => structuredClone(read()),
      readPersisted: () => structuredClone(read(false)),
      isTemporary: () => Boolean(fallback),
      complete, attachDiagnostic, savePosthoc, unlockAchievement, settings, saveRun, backupRun
    };
  }

  if (typeof module === "object" && module.exports) module.exports = { createStore, parseProgress, KEY, BACKUP_KEY };
  else {
    let storage;
    try { storage = root.UGDesktopProgress ?? root.localStorage; } catch { /* Storage may be disabled. */ }
    root.UGProgress = createStore(storage);
  }
})(globalThis);
