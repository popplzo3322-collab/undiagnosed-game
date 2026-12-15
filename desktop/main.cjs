const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, dialog, ipcMain, Menu, protocol, screen, session } = require("electron");
const { origin, isGameUrl } = require("./assets.cjs");
const { createHandler } = require("./protocol.cjs");
const { createSaveRepository, primary, backup } = require("./save-repository.cjs");
const { createProgressListener } = require("./platform.cjs");

const home = origin + "/";
const webRoot = app.isPackaged ? path.join(__dirname, "web") : path.resolve(__dirname, "..");
const brand = require(path.join(webRoot, "engine", "brand.js"));
const { parseProgress } = require(path.join(webRoot, "engine", "progress.js"));
const resolutions = [[1024, 768], [1280, 720], [1600, 900], [1920, 1080], [2560, 1440]];
const zoomSteps = [0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6];

app.setName(brand.title);
const requestedProfile = (!app.isPackaged && process.env.MISDIAGNOSED_TEST_PROFILE) ||
  app.commandLine.getSwitchValue("user-data-dir");
app.setPath("userData", requestedProfile ? path.resolve(requestedProfile) : path.join(app.getPath("appData"), brand.legacyProfile));
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("disable-component-update");
protocol.registerSchemesAsPrivileged([{
  scheme: "misdiagnosed",
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
}]);

let window;
let saves;
let importing = false;
let zoomIndex = zoomSteps.indexOf(1);

function gameUrl(raw) {
  try { return isGameUrl(new URL(raw)); }
  catch { return false; }
}

function configureSession() {
  const gameSession = session.defaultSession;
  gameSession.setSpellCheckerEnabled(false);
  gameSession.webRequest.onBeforeRequest((details, callback) => {
    callback({ cancel: !gameUrl(details.url) && !details.url.startsWith("data:") });
  });
  gameSession.setPermissionRequestHandler((_, __, accept) => accept(false));
  gameSession.setPermissionCheckHandler(() => false);
  gameSession.on("will-download", event => event.preventDefault());
  protocol.handle("misdiagnosed", createHandler(webRoot));
}

function connectProgress() {
  ipcMain.on("misdiagnosed:progress", (event, operation, key, value) => {
    if (!window || !event.senderFrame || event.sender !== window.webContents ||
        event.senderFrame !== event.sender.mainFrame || !gameUrl(event.senderFrame.url) ||
        (key !== primary && key !== backup)) {
      event.returnValue = { ok: false };
      return;
    }

    try {
      if (operation === "read") {
        event.returnValue = { ok: true, value: saves.read(key) };
        return;
      }
      if (operation === "write" && !importing) {
        saves.write(key, value);
        event.returnValue = { ok: true };
        return;
      }
    } catch (error) {
      console.error("Progress operation failed:", error.code ?? error.message);
    }
    event.returnValue = { ok: false };
  });
}

function setZoom(index) {
  zoomIndex = Math.max(0, Math.min(zoomSteps.length - 1, index));
  window?.webContents.setZoomFactor(zoomSteps[zoomIndex]);
}

function resize([width, height]) {
  if (!window) return;
  if (window.isFullScreen()) {
    window.once("leave-full-screen", () => resize([width, height]));
    window.setFullScreen(false);
    return;
  }
  if (window.isMaximized()) window.unmaximize();
  const outer = window.getBounds();
  const { width: contentWidth, height: contentHeight } = window.getContentBounds();
  const { workArea } = screen.getDisplayMatching(outer);
  const [minWidth, minHeight] = window.getMinimumSize();
  const frameWidth = Math.max(0, outer.width - contentWidth);
  const frameHeight = Math.max(0, outer.height - contentHeight);
  const nextWidth = Math.max(minWidth, Math.min(width + frameWidth, workArea.width));
  const nextHeight = Math.max(minHeight, Math.min(height + frameHeight, workArea.height));
  window.setBounds({
    x: workArea.x + Math.max(0, Math.floor((workArea.width - nextWidth) / 2)),
    y: workArea.y + Math.max(0, Math.floor((workArea.height - nextHeight) / 2)),
    width: nextWidth,
    height: nextHeight
  });
}

async function saveBackup() {
  const { canceled, filePath } = await dialog.showSaveDialog(window, {
    title: "진행 기록 백업 내보내기",
    defaultPath: "Misdiagnosed-progress-backup.json",
    filters: [{ name: "진행 기록", extensions: ["json"] }]
  });
  if (canceled || !filePath) return;
  try { saves.exportBackup(filePath); }
  catch { dialog.showErrorBox("Misdiagnosed", "저장된 진행 기록을 내보낼 수 없습니다."); }
}

async function restoreBackup() {
  const { canceled, filePaths } = await dialog.showOpenDialog(window, {
    title: "복구할 진행 기록 선택",
    properties: ["openFile"],
    filters: [{ name: "진행 기록", extensions: ["json"] }]
  });
  if (canceled || !filePaths[0]) return;
  const approval = await dialog.showMessageBox(window, {
    type: "warning",
    buttons: ["취소", "복구"],
    defaultId: 0,
    cancelId: 0,
    message: "선택한 백업으로 진행 기록을 교체할까요?",
    detail: "현재 기록은 progress.before-restore.json에 보관됩니다."
  });
  if (approval.response !== 1) return;
  try {
    importing = true;
    saves.importBackup(filePaths[0]);
    await window.loadURL(home);
  } catch {
    dialog.showErrorBox("Misdiagnosed", "진행 기록을 복구할 수 없습니다. 파일과 저장 버전을 확인해 주세요.");
  } finally {
    importing = false;
  }
}

function createMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: "게임", submenu: [
      { label: "진행 기록 백업 내보내기", id: "export-progress", click: saveBackup },
      { label: "백업에서 진행 기록 복구", id: "import-progress", click: restoreBackup },
      { type: "separator" },
      { label: "종료", role: "quit" }
    ] },
    { label: "화면", submenu: [
      {
        label: "전체 화면", id: "full-screen", type: "checkbox", accelerator: "F11",
        click: () => window?.setFullScreen(!window.isFullScreen())
      },
      { label: "창 크기", submenu: resolutions.map(dimensions => ({
        label: dimensions.join(" × "), id: "size-" + dimensions.join("x"), click: () => resize(dimensions)
      })) },
      { type: "separator" },
      { label: "UI 확대", id: "zoom-in", accelerator: "CmdOrCtrl+=", click: () => setZoom(zoomIndex + 1) },
      { label: "UI 축소", id: "zoom-out", accelerator: "CmdOrCtrl+-", click: () => setZoom(zoomIndex - 1) },
      { label: "UI 기본 크기", id: "zoom-reset", accelerator: "CmdOrCtrl+0", click: () => setZoom(zoomSteps.indexOf(1)) }
    ] }
  ]));
}

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  window = new BrowserWindow({
    width: Math.min(1280, width),
    height: Math.min(800, height),
    minWidth: 640,
    minHeight: 480,
    title: brand.title,
    icon: path.join(webRoot, "assets", "shared", "brand", "undiagnosed-title.png"),
    backgroundColor: "#07111c",
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      webSecurity: true,
      devTools: !app.isPackaged
    }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  for (const eventName of ["will-navigate", "will-redirect"]) {
    window.webContents.on(eventName, event => {
      if (!gameUrl(event.url)) event.preventDefault();
    });
  }
  window.webContents.on("will-attach-webview", event => event.preventDefault());
  window.webContents.on("did-finish-load", () => setZoom(zoomIndex));
  window.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && !input.isAutoRepeat && input.alt && input.key === "Enter") {
      event.preventDefault();
      window?.setFullScreen(!window.isFullScreen());
    }
  });
  for (const [event, fullscreen] of [["enter-full-screen", true], ["leave-full-screen", false]]) {
    window.on(event, () => { Menu.getApplicationMenu().getMenuItemById("full-screen").checked = fullscreen; });
  }
  window.once("ready-to-show", () => window.show());
  window.on("closed", () => { window = undefined; });
  void window.loadURL(home);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.whenReady().then(() => {
    const onProgress = createProgressListener();
    const saveDirectory = path.join(app.getPath("userData"), "saves");
    fs.mkdirSync(saveDirectory, { recursive: true });
    saves = createSaveRepository(saveDirectory, parseProgress, onProgress);
    try {
      const initial = parseProgress(saves.read(primary)) ?? parseProgress(saves.read(backup));
      if (initial && !initial.readOnly) onProgress(initial);
    } catch {
      // The renderer can still recover from the intact local copy.
    }
    configureSession();
    connectProgress();
    createMenu();
    createWindow();
  }).catch(error => {
    console.error(error);
    dialog.showErrorBox("Misdiagnosed", "게임을 시작할 수 없습니다. 실행 패키지를 확인해 주세요.");
    app.exit(1);
  });
  app.on("window-all-closed", () => app.quit());
}
