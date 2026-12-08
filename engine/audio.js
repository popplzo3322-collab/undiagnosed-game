(function (root) {
  "use strict";

  let music;
  let active = false;

  function apply() {
    const settings = root.UGProgress.read().settings;
    root.UGSFX?.settings?.(settings);
    if (!music) return;
    music.volume = settings.bgmVolume;
    if (!active || document.hidden || settings.bgmVolume === 0) {
      music.pause();
    } else if (music.paused) {
      music.play().catch(() => { /* Some browsers require a user gesture. */ });
    }
  }

  function setTrack(url) {
    if (music) {
      music.pause();
      music.removeAttribute("src");
      music.load();
    }
    music = url ? new Audio(url) : null;
    if (music) {
      music.loop = true;
      music.preload = "none";
    }
    apply();
  }

  function begin() {
    active = true;
    root.UGSFX?.begin();
    apply();
  }

  document.addEventListener("visibilitychange", apply);
  root.addEventListener("pagehide", () => { active = false; music?.pause(); });
  root.addEventListener("storage", apply);
  root.UGAudio = { apply, begin, setTrack, cue: id => root.UGSFX?.cue?.(id) };
  apply();
})(globalThis);
