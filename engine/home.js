(function () {
  "use strict";

  const target = document.getElementById("case-packages");
  const screen = document.getElementById("worldScreen");
  const language = UGProgress.read().settings.language;
  const tr = UGLocale.translator(language);
  const local = field => field?.[language] ?? field?.ko;
  if (location.protocol === "file:") {
    target.textContent = tr("caseFileHelp");
    return;
  }

  if (window.UGClinician) {
    const toolbar = document.createElement("div");
    toolbar.className = "ug-v1-actions";
    screen.querySelector(".world-subtitle")?.after(toolbar);
    UGClinician.mount(toolbar);
    UGClinician.ensure();
  }

  const visibleCards = new WeakSet();
  const revealObserver = new IntersectionObserver(entries => {
    for (const { target: card, intersectionRatio } of entries) {
      if (intersectionRatio < .15) visibleCards.delete(card);
      else {
        visibleCards.add(card);
        reveal(card);
      }
    }
  }, { root: screen, threshold: .15 });

  function reveal(card) {
    if (!card.isConnected || screen.classList.contains("hidden") || !visibleCards.has(card) ||
        !card.classList.contains("world-case-pending-reveal")) return;
    const image = card.querySelector(".world-case-image");
    if (image && (!image.complete || !image.naturalWidth)) return;
    card.querySelector(".world-case-image-lock")?.remove();
    card.classList.replace("world-case-pending-reveal", "world-case-reveal");
    revealObserver.unobserve(card);
    UGCaseFlow.consumeReveal(card.dataset.caseId);
  }

  function text(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  }

  function cardFor(entry, sequence, progress, pending) {
    const available = sequence.available(entry.id, progress);
    const awaitingReveal = available && pending.has(entry.id);
    const inPage = entry.id === "case-001";
    const card = document.createElement(inPage || !available ? "button" : "a");
    card.className = "world-case";
    card.dataset.caseId = entry.id;
    card.classList.toggle("world-case-locked", !available);
    card.classList.toggle("world-case-pending-reveal", awaitingReveal);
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
      image.alt = "";
      image.width = 480;
      image.height = 270;
      image.loading = "lazy";
      image.decoding = "async";
      image.className = "world-case-image";
      image.addEventListener("load", () => reveal(card));
      image.addEventListener("error", () => {
        visual.remove();
        reveal(card);
      }, { once: true });
      if (entry.thumbnailLarge) {
        image.sizes = "auto, (max-width: 580px) calc(100vw - 112px), (max-width: 832px) calc(46vw - 62px), 319px";
        image.srcset = UGCatalog.asset(entry.thumbnail) + " 480w, " + UGCatalog.asset(entry.thumbnailLarge) + " 960w";
      }
      image.src = UGCatalog.asset(entry.thumbnail);
      visual.appendChild(image);
      if (!available || awaitingReveal) {
        const icon = document.createElement("span");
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
      const pending = new Set(UGCaseFlow.pendingReveals());
      revealObserver.disconnect();
      target.replaceChildren(...UGCatalog.publishedPackages(catalog).flatMap(pack => {
        const heading = text("h3", local(pack.label));
        heading.className = "world-difficulty";
        const cards = document.createElement("div");
        cards.className = "world-cases";
        cards.dataset.packageId = pack.id;
        cards.append(...UGCatalog.orderedCases(pack).map(entry => cardFor(entry, sequence, progress, pending)));
        return [heading, cards];
      }));
      for (const card of target.querySelectorAll(".world-case-pending-reveal")) {
        revealObserver.observe(card);
      }
    }

    render();
    window.addEventListener("pageshow", event => { if (event.persisted) render(); });
    window.addEventListener("case-progress-changed", render);
    window.addEventListener("storage", event => { if (event.key === "misdiagnosed.progress" || event.key === null) render(); });
  }).catch(() => {
    const message = text("p", tr("caseListLoadError"));
    message.setAttribute("role", "alert");
    target.replaceChildren(message, UGUI.button(tr("caseListRetry"), () => location.reload(), { className: "button" }));
  });
})();
