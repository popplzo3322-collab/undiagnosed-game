const case001Scenes = (() => {
  "use strict";

  const template = document.getElementById("case001SceneImages");
  const patientSlot = document.getElementById("case001PatientScene");
  const patientScenes = {
    S1: 2, "S2-A": 5, "S3-A": 5, "S4-A": 6, "S2-B": 7, "S3-B": 7,
    "S4-B": 8, "S2-C": 9, "S3-C": 9, "S4-C": 9
  };
  const endingScenes = { A: 3, B: 8, A2: 12, C: 13, "D-shock": 14, D: 15 };
  let displayedPatientScene;
  let mealScene;

  function createFigure(number) {
    const figure = document.createElement("figure");
    figure.className = "case001-scene";
    const image = template.content.querySelector(`[data-case001-scene="${number}"]`).cloneNode();
    image.width = 960;
    image.height = 540;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => { figure.hidden = true; }, { once: true });
    figure.append(image);
    return figure;
  }

  function patientScene(state, patientCode) {
    if (state.ended) return;
    if (patientCode === "P-03") return 10;
    if (state.shock) return;
    if (state.shockResolved && state.events.some(event => event.turn === state.turn && event.title.startsWith("P-04 · "))) return 11;
    if (state.sourceTurn === state.turn) return 9;
    if (state.fluidTurn === state.turn) return 7;
    return patientScenes[patientCode.replace(/-R$/, "")];
  }

  function renderPatient(state, patientCode) {
    const number = patientScene(state, patientCode);
    if (number === displayedPatientScene) return;
    displayedPatientScene = number;
    if (number) patientSlot.replaceChildren(createFigure(number));
    else patientSlot.replaceChildren();
  }

  function renderHistory(journal, entries, heard) {
    if (!heard.has("H-02")) {
      mealScene = undefined;
      return;
    }
    const meal = entries.findIndex(entry => entry.title.startsWith("H-02 · "));
    if (meal !== -1) journal.children[meal].append(mealScene ??= createFigure(16));
  }

  function renderEnding(ending, id) {
    const number = endingScenes[id];
    if (number) ending.querySelector("h2").after(createFigure(number));
  }

  return { renderPatient, renderHistory, renderEnding };
})();
