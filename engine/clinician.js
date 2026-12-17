(function (root) {
  "use strict";

  const name = () => root.UGProgress.read().settings.clinician ?? "";
  const t = key => root.UGLocale.translator(root.UGProgress.read().settings.language)(key);
  let dialog;
  let accepted;
  let required = false;

  function open(onSave, mandatory = false) {
    accepted = onSave;
    required = mandatory;
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "ug-v1-dialog ug-clinician";
      dialog.setAttribute("aria-labelledby", "ug-clinician-title");
      dialog.addEventListener("cancel", event => { if (required) event.preventDefault(); });
      document.body.append(dialog);
    }
    const form = document.createElement("form");
    const mark = document.createElement("small");
    mark.textContent = root.UGBrand?.title ?? "UNDIAGNOSED";
    const title = document.createElement("h2");
    title.id = "ug-clinician-title";
    title.textContent = t(name() ? "clinicianChange" : "clinicianRegister");
    const hint = document.createElement("p");
    hint.textContent = t("clinicianHint");
    const label = document.createElement("label");
    label.textContent = t("clinicianName");
    const input = document.createElement("input");
    input.id = "ug-clinician-name";
    input.name = "clinician";
    input.autocomplete = "off";
    input.required = true;
    input.maxLength = 60;
    input.value = name();
    label.append(input);
    const save = document.createElement("button");
    save.className = "ug-btn";
    save.textContent = t(name() ? "clinicianChange" : "clinicianSave");
    form.append(mark, title, hint, label, save);
    if (!mandatory) form.append(root.UGUI.button(t("close"), () => dialog.close(), { className: "ug-btn" }));
    form.onsubmit = event => {
      event.preventDefault();
      const value = input.value.trim();
      if (![...value].length || [...value].length > 40) {
        input.setCustomValidity(t("clinicianName") + " · 1–40");
        input.reportValidity();
        return;
      }
      if (!root.UGProgress.settings({ clinician: value })) return;
      dialog.close();
      root.dispatchEvent(new Event("ug-clinician-changed"));
      accepted?.();
    };
    input.oninput = () => input.setCustomValidity("");
    dialog.replaceChildren(form);
    if (!mandatory) root.UGGuide?.settings(dialog,true);
    if (!dialog.open) dialog.showModal();
    input.focus();
  }

  function ensure(next) {
    if (name() || root.UGProgress.read().readOnly) { next?.(); return true; }
    open(next, true);
    return false;
  }

  function mount(parent) {
    if (!parent) return;
    const panel = document.createElement("span");
    panel.className = "ug-clinician-status";
    panel.appendChild(document.createElement("span"));
    panel.appendChild(root.UGUI.button(t("settings"), () => open(), { className:"ug-btn" }));
    const refresh = () => { panel.firstChild.textContent = t("clinician") + " · " + (name() || t("clinicianGuest")); };
    root.addEventListener("ug-clinician-changed", refresh);
    root.addEventListener("storage", refresh);
    refresh();
    parent.append(panel);
  }

  root.UGClinician = { name, mount, ensure };
})(globalThis);
