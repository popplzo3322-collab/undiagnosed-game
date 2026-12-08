(function (root) {
  "use strict";

  const CORE = typeof module === "object" && module.exports ? require("./core.js") : root.UGCore;
  const extensions = new Map();
  const actionKinds = new Set(["history", "test", "treatment", "record"]);
  const timings = ["start", "turn-start", "turn-end", "action", "report-ready", "before-diagnosis"];
  const isId = id => typeof id === "string" && /^[a-z][a-z0-9_-]*$/.test(id);
  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const isScalar = value => ["string", "boolean"].includes(typeof value) || Number.isFinite(value);

  function validateCase(data) {
    const fail = field => { throw new Error("Invalid case data: " + field); };
    if (!isRecord(data) || data.schemaVersion !== 1 || !isId(data.id) || !Number.isInteger(data.revision) || data.revision < 1) fail("version/id");
    if (!isRecord(data.patient) || !isRecord(data.patient.state) || !Array.isArray(data.patient.vitals)) fail("patient");
    const strings = data.translations?.[data.defaultLanguage];
    if (!isRecord(strings) || !Object.values(data.translations).every(entries =>
      isRecord(entries) && Object.values(entries).every(value => typeof value === "string")
    )) fail("translations");
    const text = (key, field) => {
      if (typeof key !== "string" || !Object.hasOwn(strings, key)) fail(field + " translation " + key);
    };
    text(data.title, "title");
    text(data.patient.name, "patient.name");
    text(data.patient.intro, "patient.intro");
    if (data.summary !== undefined) text(data.summary, "summary");
    for (const [key, value] of Object.entries(data.patient.state)) {
      if (!isId(key) || !isScalar(value)) fail("patient.state." + key);
    }
    const stateKey = key => {
      if (!Object.hasOwn(data.patient.state, key)) fail("unknown state key " + key);
    };
    for (const vital of data.patient.vitals) {
      stateKey(vital.key);
      text(vital.label, "vitals.label");
      if (vital.unit !== undefined && typeof vital.unit !== "string") fail("vitals.unit");
    }
    if (!isRecord(data.rules)) fail("rules");
    for (const key of ["turns", "apPerTurn", "testSlots", "wasteBudget"]) {
      if (data.rules[key] !== undefined && (!Number.isSafeInteger(data.rules[key]) || data.rules[key] < (key === "testSlots" || key === "wasteBudget" ? 0 : 1))) fail("rules." + key);
    }
    if (data.difficulty !== undefined) {
      const ap = data.difficulty?.referenceAp;
      const total = (data.rules.turns ?? 4) * (data.rules.apPerTurn ?? 4);
      if (!Number.isSafeInteger(ap) || ap < 0 || ap > total) fail("difficulty.referenceAp");
    }
    function byId(items, name, optional = false) {
      if (items === undefined && optional) return new Set();
      if (!Array.isArray(items) || (!optional && !items.length)) fail(name);
      const ids = new Set();
      for (const item of items) {
        if (!isId(item?.id) || ids.has(item.id)) fail(name + " id " + item?.id);
        ids.add(item.id);
      }
      return ids;
    }
    const actions = byId(data.actions, "actions");
    const diagnoses = byId(data.diagnosis, "diagnosis");
    const endings = byId(data.endings, "endings");
    byId(data.events, "events", true);
    byId(data.achievements, "achievements", true);
    byId(data.reference, "reference", true);
    function condition(expr, field) {
      if (expr === undefined) return;
      if (!isRecord(expr) || Object.keys(expr).length !== 1) fail(field);
      const [operator, match] = Object.entries(expr)[0];
      if (operator === "all" || operator === "any") {
        if (!Array.isArray(match) || !match.length) fail(field);
        for (const nested of match) condition(nested, field);
        return;
      }
      if (operator === "not") {
        if (!isRecord(match)) fail(field);
        condition(match, field);
        return;
      }
      if (operator === "action" || operator === "report") {
        if (!actions.has(match) || (operator === "report" && !data.actions.find(action => action.id === match).report)) fail(field);
        return;
      }
      if (operator === "answer") {
        if (!isRecord(match) || !diagnoses.has(match.field) || !data.diagnosis.find(item => item.id === match.field).options.some(option => option.id === match.is)) fail(field);
        return;
      }
      if (operator === "ending") {
        if (!endings.has(match)) fail(field);
        return;
      }
      if (operator === "state" || operator === "turn") {
        if (!isRecord(match) || !["eq", "lt", "lte", "gt", "gte"].includes(match.op) || !isScalar(match.value)) fail(field);
        if (operator === "state") stateKey(match.key);
        else if (!Number.isSafeInteger(match.value)) fail(field);
        if (match.op !== "eq" && !Number.isFinite(match.value)) fail(field);
        return;
      }
      fail(field + " operator " + operator);
    }
    function effects(items, field) {
      if (items === undefined) return;
      if (!Array.isArray(items)) fail(field);
      for (const item of items) {
        if (!isRecord(item) || !["set", "add"].includes(item.op)) fail(field);
        stateKey(item.key);
        if (item.op === "add" && (!Number.isFinite(item.value) || !Number.isFinite(data.patient.state[item.key]))) fail(field);
        if (item.op === "set" && (!isScalar(item.value) || typeof item.value !== typeof data.patient.state[item.key])) fail(field);
      }
    }
    for (const question of data.diagnosis) {
      text(question.label, "diagnosis.label");
      byId(question.options, "diagnosis.options");
      for (const option of question.options) text(option.label, "diagnosis.options.label");
    }
    for (const action of data.actions) {
      if (!actionKinds.has(action.kind) || !Number.isSafeInteger(action.cost) || action.cost < 0 || action.cost > (data.rules.apPerTurn ?? 4)) fail("action " + action.id);
      if (action.slots !== undefined && (action.kind !== "test" || !Number.isSafeInteger(action.slots) || action.slots < 1 || action.slots > (data.rules.testSlots ?? 2))) fail("action.slots " + action.id);
      if (action.kind === "test" && ((data.rules.testSlots ?? 2) < 1 || !action.report)) fail("test.report " + action.id);
      if (action.distractor !== undefined && typeof action.distractor !== "boolean") fail("action.distractor");
      if (action.repeat !== undefined && !["once", "turn", "always"].includes(action.repeat)) fail("action.repeat");
      text(action.label, "action.label");
      if (action.detail !== undefined) text(action.detail, "action.detail");
      if (action.message !== undefined) text(action.message, "action.message");
      if (action.cue !== undefined && !["alert", "result", "achievement"].includes(action.cue)) fail("action.cue");
      condition(action.when, "action.when " + action.id);
      effects(action.effects, "action.effects");
      if (action.report) {
        const report = action.report;
        if (!isRecord(report) || (report.delay !== undefined && (!Number.isSafeInteger(report.delay) || report.delay < 0))) fail("report.delay");
        text(report.text, "report.text");
        if (report.sample !== undefined) text(report.sample, "report.sample");
        if (report.image !== undefined) {
          if (typeof report.image !== "string") fail("report.image");
          text(report.imageLabel, "report.imageLabel");
        }
        if (report.rows !== undefined && (!Array.isArray(report.rows) ||
          !report.rows.every(row => Array.isArray(row) && (row.length === 3 || row.length === 4) &&
            row.slice(0, 3).every(key => (text(key, "report.rows"), true)) &&
            (row[3] === undefined || ["LOW", "HIGH"].includes(row[3]))))) fail("report.rows");
      }
    }
    for (const item of data.events ?? []) {
      if (!timings.includes(item.on) || (item.trigger !== undefined && (!["action", "report-ready"].includes(item.on) || !actions.has(item.trigger)))) fail("event " + item.id);
      if (item.repeat !== undefined && typeof item.repeat !== "boolean") fail("event.repeat");
      if (item.finish !== undefined && !endings.has(item.finish)) fail("event.finish");
      if (item.message !== undefined) text(item.message, "event.message");
      effects(item.effects, "event.effects");
      condition(item.when, "event.when " + item.id);
    }
    for (const [index, ending] of data.endings.entries()) {
      if (ending.when === undefined && index < data.endings.length - 1) fail("fallback ending must be last");
      if (ending.clear !== undefined && typeof ending.clear !== "boolean") fail("ending.clear");
      text(ending.label, "ending.label");
      text(ending.body, "ending.body");
      if (ending.explanation !== undefined) text(ending.explanation, "ending.explanation");
      condition(ending.when, "ending.when " + ending.id);
    }
    if (data.endings.at(-1).when !== undefined) fail("a fallback ending is required");
    for (const achievement of data.achievements ?? []) {
      text(achievement.label, "achievement.label");
      if (!achievement.when) fail("achievement.when");
      condition(achievement.when, "achievement.when " + achievement.id);
    }
    for (const entry of data.reference ?? []) {
      text(entry.label, "reference.label");
      text(entry.body, "reference.body");
    }
    if (data.audio !== undefined && (!isRecord(data.audio) || (data.audio.bgm !== undefined && typeof data.audio.bgm !== "string"))) fail("audio");
    if (data.extensions !== undefined && (!Array.isArray(data.extensions) || data.extensions.some(id => !isId(id) || !extensions.has(id)) || new Set(data.extensions).size !== data.extensions.length)) fail("extensions");
    return data;
  }

  function matches(expression, state) {
    if (!expression) return true;
    const [op, rule] = Object.entries(expression)[0];
    switch (op) {
      case "all": return rule.every(item => matches(item, state));
      case "any": return rule.some(item => matches(item, state));
      case "not": return !matches(rule, state);
      case "action": return Object.hasOwn(state.actions, rule);
      case "report": return state.reports.some(report => report.key === rule && report.status === "done");
      case "answer": return state.answers[rule.field] === rule.is;
      case "ending": return state.ending === rule;
      case "state":
      case "turn": {
        const value = op === "turn" ? state.turn : state.patient[rule.key];
        if (rule.op === "eq") return value === rule.value;
        if (rule.op === "lt") return value < rule.value;
        if (rule.op === "lte") return value <= rule.value;
        if (rule.op === "gt") return value > rule.value;
        return value >= rule.value;
      }
      default: throw new Error("Unknown condition " + op);
    }
  }

  function registerExtension(id, extension) {
    if (!isId(id) || !isRecord(extension) || extensions.has(id)) throw new Error("Invalid or duplicate case extension " + id);
    extensions.set(id, extension);
  }

  function createCase(source, { onComplete, onSave, onCue, deferStart = false } = {}) {
    const data = validateCase(structuredClone(source));
    const rules = { turns: 4, apPerTurn: 4, testSlots: 2, wasteBudget: 16, ...data.rules };
    const plugins = (data.extensions ?? []).map(id => extensions.get(id));
    const actions = new Map(data.actions.map(action => [action.id, action]));
    const session = CORE.createSession({ ...rules, onComplete: result => { if (!replaying) onComplete?.(result); } });
    let state;
    let replaying = false;

    function cue(id) {
      if (id && !replaying) onCue?.(id);
    }

    function note(title, text) {
      if (title || text) state.journal.unshift({ title, text, turn: state.turn });
    }

    function apply(effects = []) {
      for (const effect of effects) {
        const { key, op, value } = effect;
        Object.defineProperty(state.patient, key, {
          value: op === "set" ? value : state.patient[key] + value, configurable: true, writable: true, enumerable: true
        });
      }
    }

    function finish(id) {
      if (state.phase === "finished") return;
      const ending = data.endings.find(item => item.id === id);
      state.ending = ending.id;
      state.phase = "finished";
      state.achievements = (data.achievements ?? []).filter(item => matches(item.when, state)).map(item => item.id);
      session.complete(ending.id, { clear: ending.clear === true, achievements: state.achievements });
      cue(state.achievements.length ? "achievement" : undefined);
    }

    function dispatch(on, trigger) {
      for (const event of data.events ?? []) {
        if (event.on !== on || (event.trigger && event.trigger !== trigger) ||
            (!event.repeat && state.fired.includes(event.id)) || !matches(event.when, state)) continue;
        if (!event.repeat) state.fired.push(event.id);
        apply(event.effects);
        note(undefined, event.message);
        if (event.finish) {
          finish(event.finish);
          return;
        }
      }
      for (const plugin of plugins) plugin.onEvent?.({ on, trigger, state: structuredClone(state), apply, note, cue });
    }

    function release(force = false) {
      CORE.releaseReports(state.reports, state.turn, { force, onRelease: report => {
        note("reportReady", report.title);
        if (state.phase !== "finished") dispatch("report-ready", report.key);
        cue("result");
      } });
    }

    function status(action) {
      const visible = state.phase === "playing" && matches(action.when, state);
      const used = Object.hasOwn(state.actions, action.id);
      const repeated = used && (action.repeat === "always" || (action.repeat === "turn" && state.actions[action.id] !== state.turn));
      const slots = action.kind === "test" ? action.slots ?? 1 : 0;
      return { visible, enabled: visible && (!used || repeated) && session.can(action.cost, slots), slots };
    }

    function act(id) {
      const action = actions.get(id);
      if (!action) return false;
      const { enabled, slots } = status(action);
      if (!enabled || !session.spend(action.cost, slots)) return false;
      Object.defineProperty(state.actions, id, { value: state.turn, configurable: true, enumerable: true, writable: true });
      if (action.distractor) state.wastedAp += action.cost;
      apply(action.effects);
      note(action.label, action.message);
      cue(action.cue);
      if (action.report) {
        const { delay, ...answer } = action.report;
        state.reports.push(CORE.createReport({
          key: id, title: action.label, taken: state.turn, sample: answer.sample
        }, answer, { delay }));
      }
      dispatch("action", id);
      if (action.report && !action.report.delay && state.phase !== "finished") dispatch("report-ready", id);
      return true;
    }

    function next() {
      if (state.phase !== "playing") return false;
      dispatch("turn-end");
      if (state.phase === "finished") return true;
      if (session.advance()) {
        release();
        if (state.phase !== "finished") dispatch("turn-start");
      } else {
        release(true);
        if (state.phase !== "finished") dispatch("before-diagnosis");
        if (state.phase !== "finished") {
          session.endActions();
          state.phase = "diagnosis";
        }
      }
      return true;
    }

    function submit(answers) {
      if (state.phase !== "diagnosis" || !isRecord(answers) ||
          !data.diagnosis.every(question => question.options.some(option => option.id === answers[question.id]))) return false;
      state.answers = Object.fromEntries(data.diagnosis.map(question => [question.id, answers[question.id]]));
      finish(data.endings.find(ending => matches(ending.when, state)).id);
      return true;
    }

    function reset(start = true) {
      state = session.reset({
        phase: "playing", patient: structuredClone(data.patient.state), actions: {}, reports: [],
        journal: [], fired: [], answers: {}, wastedAp: 0, ending: null, achievements: []
      });
      if (start) dispatch("start");
    }

    function run(command) {
      if (!isRecord(command)) return false;
      const accepted = command.type === "next" ? next() :
        command.type === "act" ? act(command.id) :
        command.type === "submit" && submit(command.answers);
      return accepted;
    }

    function checkpoint() {
      const saved = session.checkpoint();
      return saved && { revision: data.revision, session: saved };
    }

    function save() {
      if (!replaying && state.phase !== "finished") onSave?.(checkpoint());
    }

    function restore(saved) {
      if (saved?.revision !== data.revision) return false;
      if (saved.session) {
        const next = saved.session.state;
        if (!["playing", "diagnosis"].includes(next?.phase) || Boolean(next.ended) !== (next.phase === "diagnosis") ||
            ![next.patient, next.actions, next.answers].every(isRecord) ||
            ![next.reports, next.journal, next.fired, next.achievements].every(Array.isArray)) return false;
        const restored = session.restore(saved.session);
        if (!restored) return false;
        state = restored;
        return true;
      }
      if (!Array.isArray(saved.commands)) return false;
      // Version 1 originally saved accepted commands. Upgrade the next time this run is saved.
      replaying = true;
      try {
        reset();
        const valid = saved.commands.every(run) && state.phase !== "finished";
        if (!valid) reset();
        return valid;
      } finally {
        replaying = false;
      }
    }

    // Loading an intro never writes progress. The page calls restart when the player starts over.
    replaying = true;
    reset(!deferStart);
    replaying = false;
    const spareAp = data.difficulty && rules.apPerTurn * rules.turns - data.difficulty.referenceAp;
    const difficulty = data.difficulty && { spareAp, meetsWasteBenchmark: spareAp >= rules.wasteBudget };
    return {
      rules, difficulty, restore, checkpoint,
      restart(prepare) {
        reset(false);
        if (prepare && !prepare(checkpoint())) return false;
        dispatch("start");
        save();
        return true;
      },
      perform(command) { const accepted = run(command); if (accepted) save(); return accepted; },
      snapshot() {
        const copy = structuredClone(state);
        copy.reports = copy.reports.map(({ answer, ...report }) => report);
        return copy;
      },
      availableActions() { return data.actions.map(action => ({ id: action.id, ...status(action) })); },
      renderExtensions(target, translate) {
        target.replaceChildren();
        for (const plugin of plugins) plugin.render?.({ target, translate, state: structuredClone(state) });
      }
    };
  }

  const api = { validateCase, createCase, registerExtension };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGCaseData = api;
})(globalThis);
