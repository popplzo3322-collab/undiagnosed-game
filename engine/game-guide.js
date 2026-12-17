(function (root) {
  "use strict";

  const key = "undiagnosed.guide.v1";
  const t = root.UGGuideLocales[root.UGProgress.read().settings.language] ?? root.UGGuideLocales.ko;
  const topics = Object.keys(t.topics);
  const pc = matchMedia("(min-width: 1000px) and (min-height: 600px)");
  const node = (tag, cls, label) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label) el.textContent = label;
    return el;
  };
  const button = (label, fn, cls) => {
    const el = node("button", cls, label);
    el.type = "button";
    el.onclick = fn;
    return el;
  };
  let enabled = true, seen = new Set(), temporary = false;
  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      enabled = data?.enabled !== false;
      seen = new Set(Array.isArray(data?.seen) ? data.seen : []);
    } catch { /* Missing or damaged preferences never prevent play. */ }
  }
  load();
  root.addEventListener("storage", e => { if (e.key === key) load(); });
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify({enabled,seen:[...seen]}));
      temporary = false;
    } catch { temporary = true; }
  }
  function mark(id) { seen.add(id); persist(); }
  const wants = id => pc.matches && enabled && !seen.has(id);
  function modal(cls, title) {
    const dialog = node("dialog", "guide-ui " + cls);
    dialog.setAttribute("aria-label",title);
    document.body.append(dialog);
    dialog.addEventListener("close", () => dialog.remove(), {once:true});
    return dialog;
  }
  function settings(panel, withGuide) {
    const box = node("div","guide-settings guide-ui");
    const toggle = node("input");
    toggle.type = "checkbox";
    const label = node("label");
    label.append(toggle, t.enable);
    const status = node("small");
    status.setAttribute("role","status");
    const refresh = () => {
      toggle.checked = enabled;
      status.textContent = temporary ? t.temporary : "";
    };
    refresh();
    toggle.onchange = () => { enabled = toggle.checked; persist(); refresh(); };
    const reset = button(t.reset, () => {
      seen.clear(); persist(); refresh();
      if (!temporary) status.textContent = t.resetDone;
    });
    const replay = button(t.replay, () => {
      panel.close();
      document.querySelector(".guide-manual[open]")?.close();
      practice();
    });
    replay.disabled = !!sandbox?.active();
    box.append(node("strong","",t.settings),label,reset,replay);
    if (withGuide) box.append(button(t.guide, () => { panel.close(); show(); }));
    box.append(status);
    panel.append(box);
  }

  function show(topic = "start") {
    const panel = modal("guide-manual", t.guide);
    const header = node("header");
    header.append(node("small","","UNDIAGNOSED  /  EMR"),node("h2","",t.guide),button(t.settings, () => {
      const prefs = modal("guide-prefs", t.settings);
      settings(prefs, false);
      prefs.append(button(t.close, () => prefs.close()));
      prefs.showModal();
    }),button(t.close, () => panel.close()));
    const nav = node("nav");
    nav.setAttribute("aria-label",t.contents);
    const body = node("article");
    body.setAttribute("aria-live","polite");
    const number = i => String(i+1).padStart(2,"0");
    const choices = topics.map((name,i) => button(number(i)+"   "+t.topics[name][0], () => read(i)));
    nav.append(...choices);
    function read(index) {
      const [title,lead,flow,...copy] = t.topics[topics[index]];
      choices.forEach((b,i) => b.setAttribute("aria-current", String(i === index)));
      const steps = node("ol");
      steps.setAttribute("aria-label",t.controls);
      if (topics[index] === "start") {
        steps.className = "guide-layout";
        flow.forEach((label,i) => {
          const region = node("li","",label);
          region.append(node("span","",t.layout[i]));
          steps.append(region);
        });
      } else {
        for (const item of flow) steps.append(node("li","",item));
      }
      const pager = node("footer");
      if (index) pager.append(button("‹  "+t.prev, () => read(index-1)));
      if (index < topics.length-1) pager.append(button(t.next+"  ›", () => read(index+1)));
      body.replaceChildren(node("small","",number(index)+"  /  "+topics.length),node("h3","",title),
        node("strong","",lead),steps,...copy.map(p => node("p","",p)));
      if (topics[index] === "room" && !sandbox?.active()) body.append(button(t.practice, () => { panel.close(); practice(); },"guide-primary"));
      body.append(pager);
      body.scrollTop = 0;
      choices[index].scrollIntoView({block:"nearest"});
    }
    panel.append(header,nav,body);
    panel.showModal();
    read(topics.indexOf(topic));
  }

  function icon(parent, topic) {
    const help = button("?", () => show(topic), "ug-btn guide-icon guide-ui");
    help.setAttribute("aria-label",t.help);
    help.title = t.guide;
    parent.append(help);
  }

  // The highlighted rectangle is a visual cutout. The modal still owns all input.
  const targets = {
    start:[".ug-patient",".ug-stats","#tabs"],
    action:["#tabs",".ug-stats"],
    result:[".pc-emr-tabs",".pc-emr-tabs"],
    room:[".cr-inventory",".cr-toolbar"],
    book:[".ug-reference-dialog input[type=search]",".ug-reference-dialog header"],
    report:[".ug-diagnostic-dialog fieldset input",".ug-diagnostic-dialog .ug-signature canvas"],
    ending:[".pc-emr-head",".pc-emr-tabs"]
  };
  const queue = [];
  let tour, urgent, sandbox, room, inEmergency = false;
  function offer(id) {
    if (!wants(id) || queue.includes(id)) return;
    queue.push(id);
    queueMicrotask(present);
  }
  function present() {
    if (tour || sandbox?.active() || !queue.length) return;
    const id = queue.shift();
    if (!wants(id)) return present();
    if (inEmergency && ["action","result","start"].includes(id)) return present();
    if (id === "ending" && document.querySelector(".ug-emr[open]")) {
      document.querySelector(".ug-emr[open]").addEventListener("close", () => {
        if (!document.querySelector("#ending.hidden")) offer(id);
      },{once:true});
      return;
    }
    mark(id);
    const panel = modal("guide-tour",t.first);
    tour = panel;
    panel.dataset.topic = id;
    const highlight = node("div","guide-highlight");
    const box = node("section");
    panel.append(highlight,box);
    const pages = t.tours[id];
    const report = id === "report" && document.querySelector(".ug-diagnostic-dialog[open]");
    const initialScroll = report?.scrollTop;
    let page = 0;
    function position() {
      const result = document.querySelector("#labmodal:not(.hidden) .ug-report-head");
      const anchor = result && ["action","result"].includes(id) ? result :
        document.querySelector(targets[id][page]);
      if (report) {
        if (page) anchor?.scrollIntoView({block:"center",behavior:"instant"});
        else report.scrollTop = initialScroll;
      }
      const rect = anchor?.getBoundingClientRect();
      const valid = rect && rect.width && rect.height && rect.top >= 0 && rect.bottom <= innerHeight;
      const r = valid ? rect : {left:innerWidth/2,top:innerHeight/2,width:0,height:0,right:innerWidth/2,bottom:innerHeight/2};
      const gap = 20, w = box.offsetWidth, h = box.offsetHeight;
      Object.assign(highlight.style,{left:r.left-4+"px", top:r.top-4+"px",width:r.width+8+"px",height:r.height+8+"px"});
      highlight.style.borderWidth = valid ? "2px" : "0";
      let x = r.left + (r.width-w)/2, y = r.top + (r.height-h)/2;
      if (valid) {
        if (r.bottom+h+gap*2 < innerHeight) y = r.bottom+gap;
        else if (r.right+w+gap*2 < innerWidth) x = r.right+gap;
        else if (r.left > w+gap*2) x = r.left-w-gap;
        else y = r.top-h-gap;
      }
      box.style.left = Math.max(gap,Math.min(innerWidth-w-gap,x))+"px";
      box.style.top = Math.max(gap,Math.min(innerHeight-h-gap,y))+"px";
    }
    function draw() {
      const [title,copy] = pages[page];
      const header = node("header");
      header.append(node("small","",t.first+"   "+(page+1)+" / "+pages.length),button(t.close, () => panel.close()));
      const footer = node("footer");
      const skip = button(t.skip, () => { enabled = false; persist(); panel.close(); },"guide-skip");
      skip.title = t.skipHint;
      footer.append(skip);
      if (page) footer.append(button(t.prev, () => { page--; draw(); }));
      if (id === "room") footer.append(button(t.practice, () => panel.close("practice"), "guide-primary"));
      if (!page || id !== "room") footer.append(button(page === pages.length-1 ? t.done : t.next, () => {
        if (++page === pages.length) panel.close();
        else draw();
      },id === "room" ? "" : "guide-primary"));
      box.replaceChildren(header,node("h3","",title),node("p","",copy),footer);
      position();
      footer.lastChild.focus({preventScroll:true});
    }
    panel.addEventListener("close", () => {
      root.removeEventListener("resize",position);
      if (report) report.scrollTop = initialScroll;
      tour = null;
      if (panel.returnValue === "practice") practice();
      else present();
    });
    panel.showModal();
    draw();
    root.addEventListener("resize",position);
  }

  function clinical(state, emergency) {
    inEmergency = emergency && !state.ended;
    if (!inEmergency) { urgent?.remove(); urgent = null; }
    if (inEmergency && wants("urgent")) {
      mark("urgent");
      urgent = node("aside","guide-urgent guide-ui");
      urgent.setAttribute("role","status");
      urgent.append(node("span","",t.emergency),button(t.close, () => urgent.remove()));
      document.querySelector(".ug-patient").prepend(urgent);
    }
    const reports = state.reportList ?? state.reports ?? state.labs ?? [];
    if (!inEmergency && wants("result") && reports.some(item => item.type !== "record" &&
        !/의무기록|환자 제공 기록/.test(item.sample ?? "") &&
        [undefined,"done","preliminary"].includes(item.status))) offer("result");
  }

  function practice() {
    if (sandbox?.active()) return;
    mark("room");
    let training = 0;
    const complete = new Set();
    sandbox ??= root.UGReasoningRoom.mount({
      main:document.querySelector("main"), id:"practice", practice:t,
      getBoard() {
        const board = root.UGReasoningData.create();
        board.turn = 1;
        board.acquired = t.clues.map(([title,text],i) => ({id:"clue-"+i,turn:1,type:t.recordType,title,text}));
        return board;
      },
      update() {}
    });
    const layer = document.querySelector(".cr-practice");
    const strip = node("div","guide-lesson guide-ui");
    const title = node("strong"), copy = node("span"), count = node("small");
    const prev = button(t.prev, () => { training--; draw(); });
    const next = button(t.next, () => {
      if (training === t.steps.length-1) sandbox.close(true);
      else { training++; draw(); }
    });
    const controls = node("div");
    controls.append(prev,next,button(t.quit, () => sandbox.close()));
    strip.append(count,title,copy,controls);
    layer.querySelector(".cr-header").after(strip);
    const goals = [[],["place"],["detail"],["note-pin"],["move-clue","move-note"],["pair"],
      ["select","link-delete"],["in","out"],["pan"],["map","fit"],["arrange","undo"],[]];
    const hints = [".cr-inventory",".cr-inventory-list",".cr-card:not(.cr-note)",".cr-toolbar > :first-child",
      ".cr-grip",".cr-card-actions",".cr-marker",".cr-zoom",".cr-viewport",".cr-map-area","[data-lesson=arrange]",".cr-exit"];
    function draw() {
      count.textContent = t.exercise+"   "+(training+1)+" / "+t.steps.length;
      [title.textContent,copy.textContent] = t.steps[training];
      if (training === t.steps.length-1) title.textContent = layer.querySelector(".cr-exit").textContent;
      prev.disabled = training === 0;
      const ready = goals[training].every(goal => complete.has(goal));
      next.textContent = training === t.steps.length-1 ? layer.querySelector(".cr-exit").textContent : ready ? t.next : t.skipStep;
      next.classList.toggle("guide-primary",ready);
      if (ready && goals[training].length) count.textContent += "  ✓";
      layer.querySelectorAll(".guide-focus").forEach(n => n.classList.remove("guide-focus"));
      layer.querySelectorAll(hints[training]).forEach(n => n.classList.add("guide-focus"));
    }
    sandbox.open(false, action => {
      if (action === "exit" || action === "finish") {
        strip.remove();
        if (action === "finish" && room?.active()) room.close();
        present();
        return;
      }
      if (action === "select") complete.delete("link-delete");
      if (action === "arrange") complete.delete("undo");
      if (action === "map") complete.delete("fit");
      complete.add(action);
      draw();
    });
    draw();
  }

  // Modal keyboard events must not reach the board shortcuts or underlying report.
  root.addEventListener("keydown", e => {
    if (e.target.closest?.("dialog.guide-ui")) e.stopImmediatePropagation();
  },true);
  root.UGGuide = {
    offer, clinical, icon, settings,
    mount(main, controller) {
      room = controller;
      icon(main.querySelector(".ug-nav"),"start");
      if (document.getElementById("worldScreen")) {
        const menu = button(t.guide, () => show(), "ug-btn guide-ui");
        document.getElementById("worldSoundSettings")?.before(menu);
      }
    },
    end() { inEmergency = false; urgent?.remove(); offer("ending"); },
    reset() { inEmergency = false; urgent?.remove(); queue.length = 0; }
  };
})(globalThis);
