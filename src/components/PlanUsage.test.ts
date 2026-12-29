import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/state/store", () => ({ api: vi.fn() }));
import { AccountUsage, type PlanProvider } from "./PlanUsage";

const empty = { available: false, usedPercent: null, remainingPercent: null, resetsAt: null };
const plan = (patch: Partial<PlanProvider>) => renderToStaticMarkup(createElement(AccountUsage, { now: 0, provider: {
  id: "fixture", name: "Test", driver: "claude", plan: "Pro", ok: true, error: null, fiveHour: empty, weekly: empty, extra: [], ...patch,
} }));

describe("account usage", () => {
  it("shows a weekly-only allowance with its own reset time", () => {
    const html = plan({ weekly: { available: true, remainingPercent: 96, usedPercent: 4, resetsAt: "1970-01-07T17:00:00Z" } });
    expect(html.match(/role="meter"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="每周"');
    expect(html).toContain('aria-valuetext="已用 4%"');
    expect(html).toContain("6 天 17 小时后重置");
  });

  it("labels used percentages consistently and skips unavailable windows", () => {
    const html = plan({
      fiveHour: { available: true, remainingPercent: 68, usedPercent: 32, resetsAt: "1970-01-01T03:30:00Z" },
      models: [{ name: "Sonnet", windows: [{ label: "Weekly", remainingPercent: 30, usedPercent: 70, resetsAt: null }] }],
    });
    expect(html).toContain("已用 32%");
    expect(html).toContain("3 小时 30 分钟后重置");
    expect(html).toContain("Sonnet");
    expect(html).toContain("已用 70%");
    expect(html.match(/role="meter"/g)).toHaveLength(2);
    expect(html).toContain('aria-valuenow="32"');
    expect(html).toContain('aria-valuenow="70"');
  });

  it("shows monthly amounts with their percentage and no empty weekly meter", () => {
    const html = plan({ extra: [{ label: "Monthly spend", remainingPercent: 90.7, usedPercent: 9.3, resetsAt: null,
      spend: { usedMinor: 4_631, limitMinor: 50_000, currency: "USD", exponent: 2 } }] });
    expect(html).toContain("每月支出");
    expect(html).toContain("已用 9%");
    expect(html).toContain("46.31");
    expect(html).toContain("500.00");
    expect(html).not.toContain("每周");
  });

  it("shows missing reports and account errors without inventing a quota", () => {
    expect(plan({})).toContain("暂未提供用量");
    const html = plan({ ok: false, error: "Sign in again in Claude" });
    expect(html).toContain("在 Claude 中重新登录");
    expect(html).not.toContain('role="meter"');
  });
});

describe("Usage & billing in Simple mode", () => {
  const provider = (id: string, ok: boolean, used: number | null) => ({
    id, name: id, driver: id, plan: null, ok, error: null, extra: [],
    fiveHour: { available: false, remainingPercent: null, usedPercent: null, resetsAt: null },
    weekly: { available: used !== null, remainingPercent: used === null ? null : 100 - used, usedPercent: used, resetsAt: null },
  });

  it("leads with the provider whose weekly allowance is most used, and ignores providers that report none or fail", async () => {
    const { busiestWeekly } = await import("./PlanUsage");
    expect(busiestWeekly({ providers: [provider("claude", true, 34), provider("codex", true, 61), provider("grok", false, 90), provider("kimi", true, null)] }))
      .toMatchObject({ provider: { id: "codex" }, used: 61 });
    expect(busiestWeekly({ providers: [provider("grok", false, 90)] })).toBeNull();
    expect(busiestWeekly(null)).toBeNull();
  });

  it("stands a plan's monthly budget in for the weekly figure when it has none", async () => {
    const { monthlySpend } = await import("./PlanUsage");
    const budget = { label: "Monthly spend", remainingPercent: 91, usedPercent: 9, resetsAt: null };
    expect(monthlySpend({ providers: [{ ...provider("claude", true, null), extra: [budget] }] })).toMatchObject({ provider: { id: "claude" }, budget });
    expect(monthlySpend({ providers: [{ ...provider("claude", true, 40), extra: [budget] }] })).toBeNull();
    expect(monthlySpend({ providers: [{ ...provider("claude", false, null), extra: [budget] }] })).toBeNull();
    expect(monthlySpend(null)).toBeNull();
  });
});
