/* Shared state and scheduling for both authored data and existing case modules. */
(function (root) {
  "use strict";

  function createSession({
    apPerTurn = 4, turns = 4, testSlots = 2, testCounter = "count", onComplete
  } = {}) {
    let state;
    let metrics;
    let completed;

    function reset(initial = {}) {
      metrics = { apSpent: 0, testsOrdered: 0 };
      completed = false;
      state = { turn: 1, ap: apPerTurn, [testCounter]: 0, ...initial };
      return state;
    }

    function can(cost, slots = 0) {
      return !state.ended && Number.isInteger(cost) && cost >= 0 && state.ap >= cost &&
        Number.isInteger(slots) && slots >= 0 && (!slots || state[testCounter] + slots <= testSlots);
    }

    function spend(cost, slots = 0) {
      if (!can(cost, slots)) return false;
      state.ap -= cost;
      state[testCounter] += slots;
      metrics.apSpent += cost;
      metrics.testsOrdered += Number(slots > 0);
      if (Object.hasOwn(state, "used")) state.used += cost;
      return true;
    }

    function advance() {
      if (state.ended || state.turn >= turns) return false;
      state.turn++;
      state.ap = apPerTurn;
      state[testCounter] = 0;
      return true;
    }

    function endActions() {
      state.ended = true;
    }

    function complete(ending, { clear = ending === "A", achievements = [], assessment } = {}) {
      if (completed) return false;
      endActions();
      completed = true;
      onComplete?.({ ending, clear, achievements, ...metrics, turnsPlayed: state.turn, ...(assessment && { assessment }) });
      return true;
    }

    function checkpoint() {
      return completed ? null : structuredClone({ state, metrics });
    }

    function restore(saved) {
      const next = saved?.state;
      const stats = saved?.metrics;
      const within = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
      if (!next || Array.isArray(next) ||
          !within(next.turn, 1, turns) || !within(next.ap, 0, apPerTurn) ||
          !within(next[testCounter], 0, testSlots) ||
          (next.ended !== undefined && typeof next.ended !== "boolean") ||
          !within(stats?.apSpent, 0, next.turn * apPerTurn) ||
          !within(stats?.testsOrdered, 0, next.turn * testSlots) ||
          (next.used !== undefined && next.used !== stats.apSpent)) return null;
      const copy = structuredClone(saved);
      state = copy.state;
      metrics = { apSpent: copy.metrics.apSpent, testsOrdered: copy.metrics.testsOrdered };
      completed = false;
      return state;
    }

    return { reset, can, spend, advance, endActions, complete, checkpoint, restore, summary: () => ({ ...metrics, turnsPlayed: state.turn }) };
  }

  function isDue(turn, ready, force = false) {
    return force || turn >= ready;
  }

  function takeDue(queue, turn, { force = false, readyKey = "due" } = {}) {
    const due = [];
    const pending = [];
    for (const item of queue) {
      (isDue(turn, item[readyKey], force) ? due : pending).push(item);
    }
    return { due, pending };
  }

  function releaseReports(reports, turn, {
    force = false, answerKey = "answer", onRelease
  } = {}) {
    let released = 0;
    for (const report of reports) {
      if (report.status !== "pending" || !isDue(turn, report.ready, force)) continue;
      Object.assign(report, report[answerKey], { status: "done" });
      delete report[answerKey];
      released++;
      onRelease?.(report);
    }
    return released;
  }

  function createReport(meta, answer, { delay = 0, pendingNote, lastTurn = Infinity } = {}) {
    return {
      ...meta, status: delay ? "pending" : "done", ready: Math.min(lastTurn, meta.taken + delay),
      ...(delay ? { note: pendingNote, answer } : answer)
    };
  }

  const api = { createSession, isDue, takeDue, createReport, releaseReports };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGCore = api;
})(globalThis);
