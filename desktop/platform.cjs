/*
 * The platform receives the complete set of game achievement IDs after a local
 * save. A Steam adapter can map and reconcile these IDs when Steam is available.
 * Progress always stays playable and authoritative with the standalone adapter.
 */
const standalone = { async syncAchievements() {} };

function createProgressListener(adapter = standalone, reportError = console.error) {
  let acknowledged;
  let pending;
  let running = false;

  async function deliver() {
    running = true;
    try {
      while (pending) {
        const next = pending;
        pending = undefined;
        const key = JSON.stringify(next);
        if (key === acknowledged) continue;
        await adapter.syncAchievements(next);
        acknowledged = key;
      }
    } catch (error) {
      // Retry from the next successful local save. Platform failure never rolls back a local save.
      reportError("Platform achievement sync failed", error.message);
    } finally {
      running = false;
    }
  }

  return progress => {
    pending = Object.entries(progress.cases ?? {}).sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([caseId, record]) => [...new Set(record.achievements.filter(id => typeof id === "string"))]
        .sort().map(id => ({ caseId, id })));
    if (!running) void deliver();
  };
}

module.exports = { createProgressListener };
