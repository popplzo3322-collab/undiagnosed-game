(function (root, create) {
  const api = create();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.UGSeasonMusic = api;
})(globalThis, function () {
  "use strict";

  const files = {
    menu: "01", prologue: "02", clinical: "03", deterioration: "04",
    "emergency-1": "05-1", "emergency-2": "05-2", diagnosis: "06",
    survival: "07", death: "08", reasoning: "09"
  };
  const oneShot = new Set(["prologue", "survival", "death"]);
  const tracks = Object.fromEntries(Object.entries(files).map(([scene, number]) =>
    [scene, { path: "assets/season-1/bgm/track-" + number + ".mp3", loop: !oneShot.has(scene) }]));
  // Populate path with the approved dedicated asset when it is supplied.
  tracks["diagnosis-emergency"] = { path: null, fallback: "emergency-2", loop: true };
  tracks.reference = { path: null };
  tracks.ending = { path: null };

  const transitions = {
    default: { inMs: 350, outMs: 300 },
    menu: { inMs: 500, outMs: 400 },
    prologue: { inMs: 450, outMs: 350 },
    "emergency-1": { inMs: 200, outMs: 250 },
    "emergency-2": { inMs: 200, outMs: 250 },
    diagnosis: { inMs: 420, outMs: 300 },
    "diagnosis-emergency": { inMs: 320, outMs: 300 },
    reasoning: { inMs: 480, outMs: 380 },
    reference: { inMs: 400, outMs: 280 },
    survival: { inMs: 650, outMs: 450 },
    death: { inMs: 850, outMs: 400, previousOutMs: 800, silenceMs: 250 }
  };

  // Read the existing patient-card and warning conditions. Music has no effect on the case.
  const rules = {
    1: g => [g.shock, g.turn >= 2 && !g.sourceTurn && (!g.abxTurn || g.turn === 4)],
    2: g => {
      const treatmentShown = g.steroid && g.steroid < g.turn;
      return [g.turn === 4 && !treatmentShown, g.turn === 2 || (g.turn === 3 && !treatmentShown)];
    },
    3: g => {
      const supported = g.firstTurns.t[1] && g.firstTurns.t[1] < g.turn;
      return [g.turn >= 3 && !supported, g.turn >= 2 && !supported];
    },
    4: g => [g.turn >= 3 && !g.oxygenTurn && !g.consultTurn && !g.strokeTurn && !g.t.has(4),
      g.turn >= 2 && (!g.oxygenTurn || (g.oxygenTurn > 2 && g.turn === g.oxygenTurn))],
    5: g => [false, g.turn >= 2 && !(g.turn >= 3 && !g.harm && [g.tx.electrolyte,g.tx.fluid].some(turn => turn && turn < g.turn))],
    6: g => [false, g.turn >= 2 && !g.surgeryTurn],
    7: g => {
      const decline = g.turn >= 2 && !g.safeInsulin && !g.tx.replace && !g.tx.rescue && !g.tx.handoff;
      return [(g.complication && !g.recovered) || (g.turn === 4 && decline), decline];
    },
    8: g => [(g.stroke && !g.strokeCare) || (g.heartFailure && !g.hfCare),
      g.severity > 0 && !g.improve && !g.tx.surgery && !g.strokeCare && !g.hfCare],
    9: g => [g.crisis && !g.rescue, g.turn >= 2 && g.met > 5 && !g.rescue],
    10: g => [g.crisis && !g.rescue, g.turn >= 3 && !g.rescue && !(g.dialysis && g.k < 5.5)],
    11: g => [g.sbp < 75 || g.glucose < 60, g.turn >= 2 && g.sbp < 100],
    12: g => [g.gcs < 10 || g.spo2 < 90 || g.k < 2.5,
      g.turn >= 2 && !(g.gcs >= 14 && g.p >= 1.8 && g.k >= 3.3 && g.mg >= 1.6)],
    13: g => [g.crash && !g.airway, g.turn >= 2 && !g.airway],
    14: g => [(g.crash && !g.rescued) || (!g.crash && !g.dialysis && g.turn >= 3 && g.k >= 6),
      g.turn >= 2 && !g.dialysis && !g.rescued && !(g.shift && g.k < 6)],
    15: g => [g.A.crash || (g.turn === 1 && !g.tx.shock) || g.A.gcs <= 10,
      g.A.stage >= 2 || g.B.stage >= 2],
    16: g => [false, g.harm || (g.turn === 4 && !(g.t.stop && g.t.stop <= 3))],
    17: g => [!(g.t.epi && g.t.support && (!g.needsRepeat || g.t.repeat)), false],
    18: g => [g.tension && !g.t.drain, !g.t.drain && g.turn >= 2],
    19: g => [g.critical && !g.t.vent, !g.t.vent && g.turn >= 2],
    20: g => [!(g.t.air && g.t.blood && g.t.neuro), false]
  };

  function encounter(id, saved) {
    const rule = rules[Number(id.slice(-3))];
    let episode = [1, 2].includes(saved?.episode) ? saved.episode : 0;
    let emergency = saved?.emergency === true && episode > 0;
    let scene;
    return {
      update(state) {
        if (!state.ended || !scene) {
          const [inEmergency, deterioration] = rule(state);
          if (inEmergency && !emergency) episode = episode % 2 + 1;
          emergency = Boolean(inEmergency);
          scene = emergency ? "emergency-" + episode : deterioration ? "deterioration" : "clinical";
        }
        return scene;
      },
      report: state => rule(state)[0] ? "diagnosis-emergency" : "diagnosis",
      save: () => ({ episode, emergency })
    };
  }

  return { tracks, transitions, encounter };
});
