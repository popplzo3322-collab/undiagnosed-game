(function (root) {
  "use strict";

  const soundtrack = root.UGSeasonMusic;
  const positions = new Map();
  const finished = new Set();
  const monitorTracks = new Set(["clinical", "deterioration", "emergency-1", "emergency-2"]);
  const standard = soundtrack?.transitions.default ?? { inMs: 350, outMs: 300 };
  let music, context, gain, target, loaded;
  let enabled = false, pageVisible = true, volume = 0, envelope = 0, frame = 0, delay = 0, departure;
  let caseScene, formScene, reportScene, room = false, reference = false, generation = 0;

  const timing = scene => soundtrack?.transitions[scene] ?? standard;
  const visible = () => pageVisible && !document.hidden;
  const canPlay = () => enabled && visible() && volume > 0;
  const sameMedia = (a, b) => a?.url === b?.url && a?.loop === b?.loop;
  const sameScene = (a, b) => a?.key === b?.key && a?.generation === b?.generation;
  const completed = () => loaded?.generation === generation && finished.has(loaded.key);

  function syncMonitor() {
    const track = soundtrack?.tracks[loaded?.key];
    root.UGSFX?.setMusicMonitor?.(Boolean(music && !music.paused && canPlay() &&
      (monitorTracks.has(loaded?.key) || (!track?.path && monitorTracks.has(track?.fallback)))));
  }

  function level(value) {
    envelope = value;
    if (!music) return;
    const actual = Math.max(0, Math.min(1, volume * value));
    if (gain) gain.gain.value = actual;
    else music.volume = actual;
    music.muted = volume === 0;
  }

  function play() {
    if (loaded?.url && canPlay() && !completed() && !music.ended && music.paused) {
      music.play().catch(() => { /* A trusted gesture can retry browser-blocked playback. */ });
    }
  }

  function cancel() {
    cancelAnimationFrame(frame);
    clearTimeout(delay);
    frame = delay = 0;
    departure = undefined;
  }

  function ramp(to, duration, done) {
    const from = envelope, start = performance.now();
    function tick(now) {
      const part = Math.max(0, Math.min(1, (now - start) / duration));
      level(from + (to - from) * part);
      if (part < 1) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        done?.();
      }
    }
    if (!duration || from === to) { level(to); done?.(); }
    else frame = requestAnimationFrame(tick);
  }

  function media() {
    if (music) return music;
    music = new Audio();
    music.preload = "none";
    music.addEventListener("ended", () => {
      if (loaded?.generation === generation && music.ended) finished.add(loaded.key);
      syncMonitor();
    });
    music.addEventListener("playing", () => {
      if (sameScene(loaded, target)) fadeIn();
      syncMonitor();
    });
    for (const event of ["pause", "error"]) music.addEventListener(event, syncMonitor);
    return music;
  }

  function install(next) {
    if (loaded?.url && loaded.generation === generation) positions.set(loaded.key, music.currentTime);
    music?.pause();
    loaded = next;
    if (next.url && !completed()) {
      const audio = media();
      audio.loop = next.loop;
      if (audio.getAttribute("src") !== next.url) audio.src = next.url;
      const offset = positions.get(next.key) ?? 0;
      if (audio.currentTime !== offset || audio.ended) audio.currentTime = offset;
    }
    level(0);
    syncMonitor();
  }

  function fadeIn() {
    if (!canPlay() || !loaded?.url || completed() || delay) return;
    if (!music.paused && music.readyState >= music.HAVE_FUTURE_DATA) {
      if (!frame && envelope < 1) ramp(1, timing(loaded.key).inMs);
    } else play();
  }

  function select(next) {
    if (sameScene(target, next) && sameMedia(target, next)) return;
    cancel();
    target = next;
    if (loaded && sameMedia(loaded, next) && loaded.generation === next.generation) {
      loaded = next;
      fadeIn();
      syncMonitor();
      return;
    }
    function switchToNext() {
      install(next);
      const silenceMs = canPlay() ? timing(next.key).silenceMs : 0;
      if (silenceMs) delay = setTimeout(() => { delay = 0; fadeIn(); }, silenceMs);
      else fadeIn();
    }
    if (music && !music.paused && canPlay() && loaded?.url) {
      ramp(0, timing(next.key).previousOutMs ?? timing(loaded.key).outMs, switchToNext);
    } else switchToNext();
  }

  function apply() {
    const settings = root.UGProgress.read().settings;
    volume = settings.bgmVolume;
    root.UGSFX?.settings?.(settings);
    if (!canPlay()) {
      const navigate = departure;
      cancel();
      if (target && (!sameScene(loaded, target) || !sameMedia(loaded, target))) install(target);
      music?.pause();
      level(0);
      navigate?.();
    } else {
      level(envelope);
      if (sameScene(loaded, target) && !delay) fadeIn();
    }
    syncMonitor();
  }

  function updateCaseScene() {
    if (!caseScene) return;
    const key = reference ? "reference" : room ? "reasoning" : reportScene || formScene || caseScene;
    const track = soundtrack.tracks[key];
    const path = track.path ?? soundtrack.tracks[track.fallback]?.path;
    select({ key, url: path && "./" + path, loop: track.loop, generation });
  }

  function setSeasonTrack(next, form = false) {
    if (caseScene !== next) {
      generation++;
      positions.clear();
      finished.clear();
      caseScene = next;
    }
    enabled = true;
    formScene = form;
    updateCaseScene();
  }

  function beginMusic() {
    enabled = true;
    apply();
  }

  function activate(event) {
    if (!event.isTrusted || !music || (!loaded?.url && !target?.url)) return;
    if (!context) {
      const AudioContext = root.AudioContext ?? root.webkitAudioContext;
      try {
        if (AudioContext) {
          context = new AudioContext();
          const control = context.createGain();
          context.createMediaElementSource(music).connect(control);
          control.connect(context.destination);
          gain = control;
          music.volume = 1;
        }
      } catch {
        // Keep media-element volume when a browser cannot provide Web Audio.
      }
    }
    if (context?.state === "suspended" || context?.state === "interrupted") context.resume().catch(() => {});
    apply();
  }

  function fadeBeforeNavigation(event) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey ||
      event.metaKey || event.shiftKey || !music || music.paused || !canPlay() || envelope === 0) return;
    const link = event.target.closest?.("a[href]:not([download])");
    if (!link || (link.target && link.target !== "_self")) return;
    const current = new URL(root.location.href), next = new URL(link.href);
    if (current.protocol !== next.protocol || current.host !== next.host ||
      !/\/(?:index\.html|case\d{3}\.html|progress\.html)?$/.test(next.pathname) ||
      (current.pathname === next.pathname && current.search === next.search)) return;
    event.preventDefault();
    cancel();
    departure = () => root.location.assign(next.href);
    ramp(0, timing(loaded.key).outMs, () => {
      const navigate = departure;
      departure = undefined;
      navigate?.();
    });
  }

  for (const event of ["click", "keydown"]) root.addEventListener(event, activate);
  root.addEventListener("click", fadeBeforeNavigation);
  document.addEventListener("visibilitychange", apply);
  root.addEventListener("pagehide", () => { pageVisible = false; apply(); });
  root.addEventListener("pageshow", () => { pageVisible = true; apply(); });
  root.addEventListener("storage", apply);
  root.UGAudio = {
    apply,
    begin() { root.UGSFX?.begin(); beginMusic(); },
    beginMusic,
    stopMusic() { enabled = false; apply(); },
    setTrack(url, loop = true) { select({ key: "custom", url, loop, generation }); },
    setScene(next, ended) {
      room = next === "reasoning";
      root.UGSFX?.setScene(next, ended);
      updateCaseScene();
    },
    setReference(open) { reference = open; updateCaseScene(); },
    setFinalReport(next) { reportScene = next; updateCaseScene(); },
    setSeasonTrack,
    finishSeason(verdict) {
      if (!caseScene) return;
      reportScene = false;
      setSeasonTrack(verdict === "DECEASED" ? "death" : verdict === "SURVIVED" ? "survival" : "ending");
    },
    cue: id => root.UGSFX?.cue?.(id)
  };
  apply();
})(globalThis);
