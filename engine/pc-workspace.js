(function (root) {
  "use strict";

  function mount({ main, intro, roomButton, bookButton, reportButton }) {
    const grid = main.querySelector(".ug-grid");
    const patient = grid?.querySelector(".ug-patient");
    const actions = grid?.querySelector(".ug-actions");
    const ending = grid?.querySelector("#ending");
    if (!patient || !actions || !ending) return;

    const make = (tag, className, text) => {
      const element = document.createElement(tag);
      element.className = className;
      if (text) element.textContent = text;
      return element;
    };

    const patientDetails = make("div", "pc-patient-details");
    const pinned = "#statecode, #stateCode, #statetitle, #stateTitle, #stateTag, #vitals, .dual-patients, [id$='PatientScene'], #patientScene, #case003HumanScene, figure";
    [...patient.children].filter(child => !child.matches(pinned)).forEach(child => patientDetails.append(child));
    patient.append(patientDetails);
    const tools = make("div", "pc-action-tools");
    for (const item of [roomButton,bookButton]) if (item) tools.append(item);
    actions.querySelector("#tabs").before(tools);
    const actionBody = make("div","pc-action-body");
    const list = actions.querySelector("#actions");
    const dialogue = actions.querySelector("#latestDialogue");
    list.before(actionBody);
    if (dialogue) actionBody.append(dialogue);
    actionBody.append(list);

    const emr = make("aside", "pc-emr");
    emr.setAttribute("aria-label","전자 의무기록");
    const head = make("header","pc-emr-head");
    head.append(make("h2","pc-emr-title","전자 의무기록"));
    if (reportButton) head.append(reportButton);
    const tabs = make("div","pc-emr-tabs");
    tabs.setAttribute("role","tablist");
    tabs.setAttribute("aria-label","의무기록 분류");
    const body = make("div","pc-emr-body");
    const dogPanel = grid.querySelector("#dogtitle")?.closest(".ug-special");
    if (dogPanel) patientDetails.append(dogPanel);
    const reportSections = [...grid.querySelectorAll(".ug-special")].filter(section => section !== dogPanel);
    const sections = [
      ["reports","검사·기록",reportSections],
      ["journal","진료 기록",[grid.querySelector(".ug-journal")]],
      ["notes","단서·메모",[grid.querySelector(".ug-evidence")]],
      ["final","최종 소견",[ending]]
    ];
    let current = "reports";
    const buttons = new Map(), views = new Map();
    function show(key) {
      current = key;
      for (const [name, view] of views) {
        view.classList.toggle("pc-emr-current", name === key);
        buttons.get(name).setAttribute("aria-selected",String(name === key));
      }
      body.scrollTop = 0;
    }
    for (const [key,label,nodes] of sections) {
      const view = make("div","pc-emr-view");
      view.id = "pc-emr-" + key;
      view.setAttribute("role","tabpanel");
      const button = root.UGUI.button(label, () => show(key), {className:"pc-emr-tab"});
      button.setAttribute("role","tab");
      button.id = view.id + "-tab";
      view.setAttribute("aria-labelledby",button.id);
      button.setAttribute("aria-controls", view.id);
      view.append(...nodes.filter(Boolean));
      if (key === "reports" && !view.childElementCount) view.append(make("p", "ug-hint", "검사를 시행하면 결과를 확인할 수 있습니다."));
      views.set(key,view);
      buttons.set(key,button);
      tabs.append(button);
      body.append(view);
    }
    emr.append(head,tabs,body);
    grid.append(emr);
    show("reports");

    const fullscreen = root.UGUI.button("전체 화면", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        fullscreen.textContent = "전체 화면 · F11";
      }
    }, {className:"ug-btn pc-only"});
    document.addEventListener("fullscreenchange", () => {
      fullscreen.textContent = document.fullscreenElement ? "전체 화면 종료" : "전체 화면";
    });
    main.querySelector(".ug-nav")?.append(fullscreen);

    let displayed;
    const world = document.getElementById("worldScreen");
    function sync() {
      document.body.classList.toggle("pc-session", intro.classList.contains("hidden") &&
        (!world || world.classList.contains("hidden")));
      const final = !ending.classList.contains("hidden");
      buttons.get("final").disabled = !final;
      if (displayed !== final) {
        displayed = final;
        if (final) show("final");
        else if (current === "final") show("reports");
      }
    }
    const observer = new MutationObserver(sync);
    for (const target of [intro,world,ending].filter(Boolean)) observer.observe(target,{attributes:true,attributeFilter:["class"]});
    sync();
  }

  root.UGPCWorkspace = { mount };
})(globalThis);
