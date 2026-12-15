const fs = require("node:fs");
const path = require("node:path");

const origin = "misdiagnosed://game";
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav"
};

function isGameUrl(url) {
  return url.protocol === "misdiagnosed:" && url.host === "game" &&
    !url.username && !url.password;
}

function isAsset(relative) {
  const parts = relative.split("/");
  if (!parts.every(part => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part))) return false;
  const extension = path.posix.extname(relative);
  if (!Object.hasOwn(contentTypes, extension)) return false;
  if (parts.length === 1) return [".html", ".css", ".js", ".svg", ".png", ".webp"].includes(extension);
  return ["engine", "cases", "assets"].includes(parts[0]);
}

function copyWebAssets(source, destination, relative = "") {
  for (const entry of fs.readdirSync(path.join(source, relative), { withFileTypes: true })) {
    const next = relative ? relative + "/" + entry.name : entry.name;
    if (entry.isDirectory() && (relative || ["engine", "cases", "assets"].includes(entry.name))) {
      copyWebAssets(source, destination, next);
    } else if (entry.isFile() && isAsset(next)) {
      const target = path.join(destination, next);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(source, next), target);
    }
  }
}

module.exports = { origin, contentTypes, isGameUrl, isAsset, copyWebAssets };
