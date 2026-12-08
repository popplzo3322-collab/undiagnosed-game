(function () {
  "use strict";

  const extra = document.getElementById("additional-cases");
  const state = UGProgress.read();
  const language = state.settings.language;
  const tr = UGLocale.translator(language);

  for (const card of document.querySelectorAll(".world-case")) {
    const id = card.id === "chooseCase001" ? "001" : card.getAttribute("href")?.match(/case(\d+)\.html$/)?.[1];
    if (id && state.cases["case-" + id]?.clears) {
      const status = document.createElement("span");
      status.textContent = "✓ 클리어";
      card.appendChild(status);
    }
  }

  UGCatalog.load().then(catalog => {
    for (const pack of catalog.packages) {
      const entries = pack.cases.filter(entry => entry.path);
      if (!entries.length) continue;
      const heading = document.createElement("h3");
      heading.className = "world-difficulty";
      heading.textContent = pack.label?.[language] ?? pack.label?.ko ?? tr("demoCases");
      const cards = document.createElement("div");
      cards.className = "world-cases";
      for (const entry of entries) {
        const link = document.createElement("a");
        link.className = "world-case";
        link.href = UGCatalog.playUrl(entry.id);
        const title = document.createElement("strong");
        title.textContent = entry.title[language] ?? entry.title.ko;
        link.appendChild(title);
        const description = entry.summary?.[language] ?? entry.summary?.ko;
        if (description) {
          const text = document.createElement("span");
          text.textContent = description;
          link.appendChild(text);
        }
        if (state.cases[entry.id]?.clears) {
          const status = document.createElement("span");
          status.textContent = "✓ " + tr("cleared");
          link.appendChild(status);
        }
        cards.appendChild(link);
      }
      extra.append(heading, cards);
    }
  }).catch(() => { /* Original case links remain available independently of the catalog. */ });
})();
