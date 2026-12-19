import assert from "node:assert/strict";
import test from "node:test";
import { createEgoBrowser } from "./ego-browser.mjs";

for (const platform of ["darwin", "win32"]) {
  test(`${platform} checks the local app and runs one bundled installer per installation`, async () => {
    let installed = false;
    const calls = [];
    const browser = createEgoBrowser({
      scripts: "/fixture/skills/ego-browser/scripts", platform, home: "/fixture/home",
      env: { SystemRoot: "C:\\Windows", LOCALAPPDATA: "C:\\fixture" },
      inspect: async (file) => {
        const suffix = platform === "darwin" ? "ego lite.app/Contents/Info.plist" : "Citro Labs\\ego lite\\Application\\ego.exe";
        assert.ok(file.endsWith(suffix));
        if (!installed) throw Object.assign(new Error("missing"), { code: "ENOENT" });
        return { isFile: () => true };
      },
      run: async (exe, args) => { calls.push([exe, args]); installed = true; },
    });
    assert.equal(await browser.state(), "missing");
    const first = browser.install();
    assert.equal(browser.install(), first);
    assert.equal(await browser.state(), "installing");
    await first;
    assert.equal(await browser.state(), "installed");
    await browser.install();
    assert.equal(calls.length, 1);
    assert.match(calls[0][1].at(-1), platform === "darwin" ? /install-macos\.sh$/ : /install-windows\.ps1$/);
  });
}
