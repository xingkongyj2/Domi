import { describe, expect, it } from "vitest";
import { setLocale } from "./i18n";

import { activityApp, activityLabel, groupActivityByDay, outcomeChip, type ActivityRow } from "./activity";

const row = (overrides: Partial<ActivityRow> = {}): ActivityRow => ({
  at: "2026-09-07T09:00:00.000Z",
  threadId: "t1",
  tool: "Bash",
  app: null,
  label: "Ran a command",
  outcome: "ran",
  ...overrides,
});

describe("groupActivityByDay", () => {
  it("keeps newest-first order and groups rows under their local day", () => {
    // Local-time dates, so the fixture does not depend on the machine's UTC offset.
    const local = (day: number, hour: number) => new Date(2026, 8, day, hour).toISOString();
    const rows = [
      row({ at: local(7, 18) }),
      row({ at: local(7, 9) }),
      row({ at: local(5, 9) }),
    ];
    const groups = groupActivityByDay(rows, new Date(2026, 8, 7, 20));
    expect(groups.map((group) => [group.label, group.rows.length])).toEqual([
      ["今天", 2],
      ["9月 5 日 周六", 1],
    ]);
  });

  it("labels the previous day in Chinese", () => {
    const groups = groupActivityByDay([row({ at: new Date(2026, 8, 6, 12).toISOString() })], new Date(2026, 8, 7, 20));
    expect(groups[0].label).toBe("昨天");
  });

  it("returns no groups for no rows", () => {
    expect(groupActivityByDay([], new Date())).toEqual([]);
  });

  describe("with a legacy language preference", () => {
    it("names the days with Intl's names, and the year only when it is not this one", () => {
      setLocale("pt-br");
      const local = (year: number, day: number) => new Date(year, 8, day, 9).toISOString();
      const groups = groupActivityByDay([row({ at: local(2026, 7) }), row({ at: local(2026, 6) }), row({ at: local(2026, 5) }), row({ at: local(2025, 5) })], new Date(2026, 8, 7, 20));
      expect(groups.map((group) => group.label)).toEqual(["今天", "昨天", "9月 5 日 周六", "9月 5 日 周五 2025"]);
    });
  });
});

describe("activityLabel", () => {

  it.each([
    ["decide", "Decide", "判断", "activity.tool.team.decide"],
    ["extract", "Extract", "提取", "activity.tool.team.extract"],
    ["message_person", "Message person", "给人发消息", "activity.tool.team.messagePerson"],
    ["report_bug", "Report bug", "报告问题", "activity.tool.team.reportBug"],
  ])("words %s with a legacy language preference and keeps its English label unchanged", (tool, label, chinese, labelKey) => {
    const entry = row({ tool: `mcp__agents__${tool}`, app: "Team", label, labelKey });
    expect(activityLabel(entry)).toBe(chinese);
    setLocale("pt-br");
    expect(activityLabel(entry)).toBe(chinese);
  });
  it("translates the email app's presentation key but keeps its English fallback and wire tool", () => {
    const entry = row({ tool: "mcp__email__EMAIL_SEND_EMAIL", app: "Email", appKey: "activity.app.email", label: "Send email" });
    expect(activityApp(entry)).toBe("邮件");
    setLocale("pt-br");
    expect(activityApp(entry)).toBe("邮件");
    expect(activityApp({ app: "Email" })).toBe("Email");
    expect(activityLabel(entry)).toBe("Send email");
    expect(entry.tool).toBe("mcp__email__EMAIL_SEND_EMAIL");
  });

  it("says a known tool's action in the app language, and keeps the server's words for any other key", () => {
    expect(activityLabel(row({ labelKey: "activity.tool.ranCommand" }))).toBe("运行了命令");
    setLocale("pt-br");
    expect(activityLabel(row({ labelKey: "activity.tool.ranCommand" }))).toBe("运行了命令");
    expect(activityLabel(row({ label: "Send email" }))).toBe("Send email");
    expect(activityLabel(row({ label: "Ran a command", labelKey: "chat.day.today" }))).toBe("Ran a command");
    expect(activityLabel(row({ app: "Research", label: "Looked up people", labelKey: "activity.tool.lookedUpPeople" }))).toBe("查询了人物");
    expect(activityLabel(row({ app: "Computer", label: "Type text", labelKey: "activity.tool.computer.typeText" }))).toBe("输入文字");
    expect(activityLabel(row({ app: "Team", label: "Brand new tool", labelKey: "activity.tool.team.brandNewTool" }))).toBe("Brand new tool");
    expect([activityApp(row({ app: "Team", appKey: "activity.app.team" })), activityApp(row({ app: "Research", appKey: "activity.app.research" })), activityApp(row({ app: "X" })), activityApp(row({ app: "Gmail", appKey: "chat.day.today" })), activityApp(row({ app: null }))])
      .toEqual(["团队", "研究", "X", "Gmail", null]);
    setLocale("en");
    expect(activityApp(row({ app: "Computer", appKey: "activity.app.computer" }))).toBe("电脑");
  });
});

describe("outcomeChip", () => {
  it("gives every outcome a short word and a tone", () => {
    expect(outcomeChip("ran")).toEqual({ text: "已运行", tone: "ok" });
    expect(outcomeChip("failed")).toEqual({ text: "失败", tone: "danger" });
    expect(outcomeChip("running")).toEqual({ text: "运行中", tone: "accent" });
    expect(outcomeChip("allowed")).toEqual({ text: "已允许", tone: "ok" });
    expect(outcomeChip("denied")).toEqual({ text: "已拒绝", tone: "danger" });
    expect(outcomeChip("waiting")).toEqual({ text: "需要你", tone: "warn" });
  });
});
