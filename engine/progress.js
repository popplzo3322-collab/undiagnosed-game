(function (root) {
  "use strict";

  const KEY = "misdiagnosed.progress";
  const VERSION = 1;
  const defaults = { language: "ko", bgmVolume: 0.35, sfxVolume: 1, sfxEnabled: true };
  const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/;

  function createStore(storage) {
    let fallback;
    function readStorage(key) {
      try { return storage?.getItem(key) ?? null; }
      catch { return null; }
    }

    function read() {
      const raw = readStorage(KEY);
      if (fallback && (!raw || raw === fallback.previous)) return fallback.data;
      const fresh = { version: VERSION, settings: { ...defaults, sfxEnabled: readStorage("ug-sfx") !== "off" }, cases: {}, runs: {} };
      if (!raw) return fresh;
      try {
        const data = JSON.parse(raw);
        if (data?.version > VERSION) return { ...fresh, readOnly: true };
        if (data?.version === VERSION) {
          return { ...fresh, ...data, settings: { ...fresh.settings, ...data.settings }, cases: data.cases ?? {}, runs: data.runs ?? {} };
        }
      } catch { /* A malformed local save can be replaced by the next successful write. */ }
      return fresh;
    }

    function update(change) {
      const data = read();
      if (data.readOnly) return false;
      change(data);
      try {
        if (!storage) throw new Error("Storage unavailable");
        storage.setItem(KEY, JSON.stringify(data));
        fallback = undefined;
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

    function complete(caseId, result) {
      if (!idPattern.test(caseId) || !idPattern.test(result.ending)) return false;
      return update(data => {
        const entry = caseEntry(data, caseId);
        entry.plays++;
        if (result.clear) entry.clears++;
        entry.lastEnding = result.ending;
        if (!entry.endings.includes(result.ending)) entry.endings.push(result.ending);
        entry.achievements = [...new Set([...entry.achievements, ...result.achievements])];
        entry.apSpent += result.apSpent;
        entry.testsOrdered += result.testsOrdered;
        entry.turnsPlayed += result.turnsPlayed;
        delete data.runs[caseId];
      });
    }

    function settings(patch) {
      return update(data => {
        if (typeof patch.language === "string" && /^[a-z]{2,3}(?:-[a-zA-Z0-9]+)*$/.test(patch.language)) data.settings.language = patch.language;
        if (typeof patch.sfxEnabled === "boolean") data.settings.sfxEnabled = patch.sfxEnabled;
        for (const key of ["bgmVolume", "sfxVolume"]) {
          if (Number.isFinite(patch[key])) data.settings[key] = Math.min(1, Math.max(0, patch[key]));
        }
      });
    }

    function saveRun(id, run) {
      if (!idPattern.test(id)) return false;
      return update(data => {
        if (run === null) delete data.runs[id];
        else Object.defineProperty(data.runs, id, { value: run, configurable: true, enumerable: true, writable: true });
      });
    }

    return { read: () => structuredClone(read()), complete, unlockAchievement, settings, saveRun };
  }

  if (typeof module === "object" && module.exports) module.exports = { createStore, KEY };
  else {
    let storage;
    try { storage = root.localStorage; } catch { /* Storage may be disabled. */ }
    root.UGProgress = createStore(storage);
    root.UGGame = {
      openCase(id, rules) {
        return root.UGCore.createSession({ ...rules, onComplete: result => root.UGProgress.complete(id, result) });
      }
    };
  }
})(globalThis);
