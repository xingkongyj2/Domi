import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

export function createEgoBrowser({ scripts, platform = process.platform, env = process.env, home = homedir(), inspect = stat, run = exec }) {
  let installation;
  async function state() {
    if (installation) return "installing";
    let candidates;
    if (platform === "darwin") {
      candidates = ["/Applications", path.join(home, "Applications")].map(root => path.join(root, "ego lite.app", "Contents", "Info.plist"));
    } else if (platform === "win32") {
      candidates = [env.LOCALAPPDATA, env.ProgramFiles, env["ProgramFiles(x86)"], env.ProgramW6432].filter(Boolean)
        .map(root => path.win32.join(root, "Citro Labs", "ego lite", "Application", "ego.exe"));
    } else {
      return "unsupported";
    }
    for (const file of candidates) {
      try {
        if ((await inspect(file)).isFile()) return "installed";
      } catch (error) {
        if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
      }
    }
    return "missing";
  }
  function install() {
    if (installation) return installation;
    const before = state();
    installation = (async () => {
      const status = await before;
      if (status !== "missing") return;
      if (platform === "darwin") {
        await run("/bin/sh", [path.join(scripts, "install-macos.sh")]);
      } else {
        const powershell = path.win32.join(env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
        await run(powershell, ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "RemoteSigned", "-File", path.join(scripts, "install-windows.ps1")], { windowsHide: true });
      }
    })().finally(() => { installation = undefined; });
    return installation;
  }
  return { state, install };
}
