import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { join } from "node:path";
import { expect, it } from "vitest";
import { launchVerificationServer, runControlOmb } from "../scripts/control-domi.ts";
import { EGO_MCP_SKILL } from "../shared/ego-browser.ts";
import { isTitleCall } from "./testing/title-call.ts";

const fixtureMcp = `#!${process.execPath}
import { createInterface } from "node:readline";
if (process.argv.slice(2).join(" ") !== "mcp serve") process.exit(1);
const tools = ["space_open", "code_run", "device_rename", "file_download"].map(name => ({
  name, inputSchema: { type: "object", properties: { name: { type: "string" }, space_id: { type: "string" }, code: { type: "string" } } }
}));
let opened = false;
for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  if (id == null) continue;
  let result;
  if (method === "initialize") result = { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "ego", version: "1" } };
  else if (method === "tools/list") result = { tools };
  else if (method === "tools/call" && params.name === "space_open") {
    opened = true;
    result = { content: [{ type: "text", text: "space_id=sp_fixture" }, { type: "text", text: "Fixture device guide" }] };
  } else if (method === "tools/call" && params.name === "code_run" && opened && params.arguments.space_id === "sp_fixture") {
    result = { content: [{ type: "text", text: "Fixture page content" }] };
  } else result = { isError: true, content: [{ type: "text", text: "Unexpected call" }] };
  console.log(JSON.stringify({ jsonrpc: "2.0", id, result }));
}
`;

function installFixtureEgo(dataDir: string) {
  const bin = join(dataDir, ".local", "bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "ego-browser"), fixtureMcp, { mode: 0o700 });
}

it.runIf(process.platform === "darwin")("offers Ego's guide and actions on a shell-less chat turn, with normal approvals and the bot's skill switch", async () => {
  const requests: Array<{ tools: string[]; prompt: string; result?: string }> = [];
  const upstream = createServer(async (req, res) => {
    if (req.url === "/v1/models") {
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ data: [{ id: "deepseek-flash" }] }));
      return;
    }
    let raw = "";
    for await (const part of req) raw += part;
    const request = JSON.parse(raw) as { tools?: Array<{ function: { name: string } }>; messages: Array<{ role: string; content: string }> };
    if (isTitleCall(request)) { res.writeHead(500).end(); return; }
    const tools = request.tools?.map(({ function: tool }) => tool.name) ?? [];
    const result = request.messages.findLast(message => message.role === "tool")?.content;
    if (tools.some(name => name.startsWith("agents_"))) requests.push({ tools, result, prompt: request.messages[0]!.content });
    const call = (name: string, args: object) => ({ tool_calls: [{ index: 0, id: "call_" + requests.length, type: "function",
      function: { name, arguments: JSON.stringify(args) } }] });
    const delta = !tools.includes("ego_space_open") ? { content: "Skill disabled." }
      : !result ? call("ego_space_open", { name: "Read channel" })
      : result.includes("Fixture device guide") ? call("ego_code_run", { space_id: "sp_fixture", code: "fixture only" })
      : { content: "Finished." };
    const frame = JSON.stringify({ choices: [{ index: 0, delta, finish_reason: "tool_calls" in delta ? "tool_calls" : "stop" }] });
    res.writeHead(200, { "content-type": "text/event-stream" }).end("data: " + frame + "\n\ndata: [DONE]\n\n");
  });
  const fixture = await launchVerificationServer();
  const { url, dataDir } = fixture.info;
  const cli = (...args: string[]) => runControlOmb([...args, "--url", url]);
  const api = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(url + path, { method, headers: { origin: url, "content-type": "application/json" }, body: JSON.stringify(body) });
    expect(response.ok, path).toBe(true);
    return await response.json() as { bot: { id: string; threadId: string }; messages: Array<{ card?: { requestId?: string; answered?: string } }> };
  };
  try {
    await new Promise<void>(resolve => upstream.listen(0, "127.0.0.1", resolve));
    const address = upstream.address();
    if (!address || typeof address === "string") throw new Error("Missing fixture port");
    installFixtureEgo(dataDir);
    await cli("doctor");
    await api("PATCH", "/api/config", { openaiCompat: { key: "fixture-only", url: `http://127.0.0.1:${address.port}/v1`, model: "deepseek-flash" } });
    await api("POST", "/api/instances/openaiCompat/refresh-models", {});
    const { bot } = await api("POST", "/api/bots", { name: "Ego fixture", marketAssistantId: "movie-finder", initialGreeting: "defer", useDefaults: false });
    await cli("set-model", "--bot", bot.id, "--instance", "openaiCompat", "--model", "deepseek-flash");
    await api("PATCH", "/api/bots/" + bot.id, { approvalMode: "ask" });
    const wait = () => cli("wait", "--bot", bot.id, "--timeout", "25");
    await cli("send", "--bot", bot.id, "--text", "重新看看综艺榜");
    for (const tool of ["ego_space_open", "ego_code_run"]) {
      expect(await wait()).toMatchObject({ status: "needs-user" });
      const { messages } = await api("GET", `/api/threads/${bot.threadId}/messages?limit=20`);
      const card = messages.findLast(({ card }) => card?.requestId && !card.answered)?.card;
      expect(card?.requestId).toBeTruthy();
      expect(requests.at(-1)?.tools).toContain(tool);
      await api("POST", `/api/bots/${bot.id}/respond`, { threadId: bot.threadId, requestId: card!.requestId, behavior: "allow" });
    }
    expect(await wait()).toMatchObject({ status: "settled" });
    expect(requests[0]!.tools.filter(name => name.startsWith("ego_"))).toEqual(["ego_space_open", "ego_code_run"]);
    expect(requests[0]!.prompt).toContain(EGO_MCP_SKILL);
    expect(requests[1]!.result).toContain("space_id=sp_fixture");
    expect(requests[2]!.result).toContain("Fixture page content");
    await cli("messages", "--bot", bot.id, "--limit", "10");
    await api("PATCH", `/api/bots/${bot.id}/skills/ego-browser`, { enabled: false });
    const before = requests.length;
    await cli("send", "--bot", bot.id, "--text", "检查当前工具");
    expect(await wait()).toMatchObject({ status: "settled" });
    expect(requests.length).toBeGreaterThan(before);
    expect(requests.at(-1)!.tools.filter(name => name.startsWith("ego_"))).toEqual([]);
    expect(requests.at(-1)!.prompt).not.toContain(EGO_MCP_SKILL);
  } finally {
    await fixture.close();
    upstream.closeAllConnections();
    upstream.close();
  }
}, 90_000);

it.runIf(process.platform === "darwin")("keeps the official Ego skill on a regular assistant when switching from Claude to Codex", async () => {
  const dir = mkdtempSync(join(tmpdir(), "domi-ego-engines-"));
  const codexDump = join(dir, "codex.json");
  const fixture = await launchVerificationServer({
    ...process.env,
    FAKE_CLAUDE_TOOL_CALLS: JSON.stringify([{ server: "ego", name: "space_open", input: { name: "Read documentation" } }]),
    FAKE_CODEX_DUMP: codexDump, FAKE_CODEX_DUMP_TURNS_ONLY: "1", FAKE_CODEX_MCP_START: "1",
  }, undefined, undefined, undefined, undefined, ["codex"]);
  const { url, dataDir } = fixture.info;
  const cli = (...args: string[]) => runControlOmb([...args, "--url", url]);
  try {
    await cli("doctor");
    installFixtureEgo(dataDir);
    const { bot } = await cli("new-bot", "--name", "普通助手") as { bot: { id: string } };
    const send = async (text: string) => {
      await cli("send", "--bot", bot.id, "--text", text);
      expect(await cli("wait", "--bot", bot.id, "--timeout", "25")).toMatchObject({ status: "settled" });
      return cli("messages", "--bot", bot.id, "--limit", "10");
    };
    await send("用 Ego 打开文档");
    expect(JSON.parse(readFileSync(fixture.fixtureDumpPath, "utf8")).systemPrompt).toContain(EGO_MCP_SKILL);
    const thread = await fetch(url + "/api/bots/" + bot.id).then(response => response.json()) as { bot: { threadId: string } };
    const messages = await fetch(url + "/api/threads/" + thread.bot.threadId + "/messages?limit=10").then(response => response.json());
    expect(JSON.stringify(messages)).toContain("Fixture device guide");
    const post = async (path: string, body: unknown) => {
      const response = await fetch(url + path, { method: "POST", headers: { origin: url, "content-type": "application/json" }, body: JSON.stringify(body) });
      expect(response.ok).toBe(true);
      return response.json();
    };
    const { group } = await post("/api/groups", {
      name: "文档", memberIds: [bot.id], setup: { bulletin: "", defaultResponder: { kind: "member", botId: bot.id } },
    }) as { group: { id: string; threadId: string } };
    await post("/api/groups/" + group.id + "/messages", { text: "请用 Ego 阅读网页", threadId: group.threadId });
    expect(await cli("wait", "--channel", group.id, "--timeout", "25")).toMatchObject({ status: "settled" });
    const roomMessages = await fetch(url + "/api/threads/" + group.threadId + "/messages?limit=10").then(response => response.json());
    expect(JSON.stringify(roomMessages)).toContain("Fixture device guide");
    const { instances } = await cli("models") as { instances: Array<{ instanceId: string; models: { options: Array<{ id: string }> } }> };
    const model = instances.find(one => one.instanceId === "codex")!.models.options[0]!.id;
    await cli("set-model", "--bot", bot.id, "--instance", "codex", "--model", model);
    await send("再看看页面");
    const codex = JSON.parse(readFileSync(codexDump, "utf8"));
    expect(codex.mcpStartup?.ego).toEqual({ status: "ready", tools: ["space_open", "code_run"] });
    expect(JSON.stringify(codex.calls)).toContain("mcp__ego__space_open");
  } finally {
    await fixture.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 90_000);
