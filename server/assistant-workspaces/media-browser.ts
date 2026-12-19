import { accessSync, constants, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { findCliCandidates, sealedFixture } from "../env-path.ts";

function isFile(path: string, mode = constants.F_OK): boolean {
  try {
    accessSync(path, mode);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function windowsLaunchers(application: string): string[] {
  try {
    return readdirSync(application).filter((name) => /^\d+(\.\d+){3}$/.test(name))
      .map((version) => join(application, version, "ego-browser.exe"));
  } catch {
    return [];
  }
}

export function mediaBrowserStatus() {
  const { platform, env } = process;
  if (platform !== "darwin" && platform !== "win32") return "unsupported";

  const localBin = join(homedir(), ".local", "bin");
  const path = [env.PATH, localBin].filter(Boolean).join(delimiter);
  const launchers = findCliCandidates("ego-browser", path);
  if (platform === "darwin") {
    if (launchers.some((file) => isFile(file, constants.X_OK))) return "available";
    const roots = sealedFixture() ? [] : ["/Applications"];
    roots.push(join(homedir(), "Applications"));
    return roots.some((root) => isFile(join(root, "ego lite.app", "Contents", "Info.plist")))
      ? "setupRequired" : "notInstalled";
  }

  const applications = [env.LOCALAPPDATA, env.ProgramFiles, env["ProgramFiles(x86)"], env.ProgramW6432]
    .flatMap((root) => root ? [join(root, "Citro Labs", "ego lite", "Application")] : []);
  if ([...launchers, ...applications.flatMap(windowsLaunchers)].some((file) => isFile(file))) return "available";
  return applications.some((root) => isFile(join(root, "ego.exe"))) ? "setupRequired" : "notInstalled";
}
