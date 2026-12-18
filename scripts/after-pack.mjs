import { chmod, lstat, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verifyBrowserBundle } from "./prepare-browser.mjs";
import { pinnedDuckdbVersion, pinnedResvgVersion, verifyDuckdbTree } from "./prepare-duckdb.mjs";
import { verifyBundledNpm } from "./prepare-npm.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const KEPT_MAC_LPROJ = new Set(["en.lproj", "en_US.lproj", "zh_CN.lproj", "zh_TW.lproj", "Base.lproj"]);
const KEPT_PAK_LOCALES = new Set(["en-US.pak", "zh-CN.pak", "zh-TW.pak"]);

async function requireRealDirectory(directory, mode = 0o755) {
  const details = await lstat(directory);
  if (!details.isDirectory() || details.isSymbolicLink()) {
    throw new Error(`Package resource must be a real directory: ${directory}`);
  }
  if (mode !== undefined) await chmod(directory, mode);
}

// Electron ships ~55 Chromium locales (~47 MB on macOS). Domi only ships en + zh,
// so strip unused .lproj directories / .pak files before signing and archiving.
async function pruneElectronLocales(appOutDir, platform) {
  if (platform === "darwin") {
    const appDir = path.join(appOutDir, "Domi.app");
    const dirs = [
      path.join(appDir, "Contents", "Resources"),
      path.join(appDir, "Contents", "Frameworks", "Electron Framework.framework", "Versions", "A", "Resources"),
    ];
    for (const dir of dirs) {
      let entries;
      try {
        entries = await readdir(dir, { withFileTypes: true });
      } catch (error) {
        if (error?.code === "ENOENT") continue;
        throw error;
      }
      for (const entry of entries) {
        if (entry.isDirectory() && entry.name.endsWith(".lproj") && !KEPT_MAC_LPROJ.has(entry.name)) {
          await rm(path.join(dir, entry.name), { recursive: true, force: true });
        }
      }
    }
    return;
  }

  const localesDir = path.join(appOutDir, "locales");
  let entries;
  try {
    entries = await readdir(localesDir, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT") return;
    throw error;
  }
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(".pak") && !KEPT_PAK_LOCALES.has(entry.name)) {
      await rm(path.join(localesDir, entry.name), { force: true });
    }
  }
}

// The DuckDB binding the server requires at runtime (server/data/engine.ts):
// the pinned packages, the native binding beside its library, and on macOS
// only this app's slice, so an Intel Mac never gets an arm64-only dylib.
async function validateDuckdb(resources, platform, arch, required) {
  const duckdb = path.join(resources, "duckdb");
  const present = await lstat(duckdb).then(() => true, (error) => {
    if (error?.code === "ENOENT") return false;
    throw error;
  });
  // Unit fixtures carry only the resources they test; a real build fails
  // closed because electron-builder only warns about a missing `from`.
  if (!present && !required) return;
  if (!arch) throw new Error(`Unsupported DuckDB package architecture: ${arch}`);
  await requireRealDirectory(duckdb, platform === "win32" ? undefined : 0o755);
  await verifyDuckdbTree(duckdb, platform, arch, pinnedDuckdbVersion(root), pinnedResvgVersion(root));
}

async function validateBundledNpm(resources, platform, required) {
  const npm = path.join(resources, "npm");
  const present = await lstat(npm).then(() => true, (error) => {
    if (error?.code === "ENOENT") return false;
    throw error;
  });
  if (!present && !required) return;
  await requireRealDirectory(npm, platform === "win32" ? undefined : 0o755);
  verifyBundledNpm(npm);
}

// electron-builder normalizes copied resource directories to 0775. That is
// unsafe for a root-owned executable path after DEB/AppImage installation, so
// repair and revalidate the exact tree after resources are copied and before
// either artifact target is assembled.
export default async function afterPack(context) {
  const resources = context.packager?.getResourcesDir?.(context.appOutDir) ?? (
    context.electronPlatformName === "darwin"
      ? path.join(context.appOutDir, "Domi.app", "Contents", "Resources")
      : path.join(context.appOutDir, "resources")
  );
  await pruneElectronLocales(context.appOutDir, context.electronPlatformName);
  const browserRoot = path.join(resources, "browser-engine");
  const hasBrowser = await lstat(browserRoot).then(() => true, (error) => {
    if (error?.code === "ENOENT") return false;
    throw error;
  });
  const arch = { 1: "x64", 3: "arm64" }[context.arch];
  // electron-builder warns and skips missing extraResources. A real package
  // must fail here, before signing, rather than silently ship without Chrome.
  if (hasBrowser || context.packager) {
    if (!arch) throw new Error(`Unsupported desktop browser package architecture: ${context.arch}`);
    await verifyBrowserBundle(browserRoot, `${context.electronPlatformName}-${arch}`);
  }
  await validateDuckdb(resources, context.electronPlatformName, arch, Boolean(context.packager));
  await validateBundledNpm(resources, context.electronPlatformName, Boolean(context.packager));

  if (context.electronPlatformName !== "linux") return;

  for (const directory of [context.appOutDir, resources]) {
    await requireRealDirectory(directory);
  }
}
