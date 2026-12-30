import { accessSync, constants, readdirSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { findCliCandidates, sealedFixture } from "./env-path.ts";
import { serverMayRunFrom } from "./bot-box/program-trust.ts";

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

type EgoInstallation = { status: "available"; executable: string } | { status: "unsupported" | "restricted" | "setupRequired" | "notInstalled" };

function egoInstallation(): EgoInstallation {
  const { platform, env } = process;
  if (platform !== "darwin" && platform !== "win32") return { status: "unsupported" };

  const path = [env.PATH, join(homedir(), ".local", "bin")].filter(Boolean).join(delimiter);
  const windows = platform === "win32";
  const applications = windows ? [env.LOCALAPPDATA, env.ProgramFiles, env["ProgramFiles(x86)"], env.ProgramW6432]
    .flatMap((root) => root ? [join(root, "Citro Labs", "ego lite", "Application")] : []) : [];
  const launchers = windows
    ? [...findCliCandidates("ego-browser", path).filter((file) => /\.exe$/i.test(file)), ...applications.flatMap(windowsLaunchers)]
    : findCliCandidates("ego-browser", path);
  let restricted = false;
  for (const file of launchers) {
    if (!isAbsolute(file) || !isFile(file, windows ? constants.F_OK : constants.X_OK)) continue;
    try {
      const executable = realpathSync(file);
      if (serverMayRunFrom(file) && serverMayRunFrom(executable)) return { status: "available", executable };
      restricted = true;
    } catch { continue; }
  }
  if (restricted) return { status: "restricted" };
  const installed = windows ? applications.some((root) => isFile(join(root, "ego.exe"))) :
    [join(homedir(), "Applications"), ...(sealedFixture() ? [] : ["/Applications"])]
      .some((root) => isFile(join(root, "ego lite.app", "Contents", "Info.plist")));
  return { status: installed ? "setupRequired" : "notInstalled" };
}

export const egoBrowserStatus = () => egoInstallation().status;

export function egoBrowserServer() {
  const ego = egoInstallation();
  if (ego.status !== "available") return undefined;
  return { command: ego.executable, args: ["mcp", "serve"], env: {} };
}
