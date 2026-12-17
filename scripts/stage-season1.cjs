const fs = require("node:fs");
const path = require("node:path");
const { validate, orderedCases } = require("../engine/catalog.js");
const { tracks } = require("../engine/season1-bgm.js");

const trialIds = new Set(["case-001", "case-002", "case-003"]);
const trialStorage = new Map([
  ["engine/game-guide.js", "undiagnosed.guide.v1"],
  ["engine/progress.js", "misdiagnosed.progress"],
  ["engine/legacy-player.js", "misdiagnosed.progress"],
  ["engine/home.js", "misdiagnosed.progress"],
  ["engine/case-flow.js", "misdiagnosed.case-reveals"],
  ["game-sfx.js", "ug-sfx"]
]);

function stageSeason1(source, destination, { trial = false } = {}) {
  fs.mkdirSync(destination, { recursive: true });
  if (fs.readdirSync(destination).length) throw new Error("Use an empty directory for the Season 1 build");
  const catalogPath = "cases/catalog.json";
  const catalog = validate(JSON.parse(fs.readFileSync(path.join(source, catalogPath), "utf8")));
  const season = catalog.packages.find(pack => pack.id === "season-1" && pack.released !== false);
  if (!season) throw new Error("Season 1 is not available in the catalog");
  const cases = orderedCases(season).filter(entry => !trial || trialIds.has(entry.id));
  if (trial && cases.length !== trialIds.size) throw new Error("Season 1 trial cases are missing");
  const files = new Set(["index.html", "progress.html"]);
  for (const track of Object.values(tracks)) {
    if (track.path) files.add(track.path);
  }
  for (const entry of cases) {
    files.add(entry.legacyRoute);
    if (entry.thumbnail) files.add(entry.thumbnail);
    if (entry.thumbnailLarge) files.add(entry.thumbnailLarge);
  }

  // The legacy pages declare their local scripts, styles and images in HTML.
  // Only the selected release pages contribute dependencies to the build.
  for (const route of [...files].filter(file => file.endsWith(".html"))) {
    const html = fs.readFileSync(path.join(source, route), "utf8");
    const directory = path.posix.dirname(route);
    for (const [, dependency] of html.matchAll(/<(?:script|link|img)\b[^>]*\b(?:src|href)="\.\/([a-zA-Z0-9_./-]+)(?:\?[^"]*)?"/gi)) {
      const relative = path.posix.join(directory, dependency);
      if (relative.startsWith("../")) throw new Error("Invalid dependency in " + route);
      files.add(relative);
    }
  }

  // Shared styles can reference images independently of the case HTML. Scan only
  // the styles used by the selected pages so the trial retains its allowlist.
  for (const stylesheet of [...files].filter(file => file.endsWith(".css"))) {
    const css = fs.readFileSync(path.join(source, stylesheet), "utf8");
    for (const [, , dependency] of css.matchAll(/\burl\(\s*(["']?)([a-zA-Z0-9_.-][a-zA-Z0-9_./-]*\.(?:png|webp|jpe?g|svg))(?:[?#][^"'\s)]*)?\1\s*\)/gi)) {
      const relative = path.posix.join(path.posix.dirname(stylesheet), dependency);
      if (relative.startsWith("assets/")) files.add(relative);
    }
  }

  for (const relative of files) {
    const target = path.join(destination, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    const original = path.join(source, relative);
    const key = trial && trialStorage.get(relative);
    if (key) {
      const script = fs.readFileSync(original, "utf8");
      const literal = JSON.stringify(key);
      if (!script.includes(literal)) throw new Error("Missing trial storage key in " + relative);
      fs.writeFileSync(target, script.replaceAll(literal, JSON.stringify(key + ".trial")));
    } else fs.copyFileSync(original, target);
  }
  fs.copyFileSync(path.join(source, "docs/season1-web-start.txt"), path.join(destination, "START-HERE.txt"));
  fs.writeFileSync(path.join(destination, catalogPath), JSON.stringify({
    schemaVersion: catalog.schemaVersion,
    packages: [{ ...season, cases }]
  }, null, 2) + "\n");
}

if (require.main === module) {
  const [destination, mode, ...extra] = process.argv.slice(2);
  if (!destination || (mode && mode !== "--trial") || extra.length) {
    throw new Error("Usage: node scripts/stage-season1.cjs destination [--trial]");
  }
  stageSeason1(path.resolve(__dirname, ".."), path.resolve(destination), { trial: mode === "--trial" });
}

module.exports = { stageSeason1 };
