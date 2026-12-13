const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const { copyWebAssets } = require("./assets.cjs");
const { stageSeason1 } = require("../scripts/stage-season1.cjs");
const seasonOne = process.argv.includes("--season-1");
const { version, productName, devDependencies } = require("./package.json");

const runtimeFiles = ["main.cjs", "assets.cjs", "protocol.cjs", "preload.cjs", "save-repository.cjs", "platform.cjs"];

async function build() {
  const [{ packager }, { flipFuses, FuseVersion, FuseV1Options, FuseState, getCurrentFuseWire }] =
    await Promise.all([import("@electron/packager"), import("@electron/fuses")]);
  const stage = await fs.mkdtemp(path.join(os.tmpdir(), "misdiagnosed-build-"));
  try {
    await fs.writeFile(path.join(stage, "package.json"), JSON.stringify({
      name: "misdiagnosed", productName, version, main: "main.cjs", private: true
    }));
    await Promise.all(runtimeFiles.map(file => fs.copyFile(path.join(__dirname, file), path.join(stage, file))));
    const source = path.resolve(__dirname, "..");
    const bundle = path.join(stage, "web");
    if (seasonOne) stageSeason1(source, bundle);
    else copyWebAssets(source, bundle);

    const disabled = [
      FuseV1Options.RunAsNode,
      FuseV1Options.EnableNodeOptionsEnvironmentVariable,
      FuseV1Options.EnableNodeCliInspectArguments,
      FuseV1Options.GrantFileProtocolExtraPrivileges
    ];
    const offlineZip = process.env.MISDIAGNOSED_ELECTRON_ZIP_DIR;
    const outputs = await packager({
      name: productName,
      executableName: productName,
      dir: stage,
      out: path.join(__dirname, "dist", seasonOne ? "season-1" : "."),
      platform: "win32",
      arch: "x64",
      electronVersion: devDependencies.electron,
      asar: true,
      overwrite: true,
      ...(offlineZip && { electronZipDir: path.resolve(offlineZip) }),
      download: {
        ...(process.env.ELECTRON_CACHE && { cacheRoot: path.resolve(process.env.ELECTRON_CACHE) })
      }
    });
    for (const output of outputs) {
      const exe = path.join(output, productName + ".exe");
      await flipFuses(exe, {
        version: FuseVersion.V1,
        ...Object.fromEntries(disabled.map(fuse => [fuse, false])),
        [FuseV1Options.OnlyLoadAppFromAsar]: true,
        [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true
      });
      const wire = await getCurrentFuseWire(exe);
      for (const fuse of disabled) assert.equal(wire[fuse], FuseState.DISABLE, "Fuse " + fuse);
      assert.equal(wire[FuseV1Options.OnlyLoadAppFromAsar], FuseState.ENABLE);
      assert.equal(wire[FuseV1Options.EnableEmbeddedAsarIntegrityValidation], FuseState.ENABLE);
      console.log(exe);
    }
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}

build().catch(error => { console.error(error); process.exitCode = 1; });
