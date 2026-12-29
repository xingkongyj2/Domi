import { createServer } from "node:http";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlOmb } from "../../scripts/control-domi.ts";
import { MOVIE_ASSISTANT_ID } from "../../shared/assistant-workspaces.ts";
import { MOVIE_ASSISTANT_PROMPT } from "../../shared/movie-assistant.ts";
import { BROWSER_DEFAULT_MEMORY, EGO_SKILL_GUIDE, REQUEST_EGO_BROWSER_TOOL } from "../../shared/ego-browser.ts";
import type { OptionCardData } from "../../shared/wire.ts";
import { MEDIA_LIBRARY_INTERNAL, MEDIA_LIBRARY_MODULE, MEDIA_LIBRARY_TOOL, type MediaEntry, type MediaLibrarySnapshot } from "../../shared/media-library.ts";

const tv = {
  id: 101172, media_type: "tv", name: "吞噬星空", original_name: "吞噬星空", first_air_date: "2020-11-29",
  poster_path: "/portrait.jpg", backdrop_path: "/landscape.jpg", overview: "影视资料测试。",
};
const token = "fixture-tmdb-read-token";
const artwork = { posters: [{ file_path: "/portrait.jpg", width: 600, height: 900 }], backdrops: [{ file_path: "/landscape.jpg", width: 1920, height: 1080 }] };

it("shares movie records between the installed assistant's real MCP turn and its owner workspace", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "domi-media-fixture-"));
  const calls = join(scratch, "tool-calls.json");
  writeFileSync(calls, "[]");
  let firstSearch = true;
  const resourceQueries: string[] = [];
  const provider = createServer((req, res) => {
    const url = new URL(req.url ?? "", "http://127.0.0.1");
    const path = url.pathname;
    if (path.startsWith("/search/")) {
      const query = decodeURIComponent(path.slice("/search/".length));
      resourceQueries.push(query);
      if (query === "响应失败测试") {
        res.writeHead(503).end();
        return;
      }
      if (query === "连接失败测试") {
        req.socket.destroy();
        return;
      }
      res.writeHead(200, { "content-type": "text/html" }).end(`<!doctype html>
        <link rel="canonical" href="https://projext.run/search/fixture">
        <a rel="nofollow" href="https://watch.example.com/play/1"><div><h3>播放站</h3><span>watch.example.com</span><span>吞噬星空 &amp; 星河</span></div></a>
        <a rel="nofollow" href="https://v.qq.com/x/cover/fixture"><h2>官方播放页</h2></a>
        <a rel="nofollow" href="javascript:alert(1)"><h3>无效</h3><span>无效链接</span></a>
        <a rel="nofollow" href="https://example.com/wiki/fixture"><h2>百科</h2></a>`);
      return;
    }
    if (path === "/api/pansou/search") {
      const query = url.searchParams.get("q") ?? "";
      resourceQueries.push(query);
      if (query === "仙逆") {
        const mixed = Array.from({ length: 48 }, (_, i) => ({ type: "quark", title: "仙逆", url: "https://pan.quark.cn/s/q" + i, time: "2026-12-19" }));
        const ali = { type: "aliyun", title: "仙逆", url: "https://ali.fixture.invalid/s/a1", time: "2026-12-13" };
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({
          ok: true, total: 49, counts: { quark: 48, aliyun: 1 }, items: [...mixed, ali],
        }));
        return;
      }
      if (query === "响应失败测试") {
        res.writeHead(200, { "content-type": "text/html" }).end("<html></html>");
        return;
      }
      const limited = query === "限流测试";
      const item = { title: "吞噬星空", type: "quark", url: "https://quark.fixture.invalid/s/fixture", password: "demo" };
      res.writeHead(limited ? 429 : 200, { "content-type": "application/json" }).end(JSON.stringify({
        ok: !limited, items: [item, item, { ...item, url: "https://127.0.0.1/private" }, { ...item, url: "ed2k://stub" }],
      }));
      return;
    }
    if (firstSearch && path === "/3/search/multi") {
      firstSearch = false;
      req.socket.destroy();
      return;
    }
    const results = {
      "/3/search/multi": { results: [tv] },
      "/3/tv/101172": { ...tv, number_of_episodes: 200, last_episode_to_air: { season_number: 1, episode_number: 200, air_date: "2026-12-14" }, next_episode_to_air: { season_number: 1, episode_number: 201, air_date: "2026-12-21" } },
      "/3/tv/101172/images": artwork,
    };
    const valid = req.headers.authorization === `Bearer ${token}`;
    const result = results[path as keyof typeof results];
    res.writeHead(!valid ? 401 : result ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(valid && result ? result : {}));
  });
  await new Promise<void>((resolve) => provider.listen(0, "127.0.0.1", resolve));
  const address = provider.address();
  if (!address || typeof address === "string") throw new Error("TMDB fixture has no HTTP address");
  let fixture: Awaited<ReturnType<typeof launchVerificationServer>> | undefined;
  try {
    fixture = await launchVerificationServer({
      ...process.env, FAKE_CLAUDE_TOOL_CALLS_FILE: calls, OMB_TEST_INTERNAL_CAPABILITY_KEY: "movie-workspace-isolated-fixture",
      FAKE_CLAUDE_RUN_BASH: "1",
      FAKE_CLAUDE_TEXT_DUMP: join(scratch, "text-run.json"),
      OMB_TEST_TMDB_TOKEN: token, OMB_TEST_TMDB_URL: `http://127.0.0.1:${address.port}/3`,
      OMB_TEST_MEDIA_RESOURCES_ORIGIN: `http://127.0.0.1:${address.port}`,
    });
    const { url } = fixture.info;
    async function api<T = unknown>(method: string, path: string, body?: unknown) {
      const response = await fetch(url + path, {
        method, headers: { origin: url, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() as T };
    }
    async function say(botId: string, text: string, input: Record<string, unknown>, name: string = MEDIA_LIBRARY_TOOL) {
      writeFileSync(calls, JSON.stringify([{ server: "agents", name, input }]));
      await runControlOmb(["send", "--bot", botId, "--text", text, "--url", url]);
      expect(await runControlOmb(["wait", "--bot", botId, "--timeout", "25", "--url", url])).toMatchObject({ status: "settled" });
    }

    const addBot = (body: Record<string, unknown>) => api<{ bot: { id: string; threadId: string } }>("POST", "/api/bots", body);
    const originalPrompt = MOVIE_ASSISTANT_PROMPT.split("\n\n")[1]!.replace(
      "展示影视信息时省略海报、剧照和图片地址。只有用户明确索要图片时，才用 images 查询和展示。",
      "用户要看海报时，竖图使用 poster，横图使用 backdrop，需要更多图片时用 images。把工具真实返回的路径拼到 https://image.tmdb.org/t/p/w780 后面。有会话卡片工具时可把横图展示在卡片里。",
    );
    const customPrompt = "影视讨论可以提前问我是否接受剧透。";
    const movie = await addBot({ marketAssistantId: MOVIE_ASSISTANT_ID, name: "影视助手", initialGreeting: "defer",
      useDefaults: false, settings: { mascotBody: "tuanzi-sprout-cool", color: "purple", soul: originalPrompt + "\n\n" + customPrompt } });
    expect(movie).toMatchObject({ status: 201, body: { bot: { marketAssistantId: MOVIE_ASSISTANT_ID, mascotBody: "tuanzi-sprout-cool" } } });
    const { id, threadId } = movie.body.bot;
    const root = `${MEDIA_LIBRARY_MODULE}/${id}`;
    expect((await api("PATCH", `/api/bots/${id}/profile`, { soul: originalPrompt + "\n\n" + customPrompt })).status).toBe(200);
    expect(await api("POST", MEDIA_LIBRARY_INTERNAL, { action: "list" })).toMatchObject({ status: 401 });
    const initial = (await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries;
    expect(initial).toHaveLength(15);
    expect(initial[0]).toMatchObject({ demo: true, pinned: true, status: "watching", work: { title: "吞噬星空" } });
    expect(initial.every(({ demo, work }) => demo && work.poster && work.backdrop)).toBe(true);
    expect(await api("POST", root + "/tmdb", { token })).toMatchObject({ status: 404 });
    expect((await api("GET", root + "/resources?q=%20")).status).toBe(400);
    const keyword = "吞噬星空 & 星河";
    expect(await api("GET", root + "/resources?" + new URLSearchParams({ q: keyword }))).toEqual({
      status: 200, body: {
        online: { status: "ready", items: [
          { title: keyword, url: "https://watch.example.com/play/1", provider: "播放站" },
          { title: "官方播放页", url: "https://v.qq.com/x/cover/fixture", provider: "v.qq.com" },
        ] },
        drives: { status: "ready", items: [
          { title: "吞噬星空", url: "https://quark.fixture.invalid/s/fixture", provider: "quark.fixture.invalid", accessCode: "demo", shareStatus: "unconfirmed" },
        ] },
      },
    });
    expect(resourceQueries).toEqual([keyword, keyword]);
    expect(await api("GET", root + "/resources?" + new URLSearchParams({ q: "限流测试" }))).toMatchObject({
      status: 200, body: { online: { status: "ready" }, drives: { status: "rateLimited" } },
    });
    expect(await api("GET", root + "/resources?" + new URLSearchParams({ q: "响应失败测试" }))).toEqual({
      status: 200, body: {
        online: { status: "unavailable", reason: "http", httpStatus: 503 },
        drives: { status: "unavailable", reason: "response" },
      },
    });
    expect(await api("GET", root + "/resources?" + new URLSearchParams({ q: "连接失败测试" }))).toMatchObject({
      status: 200, body: { online: { status: "unavailable", reason: "network" }, drives: { status: "ready" } },
    });
    expect((await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries).toEqual(initial);

    await say(id, "帮我找能播放的正片，确认一下", { action: "resources", query: "限流测试" });
    expect(resourceQueries.slice(-2)).toEqual(["限流测试", "限流测试"]);
    const resourceTranscript = await api<{ messages: Array<{ tool?: { name: string; ok: boolean; output: string } }> }>("GET", `/api/threads/${threadId}/messages?limit=100`);
    const resourceCall = resourceTranscript.body.messages.find(({ tool }) => tool?.name === MEDIA_LIBRARY_TOOL)?.tool;
    expect(resourceCall).toMatchObject({ ok: true });
    expect(JSON.parse(resourceCall!.output)[0].text).toMatchObject({
      online: { status: "ready", items: [expect.any(Object), expect.any(Object)] },
      drives: { status: "rateLimited" },
      egoBrowser: ["darwin", "win32"].includes(process.platform) ? "notInstalled" : "unsupported",
      searchPages: ["https://panhunt.com/search"], next: EGO_SKILL_GUIDE,
    });
    const dump = JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")) as { systemPrompt: string };
    expect(dump.systemPrompt).toContain(customPrompt);
    expect(dump.systemPrompt).toContain("ego-browser skill");
    expect(dump.systemPrompt).toContain("按 ego-browser 技能核验候选页面");
    expect(dump.systemPrompt).not.toContain('mode="read"');
    expect(dump.systemPrompt).toContain(MOVIE_ASSISTANT_PROMPT);
    expect(dump.systemPrompt).toContain(BROWSER_DEFAULT_MEMORY);
    expect(dump.systemPrompt).toContain("以可点击链接发出来");
    expect(dump.systemPrompt).toContain("默认只检查页面访问和集数");
    expect(dump.systemPrompt).toContain("最新已播集");
    expect(dump.systemPrompt).toContain("能看到文件或文件夹就标「内容仍在」并结束检查");
    expect(dump.systemPrompt).not.toContain("Screen panel");
    expect(dump.systemPrompt).not.toContain(originalPrompt);
    expect((await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries).toEqual(initial);
    expect((await api("POST", root + "/query", { action: "browser_status" })).status).toBe(403);
    const missingPage = "https://domi-media-fixture.invalid/series";
    await say(id, "检查这个候选页有没有第 200 集", { action: "check_pages", urls: [missingPage, missingPage], episode: 200 });
    const pageTranscript = await api<typeof resourceTranscript.body>("GET", `/api/threads/${threadId}/messages?limit=100`);
    const pageOutput = pageTranscript.body.messages.findLast(({ tool }) => tool?.name === MEDIA_LIBRARY_TOOL)?.tool?.output;
    expect(JSON.parse(pageOutput!)[0].text.pages).toEqual([expect.objectContaining({ url: missingPage, status: expect.stringMatching(/^(unreachable|unchecked)$/) })]);

    const setupDir = process.platform === "darwin"
      ? join(fixture.info.dataDir, "Applications", "ego lite.app", "Contents")
      : join(fixture.info.dataDir, "AppData", "Local", "Citro Labs", "ego lite", "Application");
    const ordinary = await addBot({ name: "普通助手", initialGreeting: "defer", useDefaults: false });
    const ordinaryTranscript = `/api/threads/${ordinary.body.bot.threadId}/messages?limit=100`;
    if (["darwin", "win32"].includes(process.platform)) {
      writeFileSync(calls, JSON.stringify([{ server: "agents", name: REQUEST_EGO_BROWSER_TOOL, input: { reason: "在公开网站核验页面" } }]));
      await runControlOmb(["send", "--bot", ordinary.body.bot.id, "--text", "用浏览器核验公开网页", "--url", url]);
      const card = async () => (await api<{ messages: Array<{ card?: OptionCardData }> }>("GET", ordinaryTranscript)).body.messages
        .find(({ card }) => card?.requestId?.startsWith("ego-browser-"))?.card;
      await expect.poll(card, { timeout: 10_000 }).toMatchObject({ title: "是否授权安装 Ego Lite？", requestType: "question",
        options: ["授权安装并用于本次任务", "暂不授权"], fixedOptions: true });
      const { requestId } = (await card())!;
      const ordinaryDump = JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")) as { systemPrompt: string };
      expect(ordinaryDump.systemPrompt).toContain(BROWSER_DEFAULT_MEMORY);
      writeFileSync(calls, "[]");
      expect(await api("POST", `/api/threads/${ordinary.body.bot.threadId}/respond`,
        { requestId, behavior: "answer", message: "暂不授权" })).toMatchObject({ status: 200, body: { outcome: "answered" } });
      expect(await card()).toMatchObject({ answered: "answer", answeredText: "暂不授权" });
      await runControlOmb(["wait", "--bot", ordinary.body.bot.id, "--timeout", "25", "--url", url]);

      mkdirSync(setupDir, { recursive: true });
      writeFileSync(join(setupDir, process.platform === "darwin" ? "Info.plist" : "ego.exe"), "");
      await say(id, "先检查 Ego 安装好了没有", { action: "browser_status" });
      const setupTranscript = await api<typeof resourceTranscript.body>("GET", `/api/threads/${threadId}/messages?limit=100`);
      expect(setupTranscript.body.messages.map(({ tool }) => tool?.output).join("\n")).toContain("setupRequired");

      const launcherDir = process.platform === "darwin"
        ? join(fixture.info.dataDir, ".local", "bin") : join(setupDir, "0.6.5.39");
      mkdirSync(launcherDir, { recursive: true });
      const launcher = join(launcherDir, process.platform === "darwin" ? "ego-browser" : "ego-browser.exe");
      writeFileSync(launcher, process.platform === "darwin" ? `#!/bin/sh
[ "$1" = skill ] || exit 1
echo 'Ego fixture usage guide'
` : "", { mode: 0o700 });
      await say(id, "再检查一次 Ego", { action: "browser_status" });
      const availableTranscript = await api<typeof resourceTranscript.body>("GET", `/api/threads/${threadId}/messages?limit=100`);
      const statuses = availableTranscript.body.messages.flatMap(({ tool }) => tool?.name === MEDIA_LIBRARY_TOOL
        ? [JSON.parse(tool.output)[0].text.egoBrowser] : []);
      expect(statuses).toContain("available");
      await say(ordinary.body.bot.id, "再用已安装的浏览器核验", { reason: "核验公开网页" }, REQUEST_EGO_BROWSER_TOOL);
      const { body: { messages } } = await api<{ messages: Array<{ card?: OptionCardData; tool?: { name: string; output: string } }> }>("GET", ordinaryTranscript);
      expect(messages.filter(({ card }) => card?.requestId?.startsWith("ego-browser-"))).toHaveLength(1);
      const status = messages.findLast(({ tool }) => tool?.name === REQUEST_EGO_BROWSER_TOOL)?.tool?.output;
      expect(JSON.parse(status!)[0].text).toEqual({ status: "available", next: EGO_SKILL_GUIDE });
      for (const bot of [ordinary.body.bot, movie.body.bot]) {
        const skill = await api<{ text: string }>("GET", `/api/bots/${bot.id}/skills/ego-browser`);
        expect(skill.body.text).toContain("ego-browser skill");
        if (process.platform === "darwin") {
          const prompt = bot.id === id ? dump.systemPrompt : ordinaryDump.systemPrompt;
          const skillPath = prompt.match(/^- ego-browser: .* Read "([^"]+\/SKILL\.md)"\.$/m)?.[1];
          expect(skillPath).toBe(join(fixture.info.dataDir, "workspaces", bot.id, "skills", "ego-browser", "SKILL.md"));
          const commands = [`/bin/cat "$HOME/workspaces/${bot.id}/skills/ego-browser/SKILL.md"`, '"$HOME/.local/bin/ego-browser" skill'];
          writeFileSync(calls, JSON.stringify(commands.map(command => ({ name: "Bash", input: { command } }))));
          await runControlOmb(["send", "--bot", bot.id, "--text", "/ego-browser 读取当前版本手册", "--url", url]);
          expect(await runControlOmb(["wait", "--bot", bot.id, "--timeout", "25", "--url", url])).toMatchObject({ status: "settled" });
          const transcript = await api<typeof resourceTranscript.body>("GET", `/api/threads/${bot.threadId}/messages?limit=100`);
          const outputs = transcript.body.messages.flatMap(({ tool }) => tool?.name === "Bash" ? [tool.output] : []);
          expect(outputs.slice(-2)).toEqual([expect.stringContaining("Ego Lite"), expect.stringContaining("Ego fixture usage guide")]);
        }
      }
    }

    await say(id, "查一下《吞噬星空》的海报和更新进度", { action: "search", query: "吞噬星空" });
    const afterSearch = await api<typeof resourceTranscript.body>("GET", `/api/threads/${threadId}/messages?limit=100`);
    const searchOutput = afterSearch.body.messages.findLast(({ tool }) => tool?.name === MEDIA_LIBRARY_TOOL)?.tool?.output;
    expect(searchOutput).toContain("吞噬星空");
    expect(searchOutput).not.toMatch(/portrait\.jpg|landscape\.jpg/);
    const library = await api<MediaLibrarySnapshot>("GET", root + "/query");
    const entry = library.body.entries.find((candidate) => candidate.work.tmdbId === tv.id)!;
    expect(entry.demo).toBeUndefined();
    expect(entry.id).toBe(initial[0]!.id);
    expect(entry).toMatchObject({ status: null, progress: null, lastQueriedAt: expect.any(Number), work: {
      tmdbId: 101172, poster: "/portrait.jpg", backdrop: "/landscape.jpg", lastEpisode: { episode: 200 }, nextEpisode: { episode: 201 },
    } });
    expect(await api("POST", root + "/query", { action: "images", ref: { kind: "tv", id: 101172 } })).toMatchObject({ status: 200, body: {
      posters: [{ path: "/portrait.jpg" }], backdrops: [{ path: "/landscape.jpg" }],
    } });

    await say(id, "把它置顶，我看到第一季第 30 集了", { action: "update", record_id: entry.id, pinned: true, season: 1, episode: 30 });
    expect(await api("POST", root + "/query", { action: "update", id: entry.id, revision: entry.revision, patch: { pinned: false } }))
      .toMatchObject({ status: 409, body: { code: "conflict" } });
    const updated = (await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries.find((candidate) => candidate.id === entry.id)!;
    expect(updated).toMatchObject({ status: "watching", pinned: true, progress: { season: 1, episode: 30 } });
    const reflected = await api<MediaEntry>("POST", root + "/query", { action: "update", id: entry.id, revision: updated.revision, patch: { status: "watched" } });
    expect(reflected).toMatchObject({ status: 200, body: { status: "watched", progress: { season: 1, episode: 30 } } });
    await say(id, "我看完的有哪些", { action: "list", status: "watched" });
    const transcript = JSON.stringify((await api("GET", `/api/threads/${threadId}/messages?limit=100`)).body);
    expect(transcript).toContain("吞噬星空");
    expect(transcript).toContain("watched");
    expect(transcript).not.toContain(token);
    expect(readFileSync(fixture.fixtureDumpPath, "utf8").includes(token)).toBe(false);

    expect(await api("POST", root + "/query", { action: "clearDemo" })).toMatchObject({ status: 200, body: { removed: 14 } });
    expect((await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries.map((row) => row.id)).toEqual([entry.id]);
    const removed = await api<MediaEntry>("POST", root + "/query", { action: "remove", id: entry.id, revision: reflected.body.revision });
    expect(removed.status).toBe(200);
    expect((await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries).toEqual([]);
    expect(await api("POST", root + "/query", { action: "restore", id: entry.id, revision: removed.body.revision })).toMatchObject({ status: 200, body: { pinned: true } });
    expect((await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries).toHaveLength(1);
    await say(id, "加一部想看的电影《星际穿越》", { action: "record", title: "星际穿越", kind: "movie", status: "watchlist" });
    const watchlist = (await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries;
    expect(watchlist).toEqual(expect.arrayContaining([
      expect.objectContaining({ status: "watchlist", work: expect.objectContaining({ title: "星际穿越", tmdbId: null }) }),
    ]));
    await say(id, "想看 星际穿越", { action: "resources", query: "星际穿越" });
    expect(resourceQueries.slice(-2)).toEqual(["星际穿越", "星际穿越"]);
    expect((await api<MediaLibrarySnapshot>("GET", root + "/query")).body.entries).toEqual(watchlist);

    expect(await api("GET", `${MEDIA_LIBRARY_MODULE}/${ordinary.body.bot.id}/query`)).toMatchObject({ status: 404 });
    expect((await api("GET", `${MEDIA_LIBRARY_MODULE}/${ordinary.body.bot.id}/resources?q=fixture`)).status).toBe(404);
    expect(resourceQueries.filter((q) => q === "连接失败测试")).toHaveLength(3);
    expect(resourceQueries.filter((q) => q !== "连接失败测试")).toHaveLength(10);
    await say(id, "我要《仙逆》的阿里网盘资源", { action: "resources", query: "仙逆", drive_type: "aliyun" });
    expect(resourceQueries.slice(-2)).toEqual(["仙逆", "仙逆"]);
    const driveTurn = await api<typeof resourceTranscript.body>("GET", `/api/threads/${threadId}/messages?limit=100`);
    const driveOutput = driveTurn.body.messages.findLast(({tool}) => tool?.name === MEDIA_LIBRARY_TOOL)!.tool!.output;
    const { drives } = JSON.parse(driveOutput)[0].text;
    expect(drives).toMatchObject({ status: "ready", reportedTotal: 49, countsByDrive: { aliyun: 1, quark: 48 } });
    expect(drives.items).toHaveLength(1);
    const filtered = await api<{ drives: { items: Array<{ url: string }> } }>("GET",
      root + "/resources?" + new URLSearchParams({ q: "仙逆", driveType: "aliyun" }));
    expect(filtered.body.drives.items.map(row => row.url)).toEqual(["https://ali.fixture.invalid/s/a1"]);
    const second = await addBot({ marketAssistantId: MOVIE_ASSISTANT_ID, name: "另一个影视助手", initialGreeting: "defer", useDefaults: false });
    const secondRoot = `${MEDIA_LIBRARY_MODULE}/${second.body.bot.id}/query`;
    const preserved = { ...reflected.body, status: "watchlist" };
    writeFileSync(join(fixture.info.dataDir, "assistant-workspaces", "media", second.body.bot.id + ".json"), JSON.stringify({ entries: [preserved] }));
    const migrated = (await api<MediaLibrarySnapshot>("GET", secondRoot)).body.entries;
    expect(migrated).toHaveLength(15);
    expect(migrated.find((row) => row.work.tmdbId === tv.id)).toEqual(preserved);
    expect((await api("POST", secondRoot, { action: "search", query: "吞噬星空" })).body)
      .toMatchObject({ recorded: { work: { poster: "/portrait.jpg" }, status: "watchlist" } });
  } finally {
    await fixture?.close();
    await new Promise<void>((resolve) => provider.close(() => resolve()));
    rmSync(scratch, { recursive: true, force: true });
  }
}, 120_000);
