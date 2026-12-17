(function (root) {
  "use strict";

  function mount({ id, criteria, getEvidence, change, getPatient, openReference, openRoom, tr, finalVisibility }) {
    const model = root.UGDiagnosticModel;
    let draft = model.cleanDraft(null, criteria.length);
    let pending = null, continueRun = null, finalCallback = null, post = null, approved = false, mode;
    let gesture = null;
    const create = (tag, text, className) => {
      const node = document.createElement(tag);
      if (text) node.textContent = text;
      if (className) node.className = className;
      return node;
    };
    const command = (key, callback) => root.UGUI.button(tr(key), callback, { className:"ug-btn" });
    const dialog = create("dialog","","ug-v1-dialog ug-diagnostic-dialog");
    dialog.setAttribute("aria-labelledby", "ug-diagnostic-title");
    const confirmation = create("dialog","","ug-v1-dialog ug-diagnostic-confirmation");
    confirmation.setAttribute("aria-label", tr("diagnosticConfirm"));
    document.body.append(dialog, confirmation);
    dialog.addEventListener("close", () => { if (!dialog.open) finalVisibility?.(false); });

    function checkpoint() { return { draft, pending }; }
    const materials = () => mode === "post" ? post.evidence : getEvidence();
    const save = () => { if (mode === "post") post.save(draft); else change(); };
    function snapshotEvidence() {
      return getEvidence().map(({id,title,type,turn,text,report}) => ({id,title,type,turn,text,
        ...(report && {report:{text:report.text,rows:report.rows,note:report.note,context:report.context}})}));
    }
    function hydrate(saved) {
      draft = model.cleanDraft(saved?.draft, criteria.length);
      pending = ["next", "submit"].includes(saved?.pending) ? saved.pending : null;
    }

    function signaturePanel() {
      const section = create("section","","ug-signature");
      const title = create("h3",tr("diagnosticSign"));
      const canvas = create("canvas");
      canvas.width = 760; canvas.height = 180;
      canvas.setAttribute("aria-label",tr("diagnosticSign"));
      const ctx = canvas.getContext("2d");
      function paint() {
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.strokeStyle = "#263c39";
        ctx.lineWidth = 2.5;
        ctx.lineJoin = ctx.lineCap = "round";
        for (const stroke of draft.signature) {
          if (!stroke.length) continue;
          ctx.beginPath();
          stroke.forEach(([x,y],index) => ctx[index ? "lineTo" : "moveTo"](x * canvas.width,y * canvas.height));
          ctx.stroke();
        }
      }
      function point(event) {
        const rect = canvas.getBoundingClientRect();
        return [Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),
          Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))];
      }
      canvas.onpointerdown = event => {
        if (event.button !== 0 || gesture !== null || draft.signature.length >= 18) return;
        gesture = event.pointerId;
        canvas.setPointerCapture(gesture);
        draft.signature.push([point(event)]);
      };
      canvas.onpointermove = event => {
        if (gesture !== event.pointerId) return;
        const stroke = draft.signature.at(-1), position = point(event);
        if (Math.hypot(position[0]-stroke.at(-1)[0], position[1]-stroke.at(-1)[1]) < .003 || stroke.length >= 120) return;
        stroke.push(position); paint(); updateSubmit();
      };
      const end = event => {
        if (gesture !== event.pointerId) return;
        gesture = null;
        if (draft.signature.at(-1)?.length === 1) draft.signature.pop();
        updateSubmit(); save();
        if (model.validSignature(draft.signature)) root.UGSFX?.interface?.("signature");
      };
      canvas.onpointerup = end;
      canvas.onpointercancel = end;
      section.append(title,create("p",tr("diagnosticSignHint")),canvas,create("p",root.UGClinician.name() || tr("clinicianGuest")),
        command("diagnosticClear", () => { draft.signature=[]; paint(); updateSubmit(); save(); }));
      paint();
      return section;
    }

    let submitButton;
    const updateSubmit = () => {
      if (submitButton) submitButton.disabled = mode === "draft" || !draft.subjects.every(answer => answer.primary.trim()) || !model.validSignature(draft.signature);
    };

    function field(label, value, changeField, max, multiline) {
      const labelNode = create("label",label);
      const control = create(multiline ? "textarea" : "input");
      control.value = value;
      control.maxLength = max;
      control.oninput = () => { changeField(control.value); updateSubmit(); save(); };
      labelNode.append(control);
      return labelNode;
    }

    function draw() {
      const evidence = materials();
      const title = create("h2",tr(mode === "post" ? "diagnosticPosthoc" : "diagnosticReport"));
      title.id = "ug-diagnostic-title";
      const header = create("header");
      header.append(create("small",tr("diagnosticReportLabel")),title,create("p","CASE " + id.slice(-3) + " · " + (root.UGClinician.name() || tr("clinicianGuest"))));
      const patient = mode === "post" ? post.patient : getPatient();
      if (patient) header.append(create("p",patient,"ug-diagnostic-patient"));
      header.append(create("p",tr("diagnosticDraft")));
      const actions = create("div","","ug-v1-actions");
      actions.append(command("bookTitle",openReference));
      if (mode !== "post") {
        actions.append(root.UGUI.button(tr("reasoningRoom"),() => {
          dialog.close();
          const restore = event => {
            if (event.detail?.event !== "exit") return;
            root.removeEventListener("ug-reasoning-audio",restore);
            if (!dialog.open) {
              draw();
              dialog.showModal();
              finalVisibility?.(mode === "final");
            }
          };
          root.addEventListener("ug-reasoning-audio",restore);
          openRoom();
        }, {className:"ug-btn"}));
      }
      actions.append(command("close", () => dialog.close()));
      header.append(actions);
      const form = create("form");
      for (const [index, rule] of criteria.entries()) {
        const group = create("fieldset");
        group.append(create("legend",rule.label));
        const answer = draft.subjects[index];
        const fields = { primary:"diagnosticPrimary", cause:"diagnosticCause", complications:"diagnosticComplications", plan:"diagnosticPlan", notes:"diagnosticNotes" };
        for (const [key, translation] of Object.entries(fields)) {
          group.append(field(tr(translation), answer[key], value => { answer[key] = value; }, model.limits[key], ["plan","notes"].includes(key)));
        }
        const confidence = create("label",tr("diagnosticConfidence"));
        const picker = create("select");
        for (let value=1; value<=5; value++) {
          const option = create("option",String(value)); option.value=String(value); picker.append(option);
        }
        picker.value = String(answer.confidence);
        picker.onchange = () => { answer.confidence = Number(picker.value); save(); };
        confidence.append(picker); group.append(confidence);
        const attachments = create("details", "", "ug-diagnostic-evidence");
        attachments.append(create("summary",tr("diagnosticEvidence")));
        if (!evidence.length) attachments.append(create("p",tr("diagnosticEvidenceEmpty")));
        for (const item of evidence) {
          const row = create("details", "", "ug-evidence-row");
          const summary = create("summary");
          const box = create("input");
          box.type = "checkbox"; box.id = "dx-" + index + "-" + item.id;
          box.checked = answer.evidence.includes(item.id);
          box.onchange = () => {
            answer.evidence = box.checked ? [...new Set([...answer.evidence,item.id])].slice(0,40) : answer.evidence.filter(key => key !== item.id);
            box.checked = answer.evidence.includes(item.id);
            save();
          };
          const label = create("label",item.title + " · " + item.turn + "턴"); label.htmlFor = box.id;
          summary.append(box,label);
          const original = [item.report?.context,item.report?.text,
            item.report?.rows?.map(values => values.join(" · ")).join("\n"),item.report?.note].filter(Boolean).join("\n\n");
          row.append(summary,create("p",original || item.text)); attachments.append(row);
        }
        group.append(attachments); form.append(group);
      }
      form.append(create("p",tr("diagnosticUnspecified")),signaturePanel(),create("p",tr("diagnosticAttest")));
      submitButton = create("button",tr("diagnosticSend"),"ug-btn ug-btn-primary");
      form.append(submitButton);
      form.onsubmit = event => {
        event.preventDefault();
        if (submitButton.disabled) return;
        const prompt = create("h2",tr("diagnosticConfirm"));
        confirmation.replaceChildren(prompt,command("diagnosticEdit",() => confirmation.close()),
          command("diagnosticSend",commit));
        confirmation.showModal();
      };
      dialog.replaceChildren(header,form);
      updateSubmit();
    }

    function commit() {
      if (submitButton.disabled) return;
      const current = model.cleanDraft(draft, criteria.length);
      const evidence = materials().filter(item => current.subjects.some(answer => answer.evidence.includes(item.id)))
        .map(({id, title, type, turn, text, report}) => ({id,title,type,turn,text, ...(report && { report: { text:report.text, rows:report.rows, note:report.note, context:report.context } })}));
      const submitted = { ...current, clinician:root.UGClinician.name(), submittedAt:new Date().toISOString(), evidence,
        evaluation:model.evaluate(id,current,evidence,root.UGDiagnosticData), posthoc:mode === "post" };
      confirmation.close();
      dialog.close();
      root.UGSFX?.interface?.("diagnostic-submit");
      const callback = mode === "post" ? finalCallback : continueRun;
      continueRun = finalCallback = null;
      pending = null;
      if (mode === "post") callback?.(submitted);
      else {
        approved = submitted;
        callback?.();
      }
    }

    function show(nextMode) {
      mode = nextMode;
      draw();
      if (!dialog.open) dialog.showModal();
      if (nextMode !== "draft") root.UGGuide?.offer("report");
      finalVisibility?.(nextMode === "final");
      root.UGSFX?.interface?.("diagnostic-write");
    }

    return {
      openDraft() { show(pending ? "final" : "draft"); },
      gate(kind, callback) {
        if (approved) return false;
        pending = kind;
        continueRun = callback;
        change();
        show("final");
        return true;
      },
      posthoc(snapshot, callback, persist) {
        hydrate({draft:snapshot.draft ?? draft});
        post = { ...snapshot, save:persist };
        finalCallback = callback;
        show("post");
      },
      snapshotEvidence,
      consume() { const report = approved; approved = false; return report; },
      reset() {
        finalVisibility?.(false);
        if (confirmation.open) confirmation.close();
        if (dialog.open) dialog.close();
        hydrate(null);
        approved = false;
        finalCallback = continueRun = null;
      },
      checkpoint, hydrate
    };
  }

  function append(container, report, tr, { signature = false } = {}) {
    const doc = container.ownerDocument;
    const add = (parent, tag, text) => {
      const item = doc.createElement(tag);
      item.textContent = text;
      parent.append(item);
      return item;
    };
    const details = add(container,"details","");
    details.className = "ug-diagnostic-review";
    add(details,"summary",tr("diagnosticRecordTitle") + (report.posthoc ? " · " + tr("diagnosticPosthoc") : ""));
    add(details,"p",tr("diagnosticAuthor") + " · " + (report.clinician || tr("clinicianGuest")));
    const labels = {primary:"diagnosticPrimary",cause:"diagnosticCause",complications:"diagnosticComplications"};
    for (const [index, patient] of (report.evaluation ?? []).entries()) {
      const answer = report.subjects[index];
      if (!answer) continue;
      add(details,"h3",patient.label);
      for (const [field, label] of Object.entries(labels)) {
        const outcome = patient.fields[field];
        if (!outcome) continue;
        add(details,"p",tr(label) + " · " + (answer[field] || "—") + " · " + tr("diagnosticStatus_" + outcome.status));
        if (outcome.expected.length) add(details,"small",tr("diagnosticExpected") + " · " + outcome.expected.join(" / "));
      }
      add(details,"p",tr("diagnosticAccuracy") + " · " + tr("diagnosticStatus_" + patient.fields.primary.status) +
        " / " + tr("diagnosticSpecificity") + " · " + tr("diagnosticSpecificity_" + patient.specificity) +
        " / " + tr("diagnosticCompleteness") + " · " + patient.completeness + "/" + patient.required);
      add(details,"p",tr("diagnosticConfidence") + " · " + answer.confidence + "/5");
      add(details,"p",tr("diagnosticRequirements") + " · " + patient.evidence.relevant + "/" + patient.evidence.required);
      for (const key of answer.evidence) {
        const item = report.evidence.find(value => value.id === key);
        if (!item) continue;
        const material = add(details,"details","");
        add(material,"summary",item.title + " · " + item.turn + "턴");
        const original = [item.report?.context,item.report?.text,
          item.report?.rows?.map(values => values.join(" · ")).join("\n"),item.report?.note].filter(Boolean).join("\n\n");
        add(material,"p",original || item.text);
      }
      for (const key of ["plan","notes"]) {
        if (answer[key]) add(details,"p",tr(key === "plan" ? "diagnosticPlan" : "diagnosticNotes") + " · " + answer[key]);
      }
    }
    if (signature && Array.isArray(report.signature)) {
      const canvas = add(details,"canvas","");
      canvas.width=380; canvas.height=90;
      canvas.setAttribute("aria-label",tr("diagnosticSign"));
      const ctx = canvas.getContext("2d");
      ctx.strokeStyle="#263c39"; ctx.lineWidth=1.4;
      for (const points of report.signature) {
        ctx.beginPath();
        points.forEach(([x,y],i) => ctx[i ? "lineTo" : "moveTo"](x*380,y*90));
        ctx.stroke();
      }
    }
    return details;
  }

  root.UGDiagnosticUI = { mount, append };
})(globalThis);
