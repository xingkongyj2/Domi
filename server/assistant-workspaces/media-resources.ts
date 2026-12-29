import { parse, type DefaultTreeAdapterTypes as Html } from "parse5";
import { z } from "zod";
import { mediaResourceUrl, type MediaResource, type MediaResourceResults, type MediaResourceSection, type PanHuntDrive } from "../../shared/media-library.ts";
import { fetchPublicPage, pageText } from "../wait-probes.ts";
import { mediaTitleKey } from "./tmdb.ts";

const MAX_RESULTS = 40;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const SEARCH_TIMEOUT_MS = 9_000;
const PANHUNT_TIMEOUT_MS = 18_000;
const TRANSIENT_NETWORK_CODES = new Set(["ECONNRESET", "EAI_AGAIN", "UND_ERR_SOCKET"]);

function networkCode(error: unknown): string | undefined {
  const code = error instanceof Error ? (error.cause as NodeJS.ErrnoException | undefined)?.code : undefined;
  return typeof code === "string" && /^[A-Z][A-Z0-9_]{1,63}$/.test(code) ? code : undefined;
}

const panItem = z.object({
  type: z.string().optional(),
  title: z.string().trim().min(1),
  url: z.string(),
  password: z.string().nullish(),
  time: z.string().nullish(),
});
const panResponse = z.object({
  ok: z.literal(true), items: z.array(z.unknown()),
  total: z.int().nonnegative().optional(), counts: z.record(z.string(), z.int().nonnegative()).optional(),
});
type ResourcePage = Omit<Extract<MediaResourceSection, { status: "ready" }>, "status">;

function* nodes(root: Html.Node): Generator<Html.Node> {
  const pending = [root];
  while (pending.length > 0) {
    const node = pending.pop()!;
    yield node;
    if ("childNodes" in node) {
      for (let i = node.childNodes.length - 1; i >= 0; i--) pending.push(node.childNodes[i]!);
    }
  }
}

const attr = (element: Html.Element, name: string) => element.attrs.find((value) => value.name === name)?.value;
const element = (node: Html.Node): node is Html.Element => "tagName" in node;
const titleText = (node: Html.Node) => Array.from(nodes(node))
  .flatMap((child) => "value" in child ? [child.value] : [])
  .join("").replace(/\s+/g, " ").trim().slice(0, 240);

export async function checkMediaPage(url: string, episode?: number, fetchPage = fetchPublicPage) {
  const page = await fetchPage(url, { timeoutMs: 6_000, maxBytes: 384 * 1024 });
  if (!page.ok) return { url, status: page.refused ? "unchecked" : "unreachable", error: page.error, httpStatus: page.status, reason: page.reason };
  const finalUrl = page.url.href;
  const type = page.headers["content-type"]?.toLowerCase() ?? "";
  if (type && !type.includes("html") && !type.startsWith("text/")) return { url, finalUrl, status: "reachable", contentType: type };

  const body = page.body.toString("utf8");
  const document = parse(body);
  const elements = Array.from(nodes(document)).filter(element);
  const title = elements.find((item) => item.tagName === "title");
  const text = pageText(body);
  const result = { url, finalUrl, status: "reachable", title: title ? titleText(title) : "", excerpt: text.slice(0, 300) };
  if (!episode) return result;
  const pattern = new RegExp(`(?<![0-9])0*${episode}(?![0-9])`, "g");
  const mentions: string[] = [];
  for (const match of text.matchAll(pattern)) {
    mentions.push(text.slice(Math.max(0, match.index - 35), match.index + match[0].length + 35));
    if (mentions.length === 3) break;
  }
  const episodeLinks: Array<{ label: string; url: string }> = [];
  const labelPattern = new RegExp(`^(?:第|EP(?:isode)?)?\\s*0*${episode}\\s*(?:集|话|話|期)?(?:\\s*VIP)?$`, "i");
  for (const tag of elements) {
    if (tag.tagName !== "a") continue;
    const href = attr(tag, "href")?.trim();
    const label = titleText(tag);
    if (!href || href.startsWith("#") || !labelPattern.test(label) || !URL.canParse(href, finalUrl)) continue;
    const link = mediaResourceUrl(new URL(href, finalUrl).href);
    if (link && !episodeLinks.some((item) => item.url === link.href)) episodeLinks.push({ label, url: link.href });
    if (episodeLinks.length === 3) break;
  }
  return { ...result, mentions, episodeLinks };
}

function firstResults(rows: Iterable<MediaResource>): MediaResource[] {
  const seen = new Set<string>();
  const items: MediaResource[] = [];
  for (const item of rows) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    items.push(item);
    if (items.length === MAX_RESULTS) break;
  }
  return items;
}

const videoPage = /\/(?:bangumi|cover|details?|dongman|movie|play|tv|v_show|video|vod|watch)(?:[./-]|$)/i;

function onlineResults(html: string): MediaResource[] {
  const document = parse(html);
  const tags = Array.from(nodes(document)).filter(element);
  if (!tags.some((tag) => tag.tagName === "link" && attr(tag, "rel") === "canonical" &&
    attr(tag, "href")?.startsWith("https://projext.run/search/"))) {
    throw new Error("Unexpected Projext search page");
  }
  const sites: MediaResource[] = [], videoLinks: MediaResource[] = [];
  for (const tag of tags) {
    if (tag.tagName !== "a" || !attr(tag, "rel")?.split(/\s+/).includes("nofollow")) continue;
    const url = mediaResourceUrl(attr(tag, "href"));
    if (!url) continue;
    const children = Array.from(nodes(tag)).filter(element);
    const provider = children.find((node) => node.tagName === "h3");
    if (provider) {
      const name = titleText(provider);
      const titleNode = children.filter((node) => node.tagName === "span").at(-1);
      const title = titleNode && titleText(titleNode);
      if (title && name) sites.push({ title, url: url.href, provider: name });
    } else if (videoPage.test(url.pathname)) {
      const heading = children.find((node) => node.tagName === "h2");
      const title = heading && titleText(heading);
      if (title) videoLinks.push({ title, url: url.href, provider: url.hostname });
    }
  }
  return firstResults([...sites, ...videoLinks]);
}

function driveResults(text: string, query: string, driveType?: PanHuntDrive): ResourcePage {
  const { items, counts, total } = panResponse.parse(JSON.parse(text));
  const titleKey = mediaTitleKey(query);
  const results = items.flatMap((raw) => {
    const parsed = panItem.safeParse(raw);
    if (!parsed.success || (driveType && parsed.data.type !== driveType)) return [];
    const { title, url: value, password, time } = parsed.data;
    const url = mediaResourceUrl(value);
    if (!url) return [];
    const accessCode = password?.trim().slice(0, 32);
    const resource: MediaResource = { title: title.slice(0, 240), url: url.href, provider: url.hostname, ...(accessCode ? { accessCode } : {}) };
    return [{ resource, titleMatch: Boolean(driveType && mediaTitleKey(title).includes(titleKey)), time: time ? Date.parse(time) || 0 : 0 }];
  });
  results.sort((a, b) => Number(b.titleMatch) - Number(a.titleMatch) || b.time - a.time);
  return { items: firstResults(results.map(({ resource }) => resource)), reportedTotal: total, countsByDrive: counts };
}

async function responseText(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing response body");
  const decoder = new TextDecoder();
  let bytes = 0, text = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > MAX_RESPONSE_BYTES) throw new Error("Search response too large");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

export function createMediaResourceSearch(fetcher: typeof fetch = fetch, fixtureOrigin?: string) {
  async function load(url: URL, accept: string, parseResults: (text: string) => ResourcePage, timeoutMs: number, caller?: AbortSignal): Promise<MediaResourceSection> {
    const timeout = AbortSignal.timeout(timeoutMs);
    const signal = caller ? AbortSignal.any([caller, timeout]) : timeout;
    let response: Response | undefined;
    const request = () => fetcher(url, { redirect: "manual", headers: { accept }, signal });
    try {
      response = await request().catch((error: unknown) => {
        if (signal.aborted || !TRANSIENT_NETWORK_CODES.has(networkCode(error) ?? "")) throw error;
        return request();
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        return response.status === 429
          ? { status: "rateLimited" }
          : { status: "unavailable", reason: "http", httpStatus: response.status };
      }
      return { status: "ready", ...parseResults(await responseText(response)) };
    } catch (error) {
      const reason = timeout.aborted ? "timeout" : response ? "response" : "network";
      if (reason === "network") return { status: "unavailable", reason, networkCode: networkCode(error) };
      return { status: "unavailable", reason };
    }
  }

  return async (query: string, signal?: AbortSignal, driveType?: PanHuntDrive): Promise<MediaResourceResults> => {
    const projext = new URL("/search/" + encodeURIComponent(query), fixtureOrigin ?? "https://projext.run");
    const panhunt = new URL("/api/pansou/search", fixtureOrigin ?? "https://panhunt.com");
    panhunt.searchParams.set("q", query);
    const [online, drives] = await Promise.all([
      load(projext, "text/html", (html) => ({ items: onlineResults(html) }), SEARCH_TIMEOUT_MS, signal),
      load(panhunt, "application/json", (text) => driveResults(text, query, driveType), PANHUNT_TIMEOUT_MS, signal),
    ]);
    return { online, drives };
  };
}
