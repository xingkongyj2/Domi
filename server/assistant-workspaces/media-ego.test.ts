import { beforeEach, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createMediaService } from "./media-service.ts";
import { checkEgoMediaPages, isEgoMediaPage } from "./media-ego.ts";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { MEDIA_LIBRARY_INTERNAL } from "../../shared/media-library.ts";
import type { BotRecord } from "../store.ts";

const { resolveTarget, runCli } = vi.hoisted(() => ({ resolveTarget: vi.fn(), runCli: vi.fn() }));
vi.mock("../resolve-target.ts", () => ({ resolveTarget }));
vi.mock("node:child_process", async (original) => ({ ...await original<typeof import("node:child_process")>(), execFile: runCli }));
vi.mock("../ego-browser-status.ts", () => ({
  egoInstallation: () => ({status:"available", executable:"/fixture/ego-browser"}), egoBrowserStatus: () => "available",
}));

const page = "https://www.sotvla.cc/detail.php?api_id=20&vod_id=8915";
beforeEach(() => {
  resolveTarget.mockReset().mockResolvedValue([{ address: "198.18.20.7", family: 4 }]);
  runCli.mockReset();
});

it("runs installed Ego on a public result and a failed search in proxy mode and preserves the other source", async () => {
  const jobsSeen: Array<{kind:string; url:string; episode?:number; driveType?:string}> = [];
  let cleanups = 0;
  runCli.mockImplementation((_file, args, _opts, done) => ({
    stdin: { on() {}, end(script: string) {
      expect(args).toEqual(["nodejs"]);
      const input = script.match(/^const jobs = (.+);$/m);
      if (!input) {
        expect(script).toContain("task.finish");
        cleanups++;
        done(null, "", "");
        return;
      }
      const jobs = JSON.parse(input[1]!) as typeof jobsSeen;
      jobsSeen.push(...jobs);
      const rows = jobs.map((job) => job.kind === "page" ? {status:"reachable", title:"仙逆", mentions:["第171集"], excerpt:job.url.endsWith("/gone") ? "来晚啦，该分享已失效" : "共 6 个文件"} :
        {status:"reachable", reportedTotal:819, countsByDrive:{aliyun:20}, items:[{url:"https://www.alipan.com/s/gone", provider:"阿里", title:"仙逆"}, {url:"https://www.alipan.com/s/fixture", provider:"阿里", title:"仙逆"}]});
      done(null, "", "DOMI_EGO_RESULT " + JSON.stringify(rows) + "\n");
    } },
  }));
  const dataDir = mkdtempSync(join(tmpdir(), "domi-ego-test-"));
  try {
    const online = { status:"ready" as const, items:[{url:page, title:"仙逆", provider:"SOTVLA"}] };
    const service = createMediaService({ dataDir, changed: () => {}, bot: () => ({ marketAssistantId:"movie-finder" } as BotRecord),
      searchResources: async () => ({online, drives:{status:"unavailable", reason:"network"}}) });
    async function invoke(input: unknown, allowed = true) {
      let reply: { status: number; body: unknown } | undefined;
      await service.internal({ path: MEDIA_LIBRARY_INTERNAL, method: "POST", botId: "fixture", allowed: () => allowed,
        res: new ServerResponse(new IncomingMessage(new Socket())), active: () => {}, signal: new AbortController().signal,
        read: async () => input, json: (_res, status, body) => { reply = {status,body}; } });
      return reply!;
    }
    const query = "仙逆";
    const search = await invoke({action:"resources",query,driveType:"aliyun"});
    expect(search.body).toMatchObject({online, drives:{status:"ready", reportedTotal:819, countsByDrive:{aliyun:20},
      filteredInvalid:1, items:[{title:"仙逆", provider:"阿里", shareStatus:"present"}]}, browserSearch:[{via:"ego",status:"reachable"}]});
    const checked = await invoke({action:"check_pages",urls:[page,page],episode:171});
    expect(checked.body).toMatchObject({pages:[{via:"ego",url:page, status:"reachable", mentions:["第171集"]}]});
    expect(jobsSeen).toEqual([{kind:"drives", driveType:"aliyun", url:"https://panhunt.com/search?" + new URLSearchParams({q:query})},
      {kind:"page",url:"https://www.alipan.com/s/gone"}, {kind:"page",url:"https://www.alipan.com/s/fixture"}, {kind:"page",url:page,episode:171}]);
    expect(cleanups).toBe(3);
    expect((await invoke({action:"check_pages",urls:["https://www.alipan.com/s/gone"]})).body).toMatchObject({pages:[],filteredInvalid:1});
    expect((await invoke({action:"check_pages",urls:[page]}, false)).status).toBe(403);
  } finally { rmSync(dataDir,{recursive:true,force:true}); }
});

it("keeps private addresses and unrelated pages out of the host browser", async () => {
  for (const url of ["https://www.sotvla.cc/account",page + "&redirect=x","https://other.example/play/1",
    "https://www.sotvla.cc.evil.example/detail.php?api_id=1&vod_id=2","https://pan.baidu.com/disk/home"]) expect(isEgoMediaPage(url)).toBe(false);
  resolveTarget.mockResolvedValue([{address:"127.0.0.1", family:4}]);
  expect(await checkEgoMediaPages("/fixture/ego-browser",[page])).toMatchObject([{status:"unchecked",via:"none"}]);
  expect(runCli).not.toHaveBeenCalled();
});
