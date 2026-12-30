import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DATA_DIR } from "../../config.ts";
import { acpHandshake } from "../../engine-handshake.ts";
import { enginesBinDir, npmCopyVersion } from "../../engine-install.ts";
import { updateNpmEngineStaged } from "../../engine-npm-update.ts";
import { augmentedPath } from "../../env-path.ts";
import { DSH_ARGS, DSH_VERSION } from "../../engine-versions.ts";

export const DSH_PACKAGE = "@deepseek-ai/dsh";

export function dshCommand(baseDir = DATA_DIR): string {
  return join(enginesBinDir(baseDir), process.platform === "win32" ? "dsh.cmd" : "dsh");
}

export function dshInstalled(baseDir = DATA_DIR): boolean {
  return npmCopyVersion(DSH_PACKAGE, baseDir) === DSH_VERSION && existsSync(dshCommand(baseDir));
}

async function verify(command: string) {
  const home = await mkdtemp(join(tmpdir(), "domi-dsh-install-"));
  try {
    return await acpHandshake(command, DSH_ARGS, {
      HOME: home, USERPROFILE: home, DSH_HOME: join(home, ".dsh"), PATH: augmentedPath(),
      SYSTEMROOT: process.env.SYSTEMROOT, TEMP: home, TMP: home, TMPDIR: home,
    });
  } finally {
    await rm(home, { recursive: true, force: true, maxRetries: 3 });
  }
}

export async function ensureDeepSeekHarness(baseDir = DATA_DIR): Promise<string> {
  if (!dshInstalled(baseDir)) {
    await updateNpmEngineStaged({ pkg: DSH_PACKAGE, version: DSH_VERSION, cli: "dsh", baseDir, beforeSwitch: verify });
    if (!dshInstalled(baseDir)) throw new Error("DeepSeek Harness " + DSH_VERSION + " is not installed.");
  }
  return dshCommand(baseDir);
}
