/* Displays authored illustrations from a legacy case's existing state and records. */
function createLegacySceneView(templateId, { clues = {}, endings }) {
  const template = document.getElementById(templateId);
  const currentScenes = new WeakMap();
  const journalFigures = new WeakMap();

  function createFigure(number) {
    const figure = document.createElement("figure");
    figure.className = "case-scene";
    const image = template.content.querySelector(`[data-scene="${number}"]`).cloneNode();
    image.width = 960;
    image.height = 540;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => { figure.hidden = true; }, { once: true });
    figure.append(image);
    return figure;
  }

  function show(slot, number) {
    if (currentScenes.get(slot) === number) return;
    currentScenes.set(slot, number);
    if (number) slot.replaceChildren(createFigure(number));
    else slot.replaceChildren();
  }

  function renderJournal(journal, entries) {
    for (const [index, entry] of entries.entries()) {
      const number = clues[entry.title.split(" ", 1)[0]];
      if (!number) continue;
      if (!journalFigures.has(entry)) journalFigures.set(entry, createFigure(number));
      journal.children[index].append(journalFigures.get(entry));
    }
  }

  function renderEnding(result, key) {
    const number = endings[key];
    if (number) result.prepend(createFigure(number));
  }

  function showEnding(slot, key) {
    show(slot, endings[key]);
  }

  return { show, renderJournal, renderEnding, showEnding };
}
