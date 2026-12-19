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

const read = (code) => JSON.parse(readFileSync(join(localesDir, `${code}.json`), "utf8"));
const zh = Object.fromEntries(Object.entries(read("zh")).filter(([key]) => kept(key)));
const en = read("en");
const legacyErrors = Object.fromEntries([
  "native.approval.allThreads",
  "native.approval.pending",
  "native.approval.provider",
  "native.decider.accountRequired",
  "native.decider.jevRejected",
  "native.decider.workersRejected",
  "native.decider.routerRejected",
].map((key) => [key, en[key]]));

writeFileSync(outFile, `${JSON.stringify({ zh, legacyErrors })}\n`);
