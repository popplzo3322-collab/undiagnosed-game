const fs = require("node:fs");
const path = require("node:path");
const { validate, orderedCases } = require("../engine/catalog.js");

function stageSeason1(source, destination) {
  fs.mkdirSync(destination, { recursive: true });
  if (fs.readdirSync(destination).length) throw new Error("Use an empty directory for the Season 1 build");
  const catalogPath = "cases/catalog.json";
  const catalog = validate(JSON.parse(fs.readFileSync(path.join(source, catalogPath), "utf8")));
  const season = catalog.packages.find(pack => pack.id === "season-1" && pack.released !== false);
  if (!season) throw new Error("Season 1 is not available in the catalog");
  const cases = orderedCases(season);
  const files = new Set(["index.html", "progress.html"]);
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

  for (const relative of files) {
    const target = path.join(destination, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(source, relative), target);
  }
  fs.copyFileSync(path.join(source, "docs/season1-web-start.txt"), path.join(destination, "START-HERE.txt"));
  fs.writeFileSync(path.join(destination, catalogPath), JSON.stringify({
    schemaVersion: catalog.schemaVersion,
    packages: [{ ...season, cases }]
  }, null, 2) + "\n");
}

if (require.main === module) {
  if (!process.argv[2]) throw new Error("Usage: node scripts/stage-season1.cjs destination");
  stageSeason1(path.resolve(__dirname, ".."), path.resolve(process.argv[2]));
}

module.exports = { stageSeason1 };
