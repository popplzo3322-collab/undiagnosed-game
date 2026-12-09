const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const primary = "misdiagnosed.progress";
const backup = primary + ".backup";
const maxBytes = 16 * 1024 * 1024;
const filenames = new Map([[primary, "progress.json"], [backup, "progress.backup.json"]]);

function readFile(file) {
  // Open and size-check the same handle, including a file selected for import.
  let descriptor;
  try {
    descriptor = fs.openSync(file, "r");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  try {
    const info = fs.fstatSync(descriptor);
    if (!info.isFile()) throw new Error("Not a progress file");
    if (info.size > maxBytes) {
      const error = new Error("Progress file too large");
      error.code = "ERR_PROGRESS_SIZE";
      throw error;
    }
    const data = Buffer.alloc(info.size + 1);
    const bytes = fs.readSync(descriptor, data, 0, data.length, 0);
    if (bytes !== info.size) throw new Error("Progress file changed while reading");
    return data.toString("utf8", 0, bytes).replace(/^\uFEFF/, "");
  } finally {
    fs.closeSync(descriptor);
  }
}

function writeAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = path.join(path.dirname(file), "." + path.basename(file) + "." + randomUUID() + ".tmp");
  try {
    const handle = fs.openSync(temporary, "wx", 0o600);
    try {
      fs.writeFileSync(handle, data, "utf8");
      fs.fsyncSync(handle);
    } finally {
      fs.closeSync(handle);
    }
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

function createSaveRepository(directory, parseProgress, onProgress = () => {}) {
  function location(key) {
    if (!filenames.has(key)) throw new Error("Unsupported progress key");
    return path.join(directory, filenames.get(key));
  }

  function read(key) {
    return readFile(location(key));
  }

  function validated(raw) {
    if (typeof raw !== "string" || Buffer.byteLength(raw) > maxBytes) throw new Error("Invalid progress file");
    const data = parseProgress(raw);
    if (!data || data.readOnly) throw new Error("Unsupported progress version");
    return data;
  }

  function ensureWritable() {
    function inspect(key) {
      try { return parseProgress(read(key)); }
      catch (error) {
        if (error.code === "ERR_PROGRESS_SIZE") return null;
        throw error;
      }
    }
    const stored = inspect(primary);
    if (stored?.readOnly || (!stored && inspect(backup)?.readOnly)) {
      throw new Error("A newer progress version is present");
    }
  }

  function write(key, raw) {
    const target = location(key);
    const data = validated(raw);
    ensureWritable();
    writeAtomic(target, raw);
    if (key === primary) onProgress(data);
  }

  function latest() {
    for (const key of [primary, backup]) {
      try {
        const raw = read(key);
        if (parseProgress(raw)) return raw;
      } catch {
        // Try the intact copy if one file is unreadable.
      }
    }
    return null;
  }

  function exportBackup(destination) {
    const raw = latest();
    if (raw === null) throw new Error("No saved progress");
    writeAtomic(destination, raw);
  }

  function importBackup(source) {
    const raw = readFile(source);
    const data = validated(raw);
    ensureWritable();
    const previous = latest();
    if (previous !== null) writeAtomic(path.join(directory, "progress.before-restore.json"), previous);
    // The old primary remains valid until the replacement is fully written.
    writeAtomic(location(backup), raw);
    writeAtomic(location(primary), raw);
    onProgress(data);
  }

  return { read, write, exportBackup, importBackup };
}

module.exports = { createSaveRepository, primary, backup };
