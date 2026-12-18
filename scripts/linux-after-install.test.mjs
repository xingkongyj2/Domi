import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const hook = path.join(root, "build", "linux-after-install.sh");
const removeHook = path.join(root, "build", "linux-after-remove.sh");
const temporaryDirectories = [];

function fixture() {
  const appRoot = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "omb-deb-upgrade-"));
  temporaryDirectories.push(appRoot);
  const resources = path.join(appRoot, "resources");
  const cuaRoot = path.join(resources, "cua-linux-x64");
  fs.mkdirSync(cuaRoot, { recursive: true, mode: 0o775 });
  for (const directory of [appRoot, resources, cuaRoot]) fs.chmodSync(directory, 0o775);
  for (const executable of ["cua-driver", "cua-cursor-theme"]) {
    fs.writeFileSync(path.join(cuaRoot, executable), "fixture", { mode: 0o664 });
    fs.chmodSync(path.join(cuaRoot, executable), 0o664);
  }
  const chromiumSandbox = path.join(appRoot, "chrome-sandbox");
  fs.writeFileSync(chromiumSandbox, "fixture", { mode: 0o664 });
  fs.chmodSync(chromiumSandbox, 0o664);
  return { appRoot, resources, cuaRoot, chromiumSandbox };
}

function runHook(appRoot) {
  return spawnSync("/bin/sh", [hook], {
    encoding: "utf8",
    env: { ...process.env, DOMI_POSTINSTALL_TEST_ROOT: appRoot },
  });
}

function runRemoveHook(appRoot, operation = "remove") {
  return spawnSync("/bin/sh", [removeHook, operation], {
    encoding: "utf8",
    env: { ...process.env, DOMI_POSTINSTALL_TEST_ROOT: appRoot },
  });
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe("Linux DEB sandbox policy", () => {

  it.skipIf(process.platform === "win32")("keeps both privileged hooks valid POSIX shell", () => {
    for (const script of [hook, removeHook]) {
      const result = spawnSync("/bin/sh", ["-n", script], { encoding: "utf8" });
      expect(result.status, result.stderr).toBe(0);
    }
  });
});

describe.skipIf(process.platform !== "linux")("Linux DEB upgrade hook", () => {

  it("refuses to follow a replaced package directory symlink", () => {
    const { appRoot, resources } = fixture();
    const external = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "omb-deb-external-"));
    temporaryDirectories.push(external);
    fs.chmodSync(external, 0o777);
    fs.rmSync(resources, { recursive: true });
    fs.symlinkSync(external, resources, "dir");

    const result = runHook(appRoot);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("missing or unsafe");
    expect(fs.lstatSync(external).mode & 0o777).toBe(0o777);
  });


  it("fails the install when the Chromium sandbox is replaced by a symlink", () => {
    const { appRoot, chromiumSandbox } = fixture();
    const external = path.join(appRoot, "external-sandbox");
    fs.writeFileSync(external, "fixture", { mode: 0o755 });
    fs.unlinkSync(chromiumSandbox);
    fs.symlinkSync(external, chromiumSandbox, "file");

    const result = runHook(appRoot);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Chromium sandbox is missing or unsafe");
  });

  it("reads numeric procfs sysctls without byte-at-a-time shell reads", () => {
    const { appRoot, systemRoot } = fixture();
    // A harmless read-only stand-in with the same numeric procfs handler.
    // Unlike an ordinary fixture file, procfs ends a subsequent read at EOF;
    // dash's read builtin therefore exits 1 before seeing the newline.
    const procSysctl = "/proc/sys/kernel/core_uses_pid";
    expect(fs.readFileSync(procSysctl, "utf8").trim()).toMatch(/^[01]$/);
    const restriction = path.join(systemRoot, "apparmor_restrict_unprivileged_userns");
    fs.unlinkSync(restriction);
    fs.symlinkSync(procSysctl, restriction);
    const result = runHook(appRoot);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("profile operation: -r");
  });

  it.each(["0", "1"])("reads an unterminated restriction value %s", (value) => {
    const { appRoot, systemRoot } = fixture();
    fs.writeFileSync(path.join(systemRoot, "apparmor_restrict_unprivileged_userns"), value);
    const result = runHook(appRoot);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("profile operation: -r");
  });

  it.each(["", "2\n", "0 1\n", "disabled\n"])("fails closed for an invalid restriction value %j", (value) => {
    const { appRoot, systemRoot } = fixture();
    fs.writeFileSync(path.join(systemRoot, "apparmor_restrict_unprivileged_userns"), value);
    const result = runHook(appRoot);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("restriction is invalid");
    expect(result.stdout).not.toContain("profile operation");
  });

  it("installs in a Docker container on a restricted host, staging the policy for the host", () => {
    // Docker shows the host's restriction sysctl but not the host's AppArmor:
    // a clean ubuntu:24.04 container on a stock Ubuntu 24.04 host.
    const { appRoot, systemRoot, apparmorStatus, apparmorDir } = fixture();
    fs.writeFileSync(apparmorStatus, "#!/bin/sh\nexit 1\n");
    fs.writeFileSync(path.join(systemRoot, "container"), "docker\n");
    const result = runHook(appRoot);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toContain("AppArmor belongs to this container's host");
    expect(result.stdout).not.toContain("profile operation");
    expect(fs.readFileSync(path.join(apparmorDir, "domi-browser"), "utf8")).toBe(fs.readFileSync(browserPolicy, "utf8"));
  });

  it("treats pacman's post_remove, which passes the old version, as an uninstall", () => {
    const { appRoot, apparmorDir } = fixture();
    expect(runHook(appRoot).status).toBe(0);
    const profile = path.join(apparmorDir, "domi-browser");
    const removed = runRemoveHook(appRoot, "0.1.149-1");
    expect(removed.status, removed.stderr).toBe(0);
    expect(fs.existsSync(profile)).toBe(false);
  });

  it("keeps the exact policy available for repair if the kernel refuses to unload it", () => {
    const { appRoot, apparmorDir, parser } = fixture();
    expect(runHook(appRoot).status).toBe(0);
    fs.writeFileSync(parser, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    const result = runRemoveHook(appRoot);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("could not unload");
    expect(fs.existsSync(path.join(apparmorDir, "domi-browser"))).toBe(true);
  });

  it("rejects a test override outside the private temporary root", () => {
    const result = runHook(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("must stay under /tmp");
  });

  it("resolves the test root before applying the temporary-directory boundary", () => {
    const escaped = path.join(fs.realpathSync(os.tmpdir()), "..", path.relative("/", root));
    const result = runHook(escaped);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("must stay under /tmp");
  });
});
