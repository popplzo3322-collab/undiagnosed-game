(function (root) {
  "use strict";

  function audioPanel(anchor, translate, languages, onLanguage) {
    const anchors = Array.isArray(anchor) ? anchor : [anchor];
    let invoker = anchors[0];
    let panel = document.getElementById("game-audio-panel");
    if (panel) panel.remove();
    panel = document.createElement("dialog");
    panel.id = "game-audio-panel";
    panel.className = "game-settings";
    panel.setAttribute("aria-label", translate("sound"));
    panel.addEventListener("close", () => invoker.focus());
    const fields = {};

    function field(label, input) {
      const row = document.createElement("label");
      const title = document.createElement("span");
      title.textContent = label;
      row.append(title, input);
      panel.appendChild(row);
    }

    for (const [key, label] of [["bgmVolume", "music"], ["sfxVolume", "effects"]]) {
      const input = document.createElement("input");
      input.type = "range";
      input.min = 0;
      input.max = 100;
      input.oninput = () => {
        root.UGProgress.settings({ [key]: Number(input.value) / 100 });
        root.UGAudio.apply();
      };
      fields[key] = input;
      field(translate(label), input);
    }

    if (languages && Object.keys(languages).length > 1) {
      const select = document.createElement("select");
      for (const [id, name] of Object.entries(languages)) select.add(new Option(name, id));
      select.onchange = () => {
        if (!root.UGProgress.settings({ language: select.value })) return;
        panel.close();
        onLanguage(select.value);
      };
      fields.language = select;
      field(translate("language"), select);
    }

    panel.appendChild(root.UGUI.button(translate("close"), () => panel.close(), { className: "ug-btn" }));
    document.body.appendChild(panel);
    for (const button of anchors) {
      button.textContent = translate("sound");
      button.onclick = () => {
        invoker = button;
        const settings = root.UGProgress.read().settings;
        for (const key of ["bgmVolume", "sfxVolume"]) fields[key].value = Math.round(settings[key] * 100);
        if (fields.language) fields.language.value = settings.language in languages ? settings.language : document.documentElement.lang;
        panel.showModal();
      };
    }
  }

  root.UGSettings = { audioPanel };
  const soundToggle = document.getElementById("ugSoundToggle");
  if (soundToggle && !document.getElementById("data-case")) {
    const anchor = root.UGUI.button("", null, { className: soundToggle.className });
    soundToggle.after(anchor);
    const menu = document.getElementById("worldSoundSettings");
    const anchors = menu ? [anchor, menu] : [anchor];
    const start = root.UGSeasonMusic && (document.getElementById("startCase") ?? document.getElementById("start"));
    if (start) {
      const intro = root.UGUI.button("", null, { className: "ug-btn" });
      intro.id = "introSoundSettings";
      start.before(intro);
      anchors.push(intro);
    }
    audioPanel(anchors, root.UGLocale.translator("ko"));
  }
})(globalThis);
