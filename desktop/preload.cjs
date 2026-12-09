const { contextBridge, ipcRenderer } = require("electron");

const channel = "misdiagnosed:progress";
const progressKeys = new Set(["misdiagnosed.progress", "misdiagnosed.progress.backup"]);

function request(operation, key, value) {
  if (!progressKeys.has(key)) throw new Error("Unsupported progress key");
  const result = ipcRenderer.sendSync(channel, operation, key, value);
  if (!result?.ok) throw new Error("Desktop progress storage is unavailable");
  return result.value;
}

contextBridge.exposeInMainWorld("UGDesktopProgress", {
  getItem(key) {
    if (key === "ug-sfx") return localStorage.getItem(key);
    return request("read", key);
  },
  setItem(key, value) {
    request("write", key, value);
  }
});
