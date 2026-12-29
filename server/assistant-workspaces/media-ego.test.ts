import { mkdtempSync, rmSync } from "node:fs";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { EGO_SKILL_GUIDE } from "../../shared/ego-browser.ts";
import { MEDIA_LIBRARY_INTERNAL } from "../../shared/media-library.ts";
import type { BotRecord } from "../store.ts";
import { createMediaService } from "./media-service.ts";

const runCli = vi.hoisted(() => vi.fn());
vi.mock("node:child_process", async original => ({ ...await original<typeof import("node:child_process")>(), execFile: runCli }));
vi.mock("../ego-browser-status.ts", () => ({ egoBrowserStatus: () => "available" }));
vi.mock("../resolve-target.ts", () => ({
  resolveTarget: async (host: string) => [{ address: host === "private.example" ? "10.0.0.55" : "198.19.20.7", family: 4 }],
}));

it("preserves provider results and sends browser work to the agent's Ego skill without running a browser script", async () => {
  const dataDir = mkdtempSync(join(tmpdir(), "domi-ego-test-"));
  try {
    const page = "https://v.qq.com/channel/variety";
    const online = { status: "ready" as const, items: [{ url: page, title: "节目", provider: "腾讯视频" }] };
    const drives = { status: "unavailable" as const, reason: "network" as const };
    const service = createMediaService({
      dataDir, changed: () => {}, bot: () => ({ marketAssistantId: "movie-finder" } as BotRecord),
      searchResources: async () => ({ online, drives }),
    });
    async function invoke(input: unknown, allowed = true) {
      let reply: { status: number; body: unknown } | undefined;
      await service.internal({ path: MEDIA_LIBRARY_INTERNAL, method: "POST", botId: "fixture", allowed: () => allowed,
        res: new ServerResponse(new IncomingMessage(new Socket())), active: () => {}, signal: new AbortController().signal,
        read: async () => input, json: (_res, status, body) => { reply = { status, body }; } });
      return reply!;
    }
    const search = await invoke({ action: "resources", query: "节目", driveType: "aliyun" });
    expect(search.body).toEqual({ online, drives, egoBrowser: "available", searchPages: ["https://panhunt.com/search"], next: EGO_SKILL_GUIDE });
    const news = "http://news.example:8080/stories?q=test#today";
    const local = "https://private.example/page";
    const checked = await invoke({ action: "check_pages", urls: [page, local, page, news] });
    expect(checked.body).toMatchObject({ next: EGO_SKILL_GUIDE, pages: [
      { via: "http", url: page, status: "unchecked", reason: "fake-ip" },
      { via: "http", url: local, status: "unchecked", error: expect.not.stringContaining("ego-browser") },
      { via: "http", url: news, status: "unchecked", reason: "fake-ip" },
    ] });
    expect((await invoke({ action: "check_pages", urls: [local] })).body).not.toHaveProperty("next");
    expect((await invoke({ action: "check_pages", urls: [page] }, false)).status).toBe(403);
    expect(runCli).not.toHaveBeenCalled();
  } finally { rmSync(dataDir, { recursive: true, force: true }); }
});
