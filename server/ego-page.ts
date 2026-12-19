import { execFile } from "node:child_process";
import { isIP } from "node:net";
import { randomUUID } from "node:crypto";
import { addressClass, ownAddresses, listed } from "../electron/egress-addresses.mjs";
import { publicBrowserUrl } from "../shared/ego-browser.ts";
import { resolveTarget } from "./resolve-target.ts";
import { withinSignal } from "./wait-probes.ts";

export function runEgoCli(executable: string, script: string, timeout: number, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(executable, ["nodejs"], { windowsHide: true, timeout, signal, maxBuffer: 256 * 1024 }, (error, stdout, stderr) =>
      error ? reject(error) : resolve(stdout + "\n" + stderr));
    child.stdin?.on("error", () => {});
    child.stdin?.end(script);
  });
}

export async function egoPublicHost(host: string, caller?: AbortSignal) {
  const timeout = AbortSignal.timeout(3500);
  const signal = caller ? AbortSignal.any([caller, timeout]) : timeout;
  const addresses = await withinSignal(resolveTarget(host), signal).catch(() => []);
  const own = ownAddresses();
  // The browser follows its configured TUN proxy; direct HTTP probes still require pinned public addresses.
  return addresses.length > 0 && addresses.every(({ address }) => !listed(own, address) &&
    (addressClass(address, own) === "public" || (!isIP(host) && /^198\.(18|19)\./.test(address))));
}

const openScript = String.raw`
const task = await createTaskSpace(space);
let page = task.page("p1");
let result = { opened: false, error: "Ego 未能载入目标页面。" };
for (let attempt = 0; attempt < 2; attempt++) {
  let failure = "";
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 18000 });
  } catch (error) {
    failure = String(error);
    if (!attempt && failure.includes("blocks CDP access to all extensions")) {
      page = await task.newPage();
      continue;
    }
    if (/user.control|ownership|taken over/i.test(failure)) break;
  }
  const current = await page.url();
  if (/^https:\/\//.test(current)) {
    const state = await page.evaluate(() => ({
      loaded: document.documentURI.startsWith("https://"),
      status: performance.getEntriesByType("navigation")[0]?.responseStatus || 0,
    }));
    if (state.loaded && (!failure || current === url)) {
      if (state.status >= 400) result.error = "页面返回 HTTP " + state.status + "。";
      else result = { opened: true, label: page.label };
      break;
    }
  }
  const code = failure.match(/\bERR_[A-Z_]+\b/)?.[0];
  if (code) result.error = "Ego 打开页面时收到 " + code + "。";
  else if (/timeout/i.test(failure)) result.error = "Ego 打开页面超时。";
  if (!/timeout|ERR_CONNECTION_(?:CLOSED|RESET|TIMED_OUT)/i.test(failure)) break;
}
console.log("DOMI_EGO_OPEN " + JSON.stringify(result));
`;

export async function openEgoPage(executable: string, value: string, signal?: AbortSignal) {
  const url = publicBrowserUrl(value);
  if (!url || !await egoPublicHost(url.hostname, signal)) {
    return { opened: false, error: "网址无效、无法解析或指向受限网络。" };
  }
  signal?.throwIfAborted();
  const name = "const space = " + JSON.stringify("Domi 打开 " + randomUUID()) + ";\n";
  const cleanup = (keep: string[]) => runEgoCli(executable, name +
    'const entry = (await listTaskSpaces()).find(s => s.name === space);\n' +
    'if (entry?.ownership === "agent") {const task = await useTaskSpace(space); await task.finish({keep:' +
    JSON.stringify(keep) + '}); console.log("DOMI_EGO_FINISHED");}', 8000);
  try {
    const output = await runEgoCli(executable, name + "const url = " + JSON.stringify(url.href) + ";\n" + openScript, 45000, signal);
    const marker = "DOMI_EGO_OPEN ";
    const line = output.split(/\r?\n/).find(row => row.startsWith(marker));
    if (!line) throw new Error("Missing Ego result");
    const result = JSON.parse(line.slice(marker.length));
    signal?.throwIfAborted();
    if (result.opened === true && typeof result.label === "string" && /^p\d+$/.test(result.label)) {
      const receipt = await cleanup([result.label]);
      if (receipt.split(/\r?\n/).includes("DOMI_EGO_FINISHED")) return { opened: true, via: "ego", url: url.href };
      return { opened: false, error: "Ego 页面的控制权已变更，无法确认标签页是否保留。" };
    }
    await cleanup([]);
    return { opened: false, via: "ego", error: typeof result.error === "string" ? result.error.slice(0, 160) : "页面未载入。" };
  } catch {
    await cleanup([]).catch(() => {});
    signal?.throwIfAborted();
    return { opened: false, via: "ego", error: "Ego 未返回打开页面的确认。" };
  }
}
