/* One versioned checkpoint per case, shared by the two players. */
(function (root) {
  "use strict";

  const FORMAT = 1;
  const TAG = "$ugType";
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const own = (object, key) => Object.hasOwn(object, key);
  const stamp = () => root.crypto?.randomUUID?.() ?? Date.now() + "-" + Math.random().toString(36).slice(2);

  function pack(value) {
    return JSON.stringify(value, (_, item) => {
      if (item instanceof Set) return { [TAG]: "set", values: [...item] };
      if (item === undefined) return { [TAG]: "undefined" };
      if (typeof item === "number" && !Number.isFinite(item)) return { [TAG]: "number", value: String(item) };
      return item;
    });
  }

  function unpack(raw) {
    const restore = item => {
      if (Array.isArray(item)) return item.map(restore);
      if (!record(item)) return item;
      if (own(item, TAG)) {
        if (item[TAG] === "set" && Array.isArray(item.values)) return new Set(item.values.map(restore));
        if (item[TAG] === "undefined") return undefined;
        if (item[TAG] === "number" && ["Infinity", "-Infinity", "NaN"].includes(item.value)) return Number(item.value);
        throw new Error("Unsupported checkpoint value");
      }
      return Object.fromEntries(Object.entries(item).map(([key, value]) => [key, restore(value)]));
    };
    return restore(JSON.parse(raw));
  }

  // Detect a damaged payload. This checksum is for storage integrity.
  function checksum(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
    return (hash >>> 0).toString(16);
  }

  function decode(saved) {
    if (saved?.format !== FORMAT || typeof saved.stamp !== "string" || typeof saved.payload !== "string" ||
        checksum(saved.payload) !== saved.checksum) return null;
    try {
      const data = unpack(saved.payload);
      return record(data) ? data : null;
    } catch {
      return null;
    }
  }

  function open(store, id, kind, revision) {
    let current, lastPayload;
    let temporary = false;

    function inspect() {
      const progress = store.read();
      const saved = own(progress.runs, id) ? progress.runs[id] : null;
      const result = { saved, recovered: Boolean(progress.recovered), temporary: Boolean(progress.temporary) };
      if (progress.readOnly) return { ...result, status: "future" };
      if (!saved) return { ...result, status: progress.damaged ? "damaged" : "empty" };
      if (kind === "json" && saved.format === undefined && Array.isArray(saved.commands)) {
        return saved.revision === revision ? { ...result, status: "ready", data: { game: saved } } :
          { ...result, status: "incompatible" };
      }
      if (saved.format > FORMAT) return { ...result, status: "future-run" };
      if (saved.kind !== kind || saved.revision !== revision) return { ...result, status: "incompatible" };
      const data = decode(saved);
      if (data) return { ...result, status: "ready", data };
      const backup = store.backupRun(id, saved.stamp);
      const restored = backup?.kind === kind && backup.revision === revision && decode(backup);
      return restored ? { ...result, status: "ready", data: restored, recovered: true } :
        { ...result, status: "damaged" };
    }

    function write(data, expected, achievements = []) {
      if (temporary) return true;
      const payload = pack(data);
      if (lastPayload === payload && expected === current && current) return isCurrent();
      const saved = { format: FORMAT, kind, revision, stamp: stamp(), checksum: checksum(payload), payload };
      if (!store.saveRun(id, saved, expected, achievements)) return false;
      current = saved;
      lastPayload = payload;
      return true;
    }

    function begin(data, inspected = inspect()) {
      temporary = ["future", "future-run"].includes(inspected.status);
      current = undefined;
      lastPayload = undefined;
      return write(data, inspected.saved);
    }

    function isCurrent() {
      return temporary || Boolean(current && store.read().runs[id]?.stamp === current.stamp);
    }

    function save(data, achievements) {
      return isCurrent() && write(data, current, achievements);
    }

    function complete(result, grant) {
      if (!current || temporary) return false;
      const committed = store.complete(id, result, current.stamp, grant);
      current = undefined;
      lastPayload = undefined;
      return committed;
    }

    // Leaving the session in memory must never replace a new checkpoint from another tab.
    function detach() {
      current = undefined;
      lastPayload = undefined;
      temporary = false;
    }

    return { inspect, begin, save, complete, detach, isCurrent };
  }

  function allowNew(status, translate) {
    return !["ready", "damaged", "incompatible"].includes(status) || root.confirm(translate("replaceRun"));
  }

  function showNotice(element, inspected, translate) {
    const message = { damaged: "damagedRun", incompatible: "incompatibleRun", future: "saveVersion",
      "future-run": "saveVersion", stale: "staleRun" }[inspected.status] ??
      (inspected.recovered ? "recoveredRun" : inspected.temporary ? "temporaryRun" : null);
    element.hidden = !message;
    element.textContent = message ? translate(message) : "";
  }

  const api = { open, pack, unpack, allowNew, showNotice };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGRuns = api;
})(globalThis);
