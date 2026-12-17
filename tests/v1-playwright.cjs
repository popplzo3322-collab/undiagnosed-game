/* Helpers for full submission and for comparing the pre-V1 clinical rules independently. */
async function signReport(page, diagnosis = "미확인") {
  const report = page.locator(".ug-diagnostic-dialog[open]");
  await report.waitFor();
  for (const field of await report.getByLabel("주진단명").all()) {
    if (!await field.inputValue()) await field.fill(diagnosis);
  }
  const signature = report.locator("canvas");
  await signature.scrollIntoViewIfNeeded();
  const box = await signature.boundingBox();
  await page.mouse.move(box.x + 25, box.y + 27);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 52, { steps:8 });
  await page.mouse.up();
  await report.getByRole("button", {name:"최종 진단 제출"}).click();
  await page.locator(".ug-diagnostic-confirmation[open]").getByRole("button", {name:"최종 진단 제출"}).click();
  await report.waitFor({state:"hidden"});
}

// Existing regression paths run with first-use coaching switched off.
async function disableTours(page) {
  await page.addInitScript(() => {
    for (const suffix of ["", ".trial"]) {
      localStorage.setItem("undiagnosed.guide.v1"+suffix, JSON.stringify({enabled:false}));
    }
  });
}

async function isolateLegacyRules(page) {
  await disableTours(page);
  await page.addInitScript(() => {
    try {
      for (const key of ["misdiagnosed.progress", "misdiagnosed.progress.trial"]) {
        const saved = JSON.parse(localStorage.getItem(key)) ?? { version:2, settings:{}, cases:{}, runs:{} };
        saved.settings = { ...saved.settings, clinician:"QA" };
        localStorage.setItem(key, JSON.stringify(saved));
      }
    } catch { /* Baseline can serve without browser storage. */ }
    Object.defineProperty(window, "UGDiagnosticUI", {
      configurable: true,
      set(value) {
        Object.defineProperty(window, "UGDiagnosticUI", {
          configurable:true, writable:true, value: {
            ...value,
            mount(...args) {
              const chart = value.mount(...args);
              return { ...chart, gate: () => false };
            }
          }
        });
      }
    });
  });
}

module.exports = { isolateLegacyRules, signReport, disableTours };
