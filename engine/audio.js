(function (root) {
  "use strict";

  let music;
  let active = false;
  let fade = 0;
  let scene = "clinical";

  function apply() {
    const settings = root.UGProgress.read().settings;
    root.UGSFX?.settings?.(settings);
    if (!music) return;
    if (fade && !document.hidden && settings.bgmVolume > 0) {
      music.volume = Math.min(music.volume, settings.bgmVolume);
      return;
    }
    cancelAnimationFrame(fade);
    fade = 0;
    music.volume = settings.bgmVolume;
    if (scene === "reasoning" || !active || document.hidden || settings.bgmVolume === 0) {
      music.pause();
    } else if (music.paused) {
      music.play().catch(() => { /* Some browsers require a user gesture. */ });
    }
  }

  function setTrack(url) {
    cancelAnimationFrame(fade);
    fade = 0;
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

  function beginMusic() {
    cancelAnimationFrame(fade);
    fade = 0;
    active = true;
    apply();
  }

  function begin() {
    root.UGSFX?.begin();
    beginMusic();
  }

  function stopMusic() {
    active = false;
    cancelAnimationFrame(fade);
    fade = 0;
    music?.pause();
  }

  function fadeOut() {
    active = false;
    cancelAnimationFrame(fade);
    fade = 0;
    if (!music || music.paused || document.hidden) return;
    const startingVolume = music.volume;
    const start = performance.now();
    const duration = 800;
    function lowerVolume(now) {
      const remaining = Math.max(0, 1 - (now - start) / duration);
      music.volume = Math.min(music.volume, startingVolume * remaining);
      if (remaining > 0) fade = requestAnimationFrame(lowerVolume);
      else stopMusic();
    }
    fade = requestAnimationFrame(lowerVolume);
  }

  function setScene(next, ended) {
    scene = next;
    root.UGSFX?.setScene(next, ended);
    apply();
  }

  document.addEventListener("visibilitychange", apply);
  root.addEventListener("pagehide", stopMusic);
  root.addEventListener("storage", apply);
  root.UGAudio = { apply, begin, beginMusic, stopMusic, fadeOut, setTrack, setScene, cue: id => root.UGSFX?.cue?.(id) };
  apply();
})(globalThis);
