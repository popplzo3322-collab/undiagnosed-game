(function (root) {
  "use strict";

  function button(text, click, { className = "", disabled = false, pressed } = {}) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = text;
    element.className = className;
    element.disabled = disabled;
    if (pressed !== undefined) element.setAttribute("aria-pressed", String(pressed));
    element.onclick = click;
    return element;
  }

  function actionButton(label, subtitle, cost, disabled, click, freeLabel) {
    const element = button("", click, { className: "ug-action", disabled });
    const left = document.createElement("span");
    const name = document.createElement("strong");
    const hint = document.createElement("small");
    const price = document.createElement("span");
    name.textContent = label;
    hint.textContent = subtitle;
    price.className = "action-cost";
    price.textContent = cost === 0 && freeLabel ? freeLabel : cost + " AP";
    left.append(name, hint);
    element.append(left, price);
    return element;
  }

  function referenceBook(nav, body, entries, selected, select, fallback = "") {
    nav.replaceChildren(...Object.keys(entries).map(key =>
      button(key, () => select(key), { className: key === selected ? "on" : "" })
    ));
    body.textContent = entries[selected] || fallback;
  }

  function prepareCase() {
    root.UGSFX?.reset();
    root.UGReports.close();
  }

  root.UGUI = { button, actionButton, referenceBook, prepareCase };
})(globalThis);
