const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { Readable } = require("node:stream");
const { contentTypes, isAsset, isGameUrl } = require("./assets.cjs");

function cspFor(html = "") {
  // Existing HTML has two local inline scripts and legacy inline click handlers.
  const scriptHashes = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)]
    .map(([, script]) => script.replace(/\r\n?/g, "\n"))
    .filter(script => script.trim())
    .map(script => "'sha256-" + createHash("sha256").update(script).digest("base64") + "'");
  return [
    "default-src 'self'",
    "script-src 'self' " + scriptHashes.join(" "),
    "script-src-attr 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "media-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "worker-src 'none'",
    "base-uri 'none'",
    "form-action 'none'"
  ].join("; ");
}

function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1] && !match[2]) || !size) return null;
  const first = match[1] ? Number(match[1]) : null;
  const last = match[2] ? Number(match[2]) : null;
  if ((first !== null && !Number.isSafeInteger(first)) || (last !== null && !Number.isSafeInteger(last))) return null;
  if (first === null) return last ? { start: Math.max(0, size - last), end: size - 1 } : null;
  if (first >= size || (last !== null && last < first)) return null;
  return { start: first, end: Math.min(last ?? size - 1, size - 1) };
}

function createHandler(root) {
  let realRoot;
  return async request => {
    if (!["GET", "HEAD"].includes(request.method)) return new Response(null, { status: 405 });
    const url = new URL(request.url);
    if (!isGameUrl(url)) return new Response(null, { status: 403 });
    const relative = url.pathname.slice(1) || "index.html";
    if (!isAsset(relative)) return new Response(null, { status: 404 });
    let file, size;
    try {
      // Use the same realpath implementation for both paths so Windows volume aliases match.
      const canonicalRoot = await (realRoot ??= fs.promises.realpath(root));
      file = await fs.promises.realpath(path.join(canonicalRoot, relative));
      const resolved = path.relative(canonicalRoot, file);
      if (path.isAbsolute(resolved) || resolved.startsWith(".." + path.sep) || resolved === "..") {
        return new Response(null, { status: 403 });
      }
      const info = await fs.promises.stat(file);
      if (!info.isFile()) return new Response(null, { status: 404 });
      size = info.size;
    } catch {
      return new Response(null, { status: 404 });
    }

    const extension = path.extname(relative);
    const headers = {
      "Content-Type": contentTypes[extension],
      "Content-Security-Policy": cspFor(extension === ".html" ? await fs.promises.readFile(file, "utf8") : ""),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Accept-Ranges": "bytes"
    };
    const requestedRange = request.headers.get("range");
    const range = requestedRange ? byteRange(requestedRange, size) : null;
    if (requestedRange && !range) {
      return new Response(null, { status: 416, headers: { ...headers, "Content-Range": "bytes */" + size } });
    }
    if (range) headers["Content-Range"] = `bytes ${range.start}-${range.end}/${size}`;
    headers["Content-Length"] = range ? range.end - range.start + 1 : size;
    const body = request.method === "HEAD" ? null : Readable.toWeb(fs.createReadStream(file, range ?? {}));
    return new Response(body, { status: range ? 206 : 200, headers });
  };
}

module.exports = { createHandler, byteRange, cspFor };
