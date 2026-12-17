(function (root) {
  "use strict";

  const classify = [
    /약물|항생제|항균|약리|복약/,
    /검사|판독|CBC|혈액검사|활력징후|영상/,
    /감별/,
    /합병증|부작용/,
    /병태|순환|전해질|호르몬|대사|면역반응/
  ];
  const categories = [4, 3, 5, 2, 1];

  function create(season, source, tr) {
    const catalog = tr("bookLabels").split("|");
    const pages = Object.entries(source ?? {}).flatMap(([label, entry], index) => {
      const category = categories[classify.findIndex(pattern => pattern.test(label + " " + entry.title))] ?? 0;
      const groups = entry.body.split(/\n\n+/);
      const chunks = [];
      let text = "";
      for (const group of groups) {
        if (text && text.length + group.length > 1500) { chunks.push(text); text = ""; }
        text += (text ? "\n\n" : "") + group;
      }
      if (text) chunks.push(text);
      return chunks.map((body, part) => ({ id: `${index}-${part}`, label, title: entry.title, body, category }));
    });
    const terms = Object.values(root.UGDiagnosticData?.concepts ?? {}).filter(item =>
      pages.some(page => page.title.includes(item.names.ko) || page.body.includes(item.names.ko)));
    const glossary = terms.map(item => [item.names.ko, item.names.en, item.names.ja].filter(Boolean).join(" · ")).join("\n");
    if (glossary) pages.push({id:"glossary", label:catalog[6], title:tr("bookLanguage"), body:glossary, category:6 });
    pages.sort((a, b) => a.category - b.category);
    const saved = root.UGProgress.read().settings.reference?.[season];
    let index = Math.max(0, pages.findIndex(page => page.id === saved?.page));
    const bookmarks = new Set(saved?.bookmarks ?? []);

    const make = (tag, text, className) => {
      const element = document.createElement(tag);
      if (text) element.textContent = text;
      if (className) element.className = className;
      return element;
    };
    const button = (key, fn) => root.UGUI.button(tr(key), fn, { className:"ug-btn" });
    const save = () => root.UGProgress.settings({reference:{season,page:pages[index]?.id ?? "",bookmarks:[...bookmarks]}});
    const dialog = make("dialog", "", "ug-v1-dialog ug-reference-dialog");
    dialog.setAttribute("aria-labelledby","ug-reference-title");
    const header = make("header");
    const title = make("h2",tr("bookTitle"));
    title.id = "ug-reference-title";
    const search = make("input");
    search.type = "search";
    search.placeholder = tr("bookSearch");
    search.setAttribute("aria-label", tr("bookSearch"));
    const tab = make("div","","ug-v1-actions");
    const result = make("nav","","ug-book-index");
    const spread = make("section","","ug-book-spread");
    const toolbar = make("footer","","ug-v1-actions");
    const previous = button("bookPrevious", () => jump(index - 1,"page-back"));
    const next = button("bookNext", () => jump(index + 1,"page"));
    const star = button("bookPin", () => {
      const id = pages[index]?.id;
      if (!id) return;
      if (bookmarks.has(id)) bookmarks.delete(id); else bookmarks.add(id);
      save(); draw();
    });
    const leaf = make("span");
    toolbar.append(previous,leaf,next,star);
    let listing = "contents";
    tab.append(button("bookContents", () => { listing = "contents"; drawIndex(); }),
      button("bookSaved", () => { listing = "bookmarks"; search.value = ""; drawIndex(); }));
    header.append(title,search,button("close", () => dialog.close()));
    dialog.append(header,tab,result,spread,toolbar);
    document.body.append(dialog);

    function drawIndex() {
      let last = -1;
      const query = root.UGDiagnosticModel.normalize(search.value);
      const visible = pages.flatMap((page,i) => {
        if (listing === "bookmarks" && !bookmarks.has(page.id)) return [];
        if (query) {
          const related = terms.filter(item => page.body.includes(item.names.ko) || page.title.includes(item.names.ko));
          const searchable = root.UGDiagnosticModel.normalize(page.title + page.body +
            related.flatMap(item => [...Object.values(item.names), ...item.aliases]).join(" "));
          if (!searchable.includes(query)) return [];
        }
        const row = root.UGUI.button(page.title, () => jump(i, "page"), { className:"ug-book-index-item" });
        row.toggleAttribute("aria-current", i === index);
        const category = last !== page.category ? [make("strong",catalog[page.category])] : [];
        last = page.category;
        return [...category,row];
      });
      result.replaceChildren(...(visible.length ? visible : [make("p",tr("bookNone"))]));
    }

    function draw() {
      const current = pages[index];
      const second = pages[index + 1];
      spread.replaceChildren(...[current, second].map(page => {
        const content = make("article");
        if (!page) return content;
        content.append(make("small",catalog[page.category]), make("h3",page.title), make("p",page.body));
        const mentions = terms.filter(item => (page.title + page.body).includes(item.names.ko));
        const relatives = terms.filter(item => mentions.some(term => term.parent === item.id || item.parent === term.id))
          .map(item => item.names.ko);
        const conceptLinks = pages.filter(item => item.title !== page.title && relatives.some(name => (item.title + item.body).includes(name)));
        const siblings = pages.filter(item => item.category === page.category && item.title !== page.title);
        const related = (conceptLinks.length ? conceptLinks : siblings).slice(0,3);
        if (related.length) {
          const links = make("div","","ug-book-related");
          links.append(make("small",tr(conceptLinks.length ? "bookRelated" : "bookSameTopic")), ...related.map(item =>
            root.UGUI.button(item.title, () => jump(pages.indexOf(item),"page"), { className:"ug-book-index-item" })));
          content.append(links);
        }
        return content;
      }));
      leaf.textContent = `${Math.min(index + 1,pages.length)} / ${pages.length}`;
      previous.disabled = index === 0;
      next.disabled = index >= pages.length - 1;
      star.disabled = !current;
      star.textContent = tr(bookmarks.has(current?.id) ? "bookUnpin" : "bookPin");
      drawIndex();
    }
    function jump(target, audio) {
      if (!pages[target] || target === index) return;
      index = target;
      save();
      draw();
      if (!root.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        spread.animate([{opacity:.55,transform:"translateX(6px)"},{opacity:1,transform:"translateX(0)"}],150);
      }
      root.UGSFX?.interface?.(audio);
    }

    search.oninput = () => { listing = "contents"; drawIndex(); };
    dialog.addEventListener("close", () => {
      if (!dialog.open) root.UGAudio?.setReference(false);
      root.UGSFX?.interface?.("book-close");
    });
    return () => {
      if (dialog.open) return;
      draw();
      dialog.showModal();
      root.UGGuide?.offer("book");
      root.UGAudio?.setReference(true);
      root.UGSFX?.interface?.("book-open");
    };
  }
  root.UGReferenceBook = { create };
})(globalThis);
