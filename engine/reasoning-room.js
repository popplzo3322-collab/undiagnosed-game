(function (root) {
  "use strict";

  const board = root.UGReasoningBoard;
  const { W, CW, CH, move, layout } = board.boardLayout;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const svg = name => document.createElementNS("http://www.w3.org/2000/svg", name);
  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  const command = (text, handler, className = "") => {
    const element = node("button", className, text);
    element.type = "button";
    element.onclick = handler;
    return element;
  };
  const editable = target => target.closest("input,textarea,select,[contenteditable]");

  function mount({ main, id, getBoard, update, openReport, openBook, bookLabel, clinician }) {
    let roomOpen = false, source, space = false, gesture, selected;
    let cards = new Map(), lines = [], linkedNodes = new Map(), currentLinks = [], state;
    let scale = 1, previousFocus, overflow, inert, history = [], redo = [], saveTimer, motion, routeFrame;
    const layer = node("section", "cr-room");
    layer.hidden = true;
    layer.setAttribute("role","dialog");
    layer.setAttribute("aria-modal","true");
    layer.setAttribute("aria-labelledby","cr-title");
    const decor = node("div", "cr-room-decor");
    decor.setAttribute("aria-hidden", "true");
    decor.append(...["window", "books", "lamp", "desk", "papers", "film", "cup"].map(name => node("i", "cr-prop cr-" + name)));
    const header = node("header", "cr-header");
    const title = node("h2", "", "임상 추론실");
    title.id = "cr-title";
    const summary = node("p", "cr-summary");
    const leave = command("진료실 복귀", close, "cr-exit");
    header.append(title, summary);
    if (openBook && bookLabel) header.append(command(bookLabel, openBook));
    header.append(leave);
    const bar = node("div", "cr-toolbar");
    const viewport = node("div", "cr-viewport");
    viewport.tabIndex = 0;
    viewport.setAttribute("aria-label", "화이트보드");
    const surface = node("div", "cr-surface"), canvas = node("div", "cr-canvas");
    const graph = svg("svg");
    graph.classList.add("cr-links");
    graph.setAttribute("aria-hidden","true");
    canvas.append(graph);
    surface.append(canvas);
    viewport.append(surface);
    const blank = node("p", "cr-empty", "획득한 단서가 여기에 표시됩니다. 새 메모로 추론을 기록할 수 있습니다.");
    canvas.append(blank);
    const message = node("p", "cr-status");
    message.setAttribute("aria-live","polite");
    const relations = node("details", "cr-relations");
    const relationLabel = node("summary");
    const relationList = node("div", "cr-relation-list");
    relations.append(relationLabel,relationList);
    const announce = text => { message.textContent = text; };
    const newNote = command("＋ 새 메모", () => edit());
    const allLinks = command("전체 연결 보기", () => { relations.open = !relations.open; select(undefined); });
    const arrange = command("자동 정렬", () => {
      change(() => { state.positions = {}; state.height = undefined; });
      fit();
    });
    const down = command("−", () => zoom(scale / 1.2));
    const up = command("＋", () => zoom(scale * 1.2));
    down.setAttribute("aria-label","축소");
    up.setAttribute("aria-label","확대");
    const zoomText = node("output", "cr-zoom");
    const fitButton = command("화면 맞춤", fit);
    const back = command("실행 취소", () => recall(history, redo));
    const forward = command("다시 실행", () => recall(redo, history));
    const removeLine = command("선택 연결 삭제", () => { if (selected !== undefined) disconnect(selected); });
    bar.append(newNote, allLinks, arrange, down, zoomText, up, fitButton, back, forward, removeLine);
    const footer = node("footer", "cr-footer");
    footer.append(message, node("small", "", "휠 확대 · 가운데 버튼 또는 Space+드래그 이동 · Esc 닫기"));
    const workspace = node("div", "cr-workspace");
    workspace.append(viewport, bar, footer, relations);
    const context = node("div", "cr-context");
    context.hidden = true;
    const editor = node("dialog", "cr-editor");
    layer.append(decor, header, workspace, context, editor);
    document.body.append(layer);
    const entrance = command("임상 추론실", () => open(), "ug-btn cr-entrance");
    entrance.title = "Clinical Reasoning Room";
    (main.querySelector(".ug-nav") ?? main.querySelector(".ug-header")).append(entrance);

    function signal(event) {
      root.UGSFX?.interface?.("room-" + event);
      root.dispatchEvent(new CustomEvent("ug-reasoning-audio", { detail: { event, caseId: id } }));
    }

    function snapshot() {
      const { reasoningNotes, reasoningLinks, reasoningNoteSeq, positions, height } = state;
      return structuredClone({ reasoningNotes, reasoningLinks, reasoningNoteSeq, positions, height });
    }

    function checkpoint() {
      if (!roomOpen || state.ended) return;
      state.camera = { scale, left: viewport.scrollLeft, top: viewport.scrollTop };
      update();
    }

    function stamp(previous) {
      history.push(previous);
      if (history.length > 40) history.shift();
      redo = [];
    }

    function change(mutator) {
      if (state.ended) return;
      const previous = snapshot();
      if (mutator() === false) return;
      stamp(previous);
      render();
      checkpoint();
    }

    function recall(from, to) {
      if (state.ended || !from.length) return;
      to.push(snapshot());
      Object.assign(state, from.pop());
      render();
      checkpoint();
    }

    function open(readonly = false) {
      if (roomOpen) return;
      state = getBoard();
      if (!state || (state.ended && !readonly)) return;
      clearTimeout(motion);
      previousFocus = document.activeElement;
      overflow = document.body.style.overflow;
      inert = [...document.body.children].filter(child => child !== layer && child.id !== "labmodal" && !child.classList.contains("ug-reference-dialog"))
        .map(child => [child, child.inert]);
      inert.forEach(([child]) => { child.inert = true; });
      document.body.style.overflow = "hidden";
      roomOpen = true;
      layer.hidden = false;
      layer.classList.remove("cr-leaving");
      layer.classList.add("cr-active");
      summary.textContent = "CASE " + id.slice(-3) + (readonly ? " · 최종 보드 · 읽기 전용" : ` · ${state.turn}턴 · ${state.ap} AP`) + (clinician?.() ? " · " + clinician() : "");
      announce(readonly ? "최종 화이트보드를 확인할 수 있습니다." : "카드를 차례로 선택해 연결하세요.");
      scale = Number.isFinite(state.camera?.scale) ? clamp(state.camera.scale, .2, 1.8) : 1;
      render();
      viewport.scrollLeft = Number.isFinite(state.camera?.left) ? state.camera.left : 0;
      viewport.scrollTop = Number.isFinite(state.camera?.top) ? state.camera.top : 0;
      root.UGAudio?.setScene("reasoning", readonly);
      signal("enter");
      leave.focus({preventScroll:true});
    }

    function close() {
      if (!roomOpen) return;
      if (editor.open) editor.close();
      if (!document.getElementById("labmodal")?.classList.contains("hidden")) root.UGReports?.close();
      checkpoint();
      roomOpen = false;
      gesture = null;
      source = undefined;
      space = false;
      context.hidden = true;
      viewport.classList.remove("cr-panning");
      clearTimeout(saveTimer);
      layer.classList.remove("cr-active");
      layer.classList.add("cr-leaving");
      motion = setTimeout(() => { layer.hidden = true; layer.classList.remove("cr-leaving"); }, 560);
      inert.forEach(([child, wasInert]) => { child.inert = wasInert; });
      document.body.style.overflow = overflow;
      root.UGAudio?.setScene("clinical", state.ended);
      signal("exit");
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    }

    function reset() {
      close();
      history = [];
      redo = [];
      selected = undefined;
      relations.open = false;
      entrance.hidden = false;
    }

    function detail(card) {
      signal("card-inspect");
      signal("paper");
      if (card.report) {
        if (card.index !== undefined && openReport) openReport(card.index);
        else root.UGReports.open(card.report);
        return;
      }
      editor.replaceChildren(node("h3", "", card.note ? "추론 메모" : card.title),
        node("p", "cr-detail-text", card.text), command("닫기", () => editor.close()));
      editor.showModal();
    }

    function edit(card) {
      if (state.ended) return;
      const form = node("form");
      const heading = node("h3", "", card ? "메모 수정" : "새 추론 메모");
      const label = node("label", "", "메모 내용");
      const text = node("textarea");
      text.value = card?.text ?? "";
      text.maxLength = board.MAX_TEXT;
      text.required = true;
      text.rows = 6;
      label.append(text);
      const colorLabel = node("label", "", "메모 색상");
      const colors = node("select");
      ["노란색", "초록색", "파란색", "분홍색"].forEach((name, i) => {
        const item = node("option", "", name);
        item.value = board.colors[i];
        colors.append(item);
      });
      colors.value = card?.color ?? "yellow";
      colorLabel.append(colors);
      const buttons = node("div", "cr-edit-actions");
      const save = node("button", "", "메모 저장");
      buttons.append(command("취소", () => editor.close()), save);
      const error = node("p", "cr-editor-error");
      error.setAttribute("role","status");
      form.append(heading,label,colorLabel,error,buttons);
      form.onsubmit = event => {
        event.preventDefault();
        if (!text.value.trim()) { error.textContent = "메모 내용을 입력하세요."; return; }
        if (!card && board.notes(state).length >= board.MAX_NOTES) { error.textContent = "이 진료에서는 메모를 최대 40개까지 작성할 수 있습니다."; return; }
        change(() => card ? board.editNote(state, card.id, text.value, colors.value) : board.addNote(state, text.value, colors.value));
        if (!card) signal("note-pin");
        editor.close();
      };
      editor.replaceChildren(form);
      editor.showModal();
      text.focus();
    }

    function select(index) {
      selected = index;
      const pair = currentLinks[index];
      for (const [id,card] of cards) {
        card.classList.toggle("cr-dim", Boolean(pair && !pair.includes(id)));
        card.classList.toggle("cr-related", Boolean(pair?.includes(id)));
      }
      lines.forEach((line,i) => {
        line.classList.toggle("cr-dim", Boolean(pair && Number(i) !== index));
        line.classList.toggle("cr-related", Boolean(pair && Number(i) === index));
      });
      [...relationList.children].forEach((row,i) => row.setAttribute("aria-pressed",String(i === index)));
      removeLine.hidden = state.ended || !pair;
    }

    function disconnect(index) {
      const pair = currentLinks[index];
      if (!pair || state.ended) return;
      selected = undefined;
      change(() => board.toggle(state, ...pair));
      signal("link-delete");
      announce("연결을 삭제했습니다.");
    }

    function connect(id) {
      if (state.ended) return;
      if (!source || source === id) {
        const previous = source;
        source = previous === id ? undefined : id;
        cards.get(previous)?.classList.remove("cr-link-source");
        cards.get(source)?.classList.add("cr-link-source");
        announce(source ? "연결할 다른 카드를 선택하세요." : "카드 선택을 해제했습니다.");
        return;
      }
      const first = source;
      const existing = currentLinks.findIndex(pair => pair.includes(first) && pair.includes(id));
      source = undefined;
      if (existing >= 0) { cards.get(first)?.classList.remove("cr-link-source"); select(existing); return; }
      change(() => board.toggle(state, first, id));
      select(currentLinks.findIndex(pair => pair.includes(first) && pair.includes(id)));
      signal("link-create");
      announce("연결을 추가했습니다.");
    }

    function sizing() {
      canvas.style.width = W + "px";
      canvas.style.height = state.height + "px";
      surface.style.width = W * scale + "px";
      surface.style.height = state.height * scale + "px";
      canvas.style.transform = `scale(${scale})`;
      zoomText.textContent = Math.round(scale * 100) + "%";
    }

    function routes() {
      graph.replaceChildren();
      graph.setAttribute("viewBox", `0 0 ${W} ${state.height}`);
      const rects = Object.fromEntries(Object.entries(state.positions).map(([id,p]) =>
        [id,{l:p.x,r:p.x+CW,t:p.y,b:p.y+CH}]));
      lines = currentLinks.map(([a,b],i) => {
        const group = svg("g");
        const points = board.routePath(rects,a,b,{l:0,t:0,r:W,b:state.height},5 + i % 4, ((i % 5) - 2) * 7);
        if (!points) return group;
        const geometry = points.map(p => p.x + "," + p.y).join(" ");
        const hit = svg("polyline"), line = svg("polyline");
        hit.setAttribute("points",geometry);
        hit.classList.add("cr-line-hit");
        hit.addEventListener("click", () => select(i));
        hit.addEventListener("contextmenu", event => {
          event.preventDefault();
          select(i);
          showMenu(event,[["연결 삭제", () => disconnect(i), state.ended]]);
        });
        line.setAttribute("points",geometry);
        line.classList.add("cr-line");
        group.append(hit,line);
        for (const point of [points[0],points.at(-1)]) {
          const end = svg("circle");
          end.setAttribute("cx",point.x);
          end.setAttribute("cy",point.y);
          end.setAttribute("r",4);
          group.append(end);
        }
        graph.append(group);
        return group;
      });
      select(selected);
    }

    function render() {
      const data = board.nodes(state);
      const geometry = layout(data.map(item => item.id), state.positions, state.height);
      state.positions = geometry.positions;
      state.height = geometry.height;
      currentLinks = board.links(state);
      linkedNodes = new Map(data.map(card => [card.id,card]));
      cards.forEach(card => card.remove());
      cards = new Map();
      blank.hidden = data.length > 0;
      for (const card of data) {
        const tile = node("article", "cr-card" + (card.note ? " cr-note cr-" + card.color : ""));
        tile.dataset.cardId = card.id;
        tile.style.left = state.positions[card.id].x + "px";
        tile.style.top = state.positions[card.id].y + "px";
        const handle = node("span", "cr-grip", "⠿");
        handle.setAttribute("aria-hidden","true");
        handle.onpointerdown = event => {
          if (event.button !== 0 || space || state.ended) return;
          event.stopPropagation();
          const start = state.positions[card.id];
          gesture = {kind:"card",id:card.id,pointer:event.pointerId,x:event.clientX,y:event.clientY,start,previous:snapshot()};
          viewport.setPointerCapture(event.pointerId);
        };
        const identify = node("p", "cr-card-meta", `${card.note ? "메모" : card.type} · ${card.turn}턴`);
        identify.prepend(handle);
        const label = node("h3", "", card.note ? "개인 메모" : card.title);
        const excerpt = node("p", "cr-excerpt", card.excerpt ?? card.text);
        const options = node("div", "cr-card-actions");
        options.append(command("상세 보기", () => detail(card)));
        if (!state.ended) options.append(command("연결", () => connect(card.id)));
        for (const [i,pair] of currentLinks.entries()) {
          if (!pair.includes(card.id)) continue;
          const marker = command(String(i+1), () => select(i), "cr-marker");
          marker.setAttribute("aria-label", `연결 ${i+1} 강조`);
          options.append(marker);
        }
        tile.append(identify,label,excerpt,options);
        if (card.id === source) tile.classList.add("cr-link-source");
        tile.onclick = event => { if (!event.target.closest("button,.cr-grip") && event.detail === 1) connect(card.id); };
        tile.ondblclick = event => { if (!event.target.closest("button,.cr-grip")) { source = undefined; cards.forEach(item => item.classList.remove("cr-link-source")); detail(card); } };
        tile.oncontextmenu = event => {
          event.preventDefault();
          showMenu(event,[
            ["상세 보기", () => detail(card), false],
            ["연결 선택", () => connect(card.id), state.ended],
            ["메모 수정 및 색상 변경", () => edit(card), state.ended || !card.note],
            ["메모 삭제", () => { selected = undefined; change(() => board.deleteNote(state,card.id)); }, state.ended || !card.note]
          ]);
        };
        canvas.append(tile);
        cards.set(card.id,tile);
      }
      relationLabel.textContent = `연결 ${currentLinks.length}개`;
      relationList.replaceChildren(...currentLinks.map(([a,b],i) => command(
        `${i+1}. ${linkedNodes.get(a).title} ↔ ${linkedNodes.get(b).title}`, () => select(i))));
      newNote.hidden = arrange.hidden = back.hidden = forward.hidden = Boolean(state.ended);
      back.disabled = history.length === 0;
      forward.disabled = redo.length === 0;
      sizing();
      routes();
    }

    function zoom(value, x = viewport.clientWidth/2, y = viewport.clientHeight/2) {
      const before = scale;
      scale = clamp(value,.2,1.8);
      const left = (viewport.scrollLeft + x) * scale / before - x;
      const top = (viewport.scrollTop + y) * scale / before - y;
      sizing();
      viewport.scrollLeft = left;
      viewport.scrollTop = top;
      checkpoint();
    }

    function fit() {
      const points = Object.values(state.positions);
      const minX = Math.min(...points.map(p => p.x)), minY = Math.min(...points.map(p => p.y));
      const maxX = Math.max(...points.map(p => p.x + CW)), maxY = Math.max(...points.map(p => p.y + CH));
      scale = points.length ? clamp(Math.min((viewport.clientWidth-56)/(maxX-minX),(viewport.clientHeight-56)/(maxY-minY)),.2,1.25) : 1;
      sizing();
      viewport.scrollLeft = Math.max(0,minX*scale-24);
      viewport.scrollTop = Math.max(0,minY*scale-24);
      checkpoint();
    }

    function showMenu(event, options) {
      context.replaceChildren(...options.filter(option => !option[2]).map(([name, fn]) => command(name, () => {
        context.hidden = true;
        fn();
      })));
      if (!context.childElementCount) return;
      context.hidden = false;
      context.style.left = Math.max(0, Math.min(event.clientX, innerWidth-context.offsetWidth-4)) + "px";
      context.style.top = Math.max(0, Math.min(event.clientY, innerHeight-context.offsetHeight-4)) + "px";
      context.querySelector("button").focus({preventScroll:true});
    }

    viewport.addEventListener("wheel", event => {
      event.preventDefault();
      const box = viewport.getBoundingClientRect();
      zoom(scale * Math.exp(-clamp(event.deltaY, -120, 120)/640),event.clientX-box.left,event.clientY-box.top);
    }, {passive:false});
    viewport.addEventListener("scroll", () => {
      if (!roomOpen) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(checkpoint,150);
    });
    viewport.addEventListener("pointerdown", event => {
      if (event.button !== 1 && !(space && event.button === 0)) return;
      event.preventDefault();
      gesture = {kind:"pan",pointer:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};
      viewport.setPointerCapture(event.pointerId);
      viewport.focus({preventScroll:true});
      viewport.classList.add("cr-panning");
    });
    viewport.addEventListener("pointermove", event => {
      if (gesture?.pointer !== event.pointerId) return;
      const dx = event.clientX-gesture.x, dy = event.clientY-gesture.y;
      if (gesture.kind === "pan") {
        viewport.scrollLeft = gesture.left-dx;
        viewport.scrollTop = gesture.top-dy;
        return;
      }
      const position = move(state.positions,gesture.id,gesture.start.x+dx/scale,gesture.start.y+dy/scale,state.height);
      if (!position) return;
      const tile = cards.get(gesture.id);
      state.positions[gesture.id] = position;
      tile.style.left = position.x + "px";
      tile.style.top = position.y + "px";
      cancelAnimationFrame(routeFrame);
      routeFrame = requestAnimationFrame(routes);
    });
    function release(event) {
      if (gesture?.pointer !== event.pointerId) return;
      if (gesture.kind === "card") {
        const current = state.positions[gesture.id];
        if (current.x !== gesture.start.x || current.y !== gesture.start.y) {
          stamp(gesture.previous);
          back.disabled = false;
          forward.disabled = true;
          signal("card-move");
        }
      }
      gesture = null;
      viewport.classList.remove("cr-panning");
      checkpoint();
    }
    viewport.addEventListener("pointerup",release);
    viewport.addEventListener("pointercancel",release);
    layer.addEventListener("pointerdown", event => { if (!event.target.closest(".cr-context")) context.hidden = true; });
    document.addEventListener("keydown", event => {
      if (!roomOpen || document.querySelector(".ug-reference-dialog[open]")) return;
      if (event.key === "Escape") {
        if (editor.open) return;
        if (root.UGReports?.checkpoint()) {
          event.preventDefault();
          event.stopImmediatePropagation();
          root.UGReports.close();
          return;
        }
        event.preventDefault();
        if (!context.hidden) { context.hidden = true; viewport.focus({preventScroll:true}); return; }
        close();
        return;
      }
      if (editor.open || root.UGReports?.checkpoint() || editable(event.target)) return;
      if (event.key === "Tab") {
        const nodes = [...layer.querySelectorAll("button:not([disabled]),summary,[tabindex='0']")]
          .filter(el => el.getClientRects().length);
        if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes.at(-1)?.focus(); }
        if (!event.shiftKey && document.activeElement === nodes.at(-1)) { event.preventDefault(); nodes[0]?.focus(); }
      }
      if (event.code === "Space") {
        space = true;
        if (!event.target.closest("button,summary")) event.preventDefault();
      }
      if ((event.ctrlKey || event.metaKey) && ["z","y"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        if (event.key.toLowerCase() === "y" || event.shiftKey) recall(redo,history);
        else recall(history,redo);
      }
      if (event.key === "Delete" && selected !== undefined) disconnect(selected);
    }, true);
    root.addEventListener("keyup", event => { if (event.code === "Space") space = false; });
    root.addEventListener("blur", () => { space = false; });
    root.addEventListener("pagehide",checkpoint);
    return { open, reset, complete: () => { entrance.hidden = true; }, checkpoint, active: () => roomOpen };
  }

  root.UGReasoningRoom = { mount };
})(globalThis);
