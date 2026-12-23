import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const localesDir = join(root, "src", "locales");
const outFile = join(root, "electron", "native-locales.json");

const SHARED_KEYS = new Set([
  "place.local",
  "rail.thisComputer",
  "rail.thisMac",
  "rail.thisPc",
  "rail.remove",
  "computer.windows.start",
  "mcp.turnOn",
  "computer.badge.local",
  "room.aBot",
  "cloudHome.tryAgain",
]);
const kept = (key) => key.startsWith("native.") || key.startsWith("teamMove.") || SHARED_KEYS.has(key);

const catalog = JSON.parse(readFileSync(join(localesDir, "zh.json"), "utf8"));
const zh = Object.fromEntries(Object.entries(catalog).filter(([key]) => kept(key)));
writeFileSync(outFile, `${JSON.stringify({ zh })}\n`);
