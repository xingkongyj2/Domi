import { describe, expect, it } from "vitest";

import { MAUS_COLORS } from "./mascot";
import { CLASSIC_ROLE_IDS, READY_BOT_CATEGORIES, READY_BOTS, checkerTemplate, matchesReadyBot, readyBot, readyBotCopy, readyBotTemplate } from "./ready-bots";
import zh from "@/locales/zh.json";
import { MASCOT_BODY_IDS } from "../../shared/mascot-bodies";
import type { NewBotDefaults } from "../../shared/new-bot-defaults";

const defaults = (): NewBotDefaults => ({
  profile: {
    name: "Suggested", modelSelection: { instanceId: "claude", model: "opus" }, approvalMode: "ask",
    computer: "local", cwd: "/work/site", color: "green",
  },
  memory: { "MEMORY.md": "- The person's own default note" },
  skills: [],
  routines: [{ name: "Mine", prompt: "Mine", schedule: { type: "daily", time: "07:00", weekdays: [1] }, enabled: true }],
});

describe("ready-made bots", () => {
  it("have unique ids and keep the six classic roles", () => {
    const ids = READY_BOTS.map((bot) => bot.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of CLASSIC_ROLE_IDS) expect(readyBot(id)).toBeDefined();
  });

  it("each has a look the app can draw, a category, and something to try", () => {
    for (const bot of READY_BOTS) {
      expect(Object.keys(MAUS_COLORS)).toContain(bot.look.color);
      expect(MASCOT_BODY_IDS).toContain(bot.look.mascotBody);
      expect(READY_BOT_CATEGORIES).toContain(bot.category);
      expect(bot.tryAsking.length).toBeGreaterThanOrEqual(2);
      expect(bot.description.length).toBeLessThanOrEqual(120);
    }
  });

  it("fit the standing-instructions limit", () => {
    for (const bot of READY_BOTS) {
      expect(new TextEncoder().encode(bot.soul).length).toBeLessThan(24_000);
      expect(bot.soul).toMatch(/\p{Script=Han}/u);
      expect(new TextEncoder().encode(bot.soul).length).toBeGreaterThan(200);
    }
  });

  it("only ever bring paused routines and notes under the memory folder", () => {
    for (const bot of READY_BOTS) {
      for (const routine of bot.routines ?? []) expect(routine.enabled).toBe(false);
      for (const path of Object.keys(bot.notes ?? {})) expect(path).toMatch(/^(MEMORY\.md|memory\/[a-z0-9-]+\.md)$/);
    }
  });
});

describe("readyBotTemplate", () => {
  const plant = readyBot("plant-care")!;

  it("sets who the bot is and how it looks", () => {
    const { profile } = readyBotTemplate(defaults(), plant);
    expect(profile).toMatchObject({ name: "小蕨", title: "植物养护日志", soul: plant.soul, color: "green", mascotBody: "drop" });
  });

  it("never changes the person's model, approval level, computer, folder or apps", () => {
    const { profile } = readyBotTemplate(defaults(), plant);
    expect(profile).toMatchObject({
      modelSelection: { instanceId: "claude", model: "opus" }, approvalMode: "ask", computer: "local", cwd: "/work/site",
    });
  });

  it("adds notes beside the person's own and appends its routines paused", () => {
    const template = readyBotTemplate(defaults(), plant);
    expect(template.memory["MEMORY.md"]).toContain("The person's own default note");
    expect(template.memory["MEMORY.md"]).toContain("memory/plants.md");
    expect(template.memory["memory/plants.md"]).toContain("title: 我的植物");
    expect(template.routines.map((routine) => [routine.name, routine.enabled])).toEqual([["Mine", true], ["每周植物检查", false]]);
  });

  it("leaves the defaults it was given untouched", () => {
    const given = defaults();
    readyBotTemplate(given, plant);
    expect(given).toEqual(defaults());
  });
});

describe("matchesReadyBot", () => {
  it("finds a bot by name, title, description or category, ignoring case", () => {
    const echo = readyBot("humanizer")!;
    expect(["回声", "HUMANIZER", "把生硬", "writing", ""].every((query) => matchesReadyBot(echo, query))).toBe(true);
    expect(matchesReadyBot(echo, "spreadsheet")).toBe(false);
  });
});

describe("readyBotCopy", () => {
  it("reads each built-in bot from Chinese copy and respects custom templates", () => {
    for (const bot of READY_BOTS) {
      const copy = readyBotCopy(bot);
      for (const [field, value] of Object.entries({ name: bot.name, title: copy.title, description: copy.description, try: copy.tryAsking })) {
        expect(value).toBe(zh[`readyBots.bot.${bot.id}.${field}` as keyof typeof zh]);
      }
      for (const ask of bot.tryAsking) expect(ask).toMatch(/\p{Script=Han}/u);
    }
    const unlisted = { ...readyBot("humanizer")!, id: "not-in-the-catalog", title: "Its title", description: "Its words", tryAsking: ["Its ask"] };
    expect(readyBotCopy(unlisted)).toEqual({ title: "Its title", description: "Its words", tryAsking: "Its ask" });
  });
});

describe("the social media manager", () => {
  const social = readyBot("social")!;

  it("puts posts in Postiz as drafts or scheduled, and publishes at once only when asked", () => {
    expect(social).toMatchObject({ title: "社交媒体管理", category: "work", apps: ["postiz"] });
    expect(social.soul).toContain("所有帖子默认存为草稿。用户指定发布时间时，按指定时间排期。");
    expect(social.soul).toContain("只有用户明确要求立即发布这条帖子时，才可使用 type now。");
    expect(social.soul).toContain("先用 show_html 展示预览，再直接添加到 Postiz，无需等待回复。");
    expect(social.routines).toEqual([expect.objectContaining({ name: "每周发帖计划", enabled: false })]);
    expect(social.routines![0]!.prompt).toContain("草稿");
  });

  it("brings its notes and leaves the person's approval level, so publishing asks as their other bots do", () => {
    const template = readyBotTemplate(defaults(), social);
    expect(template.profile.approvalMode).toBe("ask");
    expect(template.memory["memory/social.md"]).toContain("title: 社交媒体");
    expect(template.memory["MEMORY.md"]).toContain("memory/social.md");
  });
});

describe("the checked-work pair", () => {
  const editor = readyBot("editor")!, checker = readyBot("checker")!;

  it("names each other, and only the checker asks for another provider's AI", () => {
    expect(editor).toMatchObject({ title: "写作与编辑", partner: "checker" });
    expect(checker).toMatchObject({ title: "复核官", partner: "editor", checker: true });
    expect(READY_BOTS.filter((bot) => bot.checker).map((bot) => bot.id)).toEqual(["checker"]);
    for (const bot of READY_BOTS) if (bot.partner) expect(readyBot(bot.partner)?.partner).toBe(bot.id);
  });

  it("has the worker change only what it was asked, list each change, and hand the request and source to the checker as files", () => {
    for (const line of [
      "只修改任务明确指定的内容", "未经要求，不得改动事实", "逐项列出每处改动",
      "在工作目录新建 checks/<任务简称>", "不要放在用户文件旁", "逐字保存为 request.md", "原样保存为 source.md",
      "直接传递原附件代替 source.md", "角色为「复核官」的队友", 'coordinate_bots 发送文件，设置 files、thread "new"',
      "不要粘贴长文", "另一家服务商的模型", "交付文稿或修改稿前必须复核，简短答复无需复核",
      "直接按要求检查，跳过以下步骤", "暂不展示结果", "首次回执的对话 ID 和 rework true",
      "每轮都用 files 附上 result.md、原文和 request.md", "最多复核 3 轮", "附上最后一份复核报告", "首行写明「未复核」及原因",
    ]) expect(editor.soul).toContain(line);
  });

  it("has the checker compare with both the source and the request, report every kind of issue, and pass only with none", () => {
    for (const line of [
      "对照原始请求和原文", "不把工作转交给其他人", "事实变化", "额外添加", "遗漏要求", "退步", "未列明的改动",
      "没有问题时首行写「通过」", "「问题数 N」", "还有问题就不能通过", "回复「无法复核」，不得判定通过",
      "只有最后一条消息会送达请求人",
    ]) expect(checker.soul).toContain(line);
  });

  it("starts the checker on another provider's AI only when the server found one, and keeps everything else", () => {
    const template = readyBotTemplate(defaults(), checker);
    const other = { instanceId: "codex", model: "codex-default" };
    expect(checkerTemplate(template, other).profile).toMatchObject({ name: "小验", modelSelection: other, approvalMode: "ask", cwd: "/work/site" });
    for (const none of [null, undefined]) expect(checkerTemplate(template, none)).toBe(template);
    expect(template.profile.modelSelection).toEqual({ instanceId: "claude", model: "opus" });
  });
});
