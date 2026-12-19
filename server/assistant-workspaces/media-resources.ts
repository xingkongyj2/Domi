import { parse, type DefaultTreeAdapterTypes as Html } from "parse5";
import { z } from "zod";
import { mediaResourceUrl, type MediaResource, type MediaResourceResults, type MediaResourceSection } from "../../shared/media-library.ts";

const MAX_RESULTS = 40;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const SEARCH_TIMEOUT_MS = 9_000;

const panItem = z.object({
  title: z.string().trim().min(1),
  url: z.string(),
  password: z.string().nullish(),
  time: z.string().nullish(),
});
const panResponse = z.object({ ok: z.literal(true), items: z.array(z.unknown()) });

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

function driveResults(text: string): MediaResource[] {
  const { items } = panResponse.parse(JSON.parse(text));
  const results = items.flatMap((raw) => {
    const parsed = panItem.safeParse(raw);
    if (!parsed.success) return [];
    const { title, url: value, password, time } = parsed.data;
    const url = mediaResourceUrl(value);
    if (!url) return [];
    const accessCode = password?.trim().slice(0, 32);
    const resource: MediaResource = { title: title.slice(0, 240), url: url.href, provider: url.hostname, ...(accessCode ? { accessCode } : {}) };
    return [{ resource, time: time ? Date.parse(time) || 0 : 0 }];
  });
  results.sort((a, b) => b.time - a.time);
  return firstResults(results.map(({ resource }) => resource));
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
  async function load(url: URL, accept: string, parseResults: (text: string) => MediaResource[], caller?: AbortSignal): Promise<MediaResourceSection> {
    const timeout = AbortSignal.timeout(SEARCH_TIMEOUT_MS);
    const signal = caller ? AbortSignal.any([caller, timeout]) : timeout;
    let response: Response | undefined;
    try {
      response = await fetcher(url, { redirect: "manual", headers: { accept }, signal });
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        return response.status === 429
          ? { status: "rateLimited" }
          : { status: "unavailable", reason: "http", httpStatus: response.status };
      }
      return { status: "ready", items: parseResults(await responseText(response)) };
    } catch {
      const reason = timeout.aborted ? "timeout" : response ? "response" : "network";
      return { status: "unavailable", reason };
    }
  }

  return async (query: string, signal?: AbortSignal): Promise<MediaResourceResults> => {
    const projext = new URL("/search/" + encodeURIComponent(query), fixtureOrigin ?? "https://projext.run");
    const panhunt = new URL("/api/pansou/search", fixtureOrigin ?? "https://panhunt.com");
    panhunt.searchParams.set("q", query);
    const [online, drives] = await Promise.all([
      load(projext, "text/html", onlineResults, signal),
      load(panhunt, "application/json", driveResults, signal),
    ]);
    return { online, drives };
  };
}
