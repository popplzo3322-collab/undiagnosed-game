const case002Scenes = (() => {
  "use strict";

  const template = document.getElementById("case002SceneImages");
  const patientSlot = document.getElementById("case002PatientScene");
  const patientScenes = { S1: 3, S2: 5, "S3-A": 6, "S3-B": 7, "S4-A": 8, "S4-B": 9, "S4-C": 10 };
  const endingScenes = { A: 10, B: 13, C: 14, D: 15, "D-respiratory-failure": 16 };
  const treatmentScenes = new Map([["진행 · " + T[6], 11], ["진행 · " + T[8], 12]]);
  const journalFigures = new WeakMap();
  let displayedPatientScene;

  function createFigure(number) {
    const figure = document.createElement("figure");
    figure.className = "case002-scene";
    const image = template.content.querySelector(`[data-case002-scene="${number}"]`).cloneNode();
    image.width = 960;
    image.height = 540;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => { figure.hidden = true; }, { once: true });
    figure.append(image);
    return figure;
  }

  function renderPatient(code) {
    const number = patientScenes[code];
    if (number === displayedPatientScene) return;
    displayedPatientScene = number;
    if (number) patientSlot.replaceChildren(createFigure(number));
    else patientSlot.replaceChildren();
  }

  function renderJournal(journal, entries) {
    const motherInterview = entries.find(entry => /^H-\d{2} · /.test(entry.title) && entry.body.includes("보호자:"));
    for (const [index, entry] of entries.entries()) {
      const number = entry === motherInterview ? 4 : treatmentScenes.get(entry.title);
      if (!number) continue;
      if (!journalFigures.has(entry)) journalFigures.set(entry, createFigure(number));
      journal.children[index].append(journalFigures.get(entry));
    }
  }

  function renderEnding(ending, id) {
    const number = endingScenes[id];
    if (number) ending.querySelector("h2").after(createFigure(number));
  }

  return { renderPatient, renderJournal, renderEnding };
})();
