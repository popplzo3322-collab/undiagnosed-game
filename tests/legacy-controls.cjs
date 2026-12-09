// Dispatch the same DOM buttons a player uses. Tokens identify authored cards by index.
function clickLegacy(n, tokens) {
  const books = {
    h: typeof H === "undefined" ? history : H,
    x: typeof X === "undefined" ? studies : X,
    t: typeof T === "undefined" ? therapies : T,
    d: typeof D === "undefined" ? [] : D,
    r: typeof R === "undefined" ? typeof REC === "undefined" ? [] : REC : R
  };
  const visible = button => !button.disabled && button.getClientRects().length;
  function click(selector, matches) {
    const selected = [...document.querySelectorAll(selector)].find(button => visible(button) && matches(button.textContent.trim()));
    if (!selected) throw Error("Case " + n + ": no matching enabled button in " + selector);
    selected.click();
  }
  const labels = {
    h: /^(문진|환자·가족)$/, d: /강아지/, x: /검사/, t: /처치|치료/, r: /기록|영상/, e: /응급 처치/
  };
  for (const token of tokens) {
    const kind = token[0], value = token.slice(1), index = Number(value);
    if (token === "|") {
      if (!g.ended) {
        UGReports.close();
        click(n === 1 ? "#endTurn" : "#next", () => true);
      }
      continue;
    }
    if (n === 16 && kind === "s") {
      if (!g.channel) throw Error("Case 16: channel locked");
      if (document.getElementById("videoModal").classList.contains("hidden")) document.getElementById("reopenChannel").click();
      const video = document.querySelectorAll("#videoList button")[index];
      if (!video || !visible(video)) throw Error("Case 16: video not selectable");
      video.click();
      const seek = document.getElementById("videoSeek");
      seek.value = seek.max;
      seek.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("videoClose").click();
      continue;
    }

    UGReports.close();
    const group = kind === "v" ? "r" : (n === 1 || n === 20) && kind === "r" || kind === "f" || kind === "s" ? "h" : kind;
    const card = n === 1 ? books[group]?.find(row => row.id === value) : books[group]?.[index];
    let label = n === 1 ? card?.id : typeof card === "string" ? card : card?.title ?? card?.[0];
    if (n === 1 && kind === "r") label = "R-01";
    if (n === 1 && kind === "e") label = { EPI: "에피네프린 근육주사", FLUID: "정맥 수액", ANTI: "항히스타민제", STEROID: "스테로이드" }[value];
    if (n === 16 && kind === "v") label = "환자의 영상 채널 열람";
    if (n === 17 && kind === "r") label = "가족 식사 기록 열람";
    if (n === 20 && kind === "h") label = "보호자 구조화 문진";
    if (!label) throw Error("Case " + n + ": unknown " + token);
    try {
      if (n === 15) click("#patientTabs button", text => ({ A: /아버지/, B: /아들/, both: /공통 협진/ })[card.p].test(text));
      click("#tabs button", text => labels[group].test(text));
      if (n === 19 && group === "h") {
        click("#actions .speaker-tabs button", text => text.startsWith(kind === "f" ? "아내" : kind === "s" ? "아들" : "환자"));
      }
      click("#actions button", text => text.includes(label));
    } catch (error) {
      throw Error(token + " (" + label + "): " + error.message);
    }
  }
}

// Independent case fixtures use a completed predecessor. Progression tests play it instead.
function seedPreviousCase(number) {
  if (number < 2 || number > 10 || typeof UGCaseFlow === "undefined" || !UGCaseFlow.survival) return;
  const id = "case-" + String(number - 1).padStart(3, "0");
  if (UGProgress.read().cases[id]?.plays) return;
  UGProgress.complete(id, { ending: number === 4 ? "both" : "A", clear: true, achievements: [],
    apSpent: 0, testsOrdered: 0, turnsPlayed: 4 });
  window.dispatchEvent(new Event("case-progress-changed"));
}

module.exports = { clickLegacy, seedPreviousCase };
