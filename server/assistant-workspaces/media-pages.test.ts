import { expect, it } from "vitest";
import { checkMediaPage, createMediaResourceSearch } from "./media-resources.ts";
import type { PublicPage } from "../wait-probes.ts";

const candidate = "https://watch.example.com/title";
const page = (html: string): PublicPage => ({
  ok: true, url: new URL("https://video.example.com/series/"), headers: { "content-type": "text/html" }, body: Buffer.from(html),
});

it("returns page evidence and direct links for the target episode after a redirect", async () => {
  const html = `<title>仙逆</title><main>更新至 171 集
    <a href="171">第171集</a><a href="171">171 VIP</a><a href="1171">第1171集</a>
    <a href="trailer">第171集预告</a><a href="#top">171</a><a href="javascript:void(0)">171</a></main>`;
  const checked = await checkMediaPage(candidate, 171, async () => page(html));
  expect(checked).toMatchObject({ url: candidate, finalUrl: "https://video.example.com/series/", title: "仙逆", status: "reachable",
    mentions: expect.arrayContaining([expect.stringContaining("更新至 171 集")]),
    episodeLinks: [{ label: "第171集", url: "https://video.example.com/series/171" }],
  });
});

it("keeps a reachable shell distinct from an episode listing and retains failed candidates", async () => {
  expect(await checkMediaPage(candidate, 171, async () => page("<title>网盘</title><script>let ep=171</script>")))
    .toMatchObject({ status: "reachable", title: "网盘", mentions: [], episodeLinks: [] });
  expect(await checkMediaPage(candidate, 171, async () => ({ ok: false, refused: false, error: "The page answered 502.", status: 502 })))
    .toMatchObject({ url: candidate, status: "unreachable", httpStatus: 502 });
  expect(await checkMediaPage(candidate, 171, async () => ({ ok: false, refused: true, error: "Private redirect" })))
    .toMatchObject({ url: candidate, status: "unchecked" });
});

it("recovers from a temporary PanHunt disconnect and preserves explicit rate limits", async () => {
  let attempts = 0;
  const signals: Array<AbortSignal | null | undefined> = [];
  const search = createMediaResourceSearch(async (input, init) => {
    if (new URL(String(input)).hostname === "projext.run") {
      return new Response('<link rel="canonical" href="https://projext.run/search/test">');
    }
    signals.push(init?.signal);
    if (++attempts === 1) {
      throw new TypeError("fetch failed", { cause: Object.assign(new Error(), { code: "ECONNRESET" }) });
    }
    if (attempts === 2) return Response.json({ ok: true, total: 7, counts: { aliyun: 2 }, items: [] });
    return new Response(null, { status: 429 });
  });
  expect((await search("仙逆")).drives).toMatchObject({ status: "ready", reportedTotal: 7, countsByDrive: { aliyun: 2 } });
  expect(signals).toHaveLength(2);
  expect(signals[0]).toBe(signals[1]);
  expect((await search("仙逆")).drives).toEqual({ status: "rateLimited" });
  expect(attempts).toBe(3);
});
