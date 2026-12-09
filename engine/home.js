(function () {
  "use strict";

  const target = document.getElementById("case-packages");
  const screen = document.getElementById("worldScreen");
  const language = UGProgress.read().settings.language;
  const tr = UGLocale.translator(language);
  const local = field => field?.[language] ?? field?.ko;

  function text(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  }

  function cardFor(entry, sequence, progress) {
    const available = sequence.available(entry.id, progress);
    const inPage = entry.id === "case-001";
    const card = document.createElement(inPage || !available ? "button" : "a");
    card.className = "world-case";
    card.dataset.caseId = entry.id;
    card.classList.toggle("world-case-locked", !available);
    if (card.tagName === "A") card.href = UGCatalog.caseUrl(entry);
    else {
      card.type = "button";
      card.disabled = !available;
    }
    if (inPage) card.id = "chooseCase001";
    if (entry.thumbnail) {
      const visual = document.createElement("div");
      visual.className = "world-case-visual";
      const image = document.createElement("img");
      image.src = UGCatalog.asset(entry.thumbnail);
      image.alt = "";
      image.className = "world-case-image";
      visual.appendChild(image);
      if (!available) {
        const icon = text("span", "🔒");
        icon.className = "world-case-image-lock";
        icon.setAttribute("aria-hidden", "true");
        visual.appendChild(icon);
      }
      card.appendChild(visual);
    }
    const number = UGCaseFlow.caseLabel(entry);
    const heading = [number, local(entry.context)].filter(Boolean).join(" · ");
    if (heading) card.appendChild(text("small", heading));
    card.appendChild(text("strong", local(entry.title)));
    if (entry.difficulty) card.appendChild(text("small", local(entry.difficulty)));
    if (entry.summary) card.appendChild(text("span", local(entry.summary)));
    if (!available) card.appendChild(text("span", "🔒 " + tr("caseLocked")));
    else if (progress.cases[entry.id]?.clears) card.appendChild(text("span", "✓ " + tr("cleared")));
    return card;
  }

  UGCatalog.load().then(catalog => {
    const sequence = UGCaseFlow.createSequence(catalog);
    function render() {
      const progress = UGProgress.readPersisted();
      target.replaceChildren(...UGCatalog.publishedPackages(catalog).flatMap(pack => {
        const heading = text("h3", local(pack.label));
        heading.className = "world-difficulty";
        const cards = document.createElement("div");
        cards.className = "world-cases";
        cards.dataset.packageId = pack.id;
        cards.append(...UGCatalog.orderedCases(pack).map(entry => cardFor(entry, sequence, progress)));
        return [heading, cards];
      }));
      showReveals();
    }

    function showReveals() {
      if (screen.classList.contains("hidden")) return;
      const ids = new Set(UGCaseFlow.takeReveals());
      for (const card of target.querySelectorAll(".world-case:not(:disabled)")) {
        if (ids.has(card.dataset.caseId)) card.classList.add("world-case-reveal");
      }
    }

    render();
    new MutationObserver(showReveals).observe(screen, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("pageshow", event => { if (event.persisted) render(); });
    window.addEventListener("case-progress-changed", render);
    window.addEventListener("storage", event => { if (event.key === "misdiagnosed.progress" || event.key === null) render(); });
  }).catch(() => {
    target.textContent = tr("loadError");
  });
})();
