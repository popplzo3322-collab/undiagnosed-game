(function (root) {
  "use strict";

  function asset(path, base = document.baseURI) {
    if (typeof path !== "string" || !/^(?:\.\/)?[a-zA-Z0-9_-][a-zA-Z0-9_./-]*$/.test(path) ||
        path.split("/").some(segment => segment === "..")) throw new Error("Invalid resource path");
    const url = new URL(path, base);
    if (url.origin !== location.origin) throw new Error("Invalid resource origin");
    return url.href;
  }

  async function json(path) {
    const response = await fetch(asset(path));
    if (!response.ok) throw new Error("Resource unavailable " + path);
    return response.json();
  }

  let loaded;
  function load() {
    loaded ??= readCatalog().catch(error => { loaded = undefined; throw error; });
    return loaded;
  }

  async function readCatalog() {
    const catalog = await json("./cases/catalog.json");
    if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.packages)) throw new Error("Invalid catalog");
    const ids = new Set();
    for (const group of catalog.packages) {
      if (typeof group.id !== "string" || ids.has(group.id) || !Array.isArray(group.cases)) throw new Error("Invalid case package");
      ids.add(group.id);
      if (group.modules !== undefined) {
        if (!Array.isArray(group.modules)) throw new Error("Invalid package modules");
        for (const path of group.modules) asset(path);
      }
      for (const entry of group.cases) {
        if (!/^[a-z][a-z0-9_-]*$/.test(entry.id) || ids.has(entry.id) ||
            !entry.title || typeof entry.title.ko !== "string") throw new Error("Invalid catalog entry");
        ids.add(entry.id);
        if (Boolean(entry.path) === Boolean(entry.legacyRoute)) throw new Error("Invalid case route");
        asset(entry.path ?? entry.legacyRoute);
      }
    }
    return catalog;
  }

  function playUrl(id) {
    return "play.html?case=" + encodeURIComponent(id);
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

  root.UGCatalog = { load, asset, json, playUrl, loadModule };
})(globalThis);
