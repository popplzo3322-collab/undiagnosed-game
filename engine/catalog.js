(function (root) {
  "use strict";

  const isAssetPath = path => typeof path === "string" &&
    /^(?:\.\/)?[a-zA-Z0-9_-][a-zA-Z0-9_./-]*$/.test(path) &&
    !path.split("/").some(segment => segment === "..");
  const survivalValues = new Set(["SURVIVED", "DECEASED", "UNDETERMINED"]);

  function asset(path, base = document.baseURI) {
    if (!isAssetPath(path)) throw new Error("Invalid resource path");
    const url = new URL(path, base);
    if (url.origin !== location.origin) throw new Error("Invalid resource origin");
    return url.href;
  }

  async function json(path, options) {
    const response = await fetch(asset(path), options);
    if (!response.ok) throw new Error("Resource unavailable " + path);
    return response.json();
  }

  function caseNumber(entry) {
    return Number(/^case-(\d+)$/.exec(entry.id)?.[1]);
  }

  function validate(catalog) {
    if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.packages)) throw new Error("Invalid catalog");
    const ids = new Set();
    for (const group of catalog.packages) {
      if (typeof group.id !== "string" || ids.has(group.id) || !Array.isArray(group.cases) ||
          (group.order !== undefined && group.order !== "case-number") ||
          (group.unlock !== undefined && group.unlock !== "surviving-ending") ||
          (group.released !== undefined && typeof group.released !== "boolean")) throw new Error("Invalid case package");
      ids.add(group.id);
      if (group.modules !== undefined && (!Array.isArray(group.modules) || !group.modules.every(isAssetPath))) {
        throw new Error("Invalid package modules");
      }
      const numbers = new Set();
      for (const entry of group.cases) {
        if (!/^[a-z][a-z0-9_-]*$/.test(entry.id) || ids.has(entry.id) ||
            !entry.title || typeof entry.title.ko !== "string") throw new Error("Invalid catalog entry");
        ids.add(entry.id);
        if (Boolean(entry.path) === Boolean(entry.legacyRoute) || !isAssetPath(entry.path ?? entry.legacyRoute) ||
            (entry.thumbnail !== undefined && !isAssetPath(entry.thumbnail)) ||
            (entry.thumbnailLarge !== undefined && (!entry.thumbnail || !isAssetPath(entry.thumbnailLarge)))) {
          throw new Error("Invalid case resource");
        }
        if (group.unlock === "surviving-ending") {
          const outcomes = entry.endingSurvival;
          if (!outcomes || typeof outcomes !== "object" || Array.isArray(outcomes) || !Object.keys(outcomes).length ||
              !Object.values(outcomes).every(value => survivalValues.has(value))) throw new Error("Invalid ending survival data");
        }
        if (group.order === "case-number") {
          const number = caseNumber(entry);
          if (!Number.isSafeInteger(number) || number < 1 || numbers.has(number)) throw new Error("Invalid case number");
          numbers.add(number);
        }
      }
    }
    return catalog;
  }

  let loaded;
  function load() {
    if (root.location?.protocol === "file:") return Promise.reject(new Error("Open the game over HTTP(S) or in the desktop app"));
    loaded ??= json("./cases/catalog.json", { cache: "no-cache" }).then(validate).catch(error => { loaded = undefined; throw error; });
    return loaded;
  }

  function publishedPackages(catalog) {
    return catalog.packages.filter(pack => pack.released !== false);
  }

  function orderedCases(pack) {
    return pack.order === "case-number"
      ? [...pack.cases].sort((left, right) => caseNumber(left) - caseNumber(right))
      : [...pack.cases];
  }

  function playUrl(id) {
    return "play.html?case=" + encodeURIComponent(id);
  }

  function caseUrl(entry) {
    if (entry.id === "case-001") return asset(entry.legacyRoute) + "?case1";
    return entry.legacyRoute ? asset(entry.legacyRoute) : playUrl(entry.id);
  }

  function loadModule(path) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = asset(path);
      script.onload = resolve;
      script.onerror = () => reject(new Error("Module unavailable " + path));
      document.head.appendChild(script);
    });
  }

  const api = { load, asset, json, caseNumber, validate, publishedPackages, orderedCases, playUrl, caseUrl, loadModule };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGCatalog = api;
})(globalThis);
