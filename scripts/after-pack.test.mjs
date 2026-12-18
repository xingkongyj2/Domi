import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import afterPack from "./after-pack.mjs";

const temporaryDirectories = [];

function fixture() {
  const appOutDir = fs.mkdtempSync(path.join(os.tmpdir(), "omb-after-pack-"));
  temporaryDirectories.push(appOutDir);
  const resources = path.join(appOutDir, "resources");
  fs.mkdirSync(resources, { recursive: true, mode: 0o775 });
  for (const directory of [appOutDir, resources]) fs.chmodSync(directory, 0o775);
  return { appOutDir, resources };
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe.skipIf(process.platform === "win32")("Linux afterPack permissions", () => {
  it("repairs packaged app and resource directory modes", async () => {
    const { appOutDir, resources } = fixture();

    await afterPack({ electronPlatformName: "linux", appOutDir });

    for (const directory of [appOutDir, resources]) {
      expect(fs.lstatSync(directory).mode & 0o777).toBe(0o755);
    }
  });

  it("fails closed when the resources root is replaced by a symlink", async () => {
    const { appOutDir, resources } = fixture();
    const replacement = path.join(appOutDir, "replacement");
    fs.mkdirSync(replacement);
    fs.rmSync(resources, { recursive: true });
    fs.symlinkSync(replacement, resources, "dir");
    await expect(afterPack({ electronPlatformName: "linux", appOutDir })).rejects.toThrow(
      "must be a real directory",
    );
  });

  it("leaves non-Linux package modes unchanged", async () => {
    const { appOutDir, resources } = fixture();
    await afterPack({ electronPlatformName: "darwin", appOutDir });
    expect(fs.lstatSync(resources).mode & 0o777).toBe(0o775);
  });
});

describe("desktop browser package gate", () => {
  it("rejects a missing browser manifest instead of accepting partial resources", async () => {
    const { appOutDir, resources } = fixture();
    fs.mkdirSync(path.join(resources, "browser-engine"));
    await expect(afterPack({ electronPlatformName: "win32", arch: 1, appOutDir }))
      .rejects.toThrow(/manifest\.json/);
  });

  it("rejects an unsupported package architecture before accepting the browser", async () => {
    const { appOutDir, resources } = fixture();
    fs.mkdirSync(path.join(resources, "browser-engine"));
    await expect(afterPack({ electronPlatformName: "win32", arch: 0, appOutDir }))
      .rejects.toThrow(/Unsupported desktop browser package architecture/);
  });
});

describe("bundled npm package gate", () => {
  function stageNpm(resources, { withNodeModules = true, withCli = true } = {}) {
    const npm = path.join(resources, "npm");
    fs.mkdirSync(path.join(npm, "bin"), { recursive: true });
    fs.mkdirSync(path.join(npm, "lib"), { recursive: true });
    if (withCli) fs.writeFileSync(path.join(npm, "bin", "npm-cli.js"), "");
    fs.writeFileSync(path.join(npm, "lib", "cli.js"), "");
    fs.writeFileSync(path.join(npm, "package.json"), "{}");
    if (withNodeModules) {
      for (const mod of [path.join("@npmcli", "config"), "cmd-shim", "pacote"]) {
        fs.mkdirSync(path.join(npm, "node_modules", mod), { recursive: true });
      }
    }
  }

  it("accepts a complete bundled npm tree with node_modules", async () => {
    const { appOutDir, resources } = fixture();
    stageNpm(resources);
    await expect(afterPack({ electronPlatformName: "win32", arch: 1, appOutDir })).resolves.toBeUndefined();
  });

  it("fails closed when electron-builder dropped resources/npm/node_modules", async () => {
    const { appOutDir, resources } = fixture();
    stageNpm(resources, { withNodeModules: false });
    await expect(afterPack({ electronPlatformName: "win32", arch: 1, appOutDir }))
      .rejects.toThrow(/Bundled npm node_modules is missing/);
  });

  it("fails closed when resources/npm/bin/npm-cli.js is missing", async () => {
    const { appOutDir, resources } = fixture();
    stageNpm(resources, { withCli: false });
    await expect(afterPack({ electronPlatformName: "win32", arch: 1, appOutDir }))
      .rejects.toThrow(/Bundled npm resource is missing/);
  });
});
