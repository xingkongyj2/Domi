import { egoPublicHost, runEgoCli } from "../ego-page.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { PANHUNT_DRIVES, mediaResourceUrl, type PanHuntDrive } from "../../shared/media-library.ts";

const mediaRoutes: Record<string, RegExp> = {
  "www.sotvla.cc": /^\/(?:detail|play)\.php\?api_id=\d+&vod_id=\d+(?:&src=\d+&ep=\d+)?$/,
  "www.fqdm.cc": /^\/index\.php\/vod\/(?:detail|play)\/id\/\d+(?:\/sid\/\d+\/nid\/\d+)?\.html$/,
  "fdzys.com": /^\/(?:dongman|play)\/[\w/-]+$/,
  "www.netflixgc.net": /^\/(?:detail|play)\/[\d-]+\.html$/,
  "www1.ikanbot.com": /^\/play\/\d+$/,
  "v.qq.com": /^\/x\/cover\/[\w/-]+\.html$/,
  "wetv.vip": /^\/[\w-]+\/play\/[\w%-]+\/[\w%-]+$/,
  "www.iflix.com": /^\/[\w-]+\/play\/[\w%-]+\/[\w%-]+$/,
  "pan.quark.cn": /^\/s\/[\w-]+(?:\?pwd=[\w-]+)?$/,
  "pan.baidu.com": /^\/s\/[\w-]+(?:\?pwd=[\w-]+)?$/,
  "drive.uc.cn": /^\/s\/[\w-]+(?:\?public=1)?$/,
  "www.alipan.com": /^\/s\/[\w-]+$/,
  "pan.xunlei.com": /^\/s\/[\w-]+(?:\?pwd=[\w-]+)?$/,
};

export function isEgoMediaPage(value: string): boolean {
  const url = mediaResourceUrl(value);
  return !!url && !url.hash && Object.hasOwn(mediaRoutes, url.hostname) && mediaRoutes[url.hostname]!.test(url.pathname + url.search);
}

type Job = { kind: "page" | "online" | "drives"; url: string; episode?: number; driveType?: PanHuntDrive };
const publicUrl = z.string().max(2048).refine((value) => mediaResourceUrl(value) !== null);
const outcome = z.object({
  status: z.enum(["reachable", "unreachable", "unchecked"]),
  title: z.string().max(240).optional(), excerpt: z.string().max(1200).optional(), error: z.string().max(300).optional(),
  httpStatus: z.int().optional(), mentions: z.array(z.string().max(140)).max(4).optional(),
  episodeLinks: z.array(z.object({ label: z.string().max(80), url: publicUrl })).max(3).optional(),
  items: z.array(z.object({ title: z.string().max(240), url: publicUrl, provider: z.string().max(240) })).max(40).optional(),
  reportedTotal: z.int().nonnegative().optional(), countsByDrive: z.record(z.string(), z.int().nonnegative()).optional(),
});
const marker = "DOMI_EGO_RESULT ";
const browserRead = String.raw`
const task = await createTaskSpace(space);
async function inspect(pages, index, job) {
  try {
    let page = pages[index];
    let navError = "";
    const navigation = { waitUntil: "domcontentloaded", timeout: 18000 };
    try { await page.goto(job.url, navigation); } catch (error) {
      if (page.label === "p1" && String(error).includes("blocks CDP access to all extensions")) {
        page = await task.newPage();
        pages[index] = page;
        try { await page.goto(job.url, navigation); } catch (retry) { navError = String(retry).split("\n")[0].slice(0,180); }
      } else { navError = String(error).split("\n")[0].slice(0,180); }
    }
    const target = new URL(job.url);
    const actual = new URL(await page.url());
    const baiduShare = target.hostname === "pan.baidu.com" && actual.pathname === "/share/init" &&
      actual.searchParams.get("surl") === target.pathname.slice(4);
    if (actual.origin !== target.origin || (!baiduShare && (actual.pathname !== target.pathname || actual.search !== target.search))) {
      return { status: "unchecked", error: navError || "页面已跳转，未读取原链接以外的页面。" };
    }
    const share = /^(pan\.|drive\.uc\.|www\.alipan\.)/.test(target.hostname);
    try {
      await page.waitForFunction(({kind, share}) => {
        const text = document.body?.innerText ?? "";
        if (kind === "drives") return !!document.querySelector("li a[aria-label^='打开']") || /没有找到|未找到|暂无结果|找到\s*0\s*条|限流|稍后再试/.test(text);
        if (kind === "online") return !!document.querySelector("a[rel~=nofollow] h3,a[rel~=nofollow] h2") || /暂无结果|未找到/.test(text);
        return share ? /文件名|分享已|已被|已过期|失效|禁止访问|提取码|暂无文件|空文件夹/.test(text) : text.trim().length > 0;
      }, {kind:job.kind, share}, {timeout:job.kind === "drives" ? 18000 : 6000});
    } catch {}
    return await page.evaluate(({job, origin, path, query, driveLabels}) => {
      if (location.origin !== origin || location.pathname !== path || location.search !== query || document.documentURI.startsWith("chrome-error:")) {
        return {status:"unchecked", error:"目标页面未载入。"};
      }
      const text = document.body?.innerText.trim() ?? "";
      const title = document.title.slice(0,240);
      const code = performance.getEntriesByType("navigation")[0]?.responseStatus;
      if (code >= 400 || /^(?:40[1349]|5\d\d)\b/.test(title)) {
        return {status:"unreachable", httpStatus:code >= 400 ? code : Number(title.slice(0,3)), title};
      }
      if (!text) return {status:"unchecked", title, error:"页面未显示内容。"};
      if (job.kind !== "page") {
        const online = job.kind === "online";
        const driveLabel = driveLabels[job.driveType];
        const totalMatch = !online && text.match(/(?:^|\n)找到\s*([\d,]+)\s*条/);
        const countsByDrive = {};
        if (totalMatch) {
          for (const button of document.querySelectorAll("button")) {
            const [label, count] = button.innerText.trim().split(/\s+/);
            const type = Object.keys(driveLabels).find(key => driveLabels[key] === label);
            if (type && /^\d+$/.test(count)) countsByDrive[type] = Number(count);
          }
        }
        const anchors = online ? document.querySelectorAll("a[rel~=nofollow]") : document.querySelectorAll("li a[aria-label^='打开']");
        const items = [], seen = new Set();
        for (const a of anchors) {
          if (driveLabel && a.closest("section")?.querySelector("h2,h3")?.textContent.trim() !== driveLabel) continue;
          const provider = online ? a.querySelector("h3")?.innerText.trim() : "";
          const title = online ? (provider ? [...a.querySelectorAll("span")].at(-1)?.innerText : a.querySelector("h2")?.innerText) :
            a.closest("li")?.querySelector("p[title]")?.innerText;
          let url;
          try {url=new URL(a.href);} catch {continue;}
          if (!title?.trim() || url.protocol !== "https:" || url.username || url.password || url.port ||
              !url.hostname.includes(".") || /(?:^|\.)(?:localhost|local|internal)$|^[\d.]+$/.test(url.hostname) || url.href.length>2048 || seen.has(url.href)) continue;
          seen.add(url.href);
          items.push({title:title.trim().slice(0,240),url:url.href,provider:(provider || url.hostname).slice(0,240)});
          if (items.length === (online ? 8 : 40)) break;
        }
        const absentGroup = driveLabel && totalMatch && Object.keys(countsByDrive).length && !countsByDrive[job.driveType];
        if (!items.length && !absentGroup && !/没有找到|未找到|暂无结果|找到\s*0\s*条/.test(text)) {
          return {status:"unchecked",title,error:/限流|稍后再试/.test(text) ? "搜索页提示稍后再试。" : "搜索页未显示结果。"};
        }
        return {status:"reachable", title, items, ...(totalMatch && { reportedTotal:Number(totalMatch[1].replaceAll(",","")), countsByDrive })};
      }
      const result = {status:"reachable",title,excerpt:text.slice(0,1200)};
      if (!job.episode) return result;
      const mentions = [], episodeLinks = [];
      for (const match of text.matchAll(new RegExp("(?<![0-9])0*"+job.episode+"(?![0-9])","g"))) {
        mentions.push(text.slice(Math.max(0,match.index-40),match.index+match[0].length+40));
        if (mentions.length===4) break;
      }
      const label = new RegExp("^(?:第|EP(?:isode)?)?\\s*0*"+job.episode+"\\s*(?:集|话|話|期)?(?:\\s*VIP)?$","i");
      for (const a of document.querySelectorAll("a[href]")) {
        if (!label.test(a.innerText.trim()) || a.origin !== origin || !a.href.startsWith("https://") || a.href.length>2048 || a.hash) continue;
        episodeLinks.push({url:a.href,label:a.innerText.trim().slice(0,80)});
        if (episodeLinks.length===3) break;
      }
      return {...result,mentions,episodeLinks};
    }, {job, origin:actual.origin, path:actual.pathname, query:actual.search, driveLabels});
  } catch (error) {return {status:"unchecked",error:String(error).split("\n")[0].slice(0,240)};}
}
const pages=[task.page("p1")];
while (pages.length<Math.min(jobs.length,4)) pages.push(await task.newPage());
const results=[];
for (let start=0;start<jobs.length;start+=pages.length) {
  results.push(...await Promise.all(jobs.slice(start,start+pages.length).map((job,i)=>inspect(pages,i,job))));
}
console.log("DOMI_EGO_RESULT "+JSON.stringify(results));
`;

async function runBrowser(executable: string, jobs: Job[], signal?: AbortSignal) {
  const space = "Domi 片源 " + randomUUID();
  const name = "const space = " + JSON.stringify(space) + ";\n";
  try {
    signal?.throwIfAborted();
    const input = "const jobs = " + JSON.stringify(jobs) + ";\nconst driveLabels = " + JSON.stringify(PANHUNT_DRIVES) + ";\n";
    const stdout = await runEgoCli(executable, name + input + browserRead, 45000, signal);
    const row = stdout.split(/\r?\n/).find((line) => line.startsWith(marker));
    if (!row) throw new Error("没有收到页面读取结果");
    const results = z.array(outcome).length(jobs.length).parse(JSON.parse(row.slice(marker.length)));
    return results.map((result, i) => ({ ...result, url: jobs[i]!.url, via: "ego" as const }));
  } catch (error) {
    signal?.throwIfAborted();
    const reason = (error as NodeJS.ErrnoException).code;
    const message = reason === "ENOENT" ? "找不到 Ego 可执行文件。" : "Ego 本次未返回有效的页面读取结果。";
    return jobs.map(({url}) => ({url, via: "ego" as const, status: "unchecked" as const, error: message}));
  } finally {
    await runEgoCli(executable, name + `const entry=(await listTaskSpaces()).find(s=>s.name===space);
if(entry?.ownership==="agent") {const task=await useTaskSpace(space);await task.finish({keep:[]});}`, 6000).catch(() => {});
  }
}

async function read(executable: string, jobs: Job[], signal?: AbortSignal) {
  const hosts = [...new Set(jobs.map((job) => new URL(job.url).hostname))];
  const targets = new Map(await Promise.all(hosts.map(async (host) => [host, await egoPublicHost(host, signal)] as const)));
  const allowed = jobs.filter((job) => targets.get(new URL(job.url).hostname));
  const results = allowed.length ? await runBrowser(executable, allowed, signal) : [];
  const byUrl = new Map(results.map((result) => [result.url, result]));
  return jobs.map(({url}) => byUrl.get(url) ?? {
    url, status: "unchecked" as const, via: "none" as const, error: "域名未解析或指向受限网络，未启动浏览器访问该地址。",
  });
}

export function checkEgoMediaPages(executable: string, urls: string[], episode?: number, signal?: AbortSignal) {
  if (urls.length > 8 || !urls.every(isEgoMediaPage)) throw new Error("Unsupported Ego media page");
  return read(executable, urls.map((url) => ({ kind: "page", url, episode })), signal);
}

export function searchEgoMedia(executable: string, sources: Array<"online" | "drives">, query: string, signal?: AbortSignal, driveType?: PanHuntDrive) {
  return read(executable, sources.map((kind) => ({
    kind, ...(kind === "drives" && driveType && { driveType }), url: kind === "online" ? "https://projext.run/search/" + encodeURIComponent(query) :
      "https://panhunt.com/search?" + new URLSearchParams({ q: query }),
  })), signal);
}
