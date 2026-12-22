import { describe, expect, it } from "vitest";

import { routineCronText } from "./routine-cron-text.ts";
import "./server-line-packs.ts";

const expressions = [
  "0 9 * * *", "30 18 L * *", "5 0 14 * *", "15 8 25 12 *", "0 9 * * 1-5", "0 9 * * MON-FRI", "*/5 * * * *",
  ...Array.from({ length: 8 }, (_, day) => `0 9 * * ${day}`),
  ...[1, 2, 3, 4, 5, "L"].flatMap((nth) => Array.from({ length: 8 }, (_, day) => `0 9 * * ${day}#${nth}`)),
];

describe("cron words on a routine request", () => {
  it.each(expressions)("uses Chinese regardless of saved locale for %s", (expression) => {
    const schedule = { type: "cron" as const, expression, timeZone: "America/New_York" };
    const label = routineCronText(schedule, "zh");
    expect(label).toContain("纽约时间");
    for (const locale of [undefined, "en", "en-GB", "de", "pt-br", "zh-TW"]) {
      expect(routineCronText(schedule, locale)).toBe(label);
    }
  });

  it.each([
    ["0 9 * * *", "每天 09:00"],
    ["0 9 L * *", "每月最后一天 09:00"],
    ["0 9 14 * *", "每月 14 日 09:00"],
    ["0 9 25 12 *", "每年 12月 25 日 09:00"],
    ["0 9 * * 1-5", "每个工作日 09:00"],
    ["0 9 * * MON-FRI", "每个工作日 09:00"],
    ["0 9 * * 1", "每周星期一 09:00"],
    ["0 9 * * 0", "每周星期日 09:00"],
    ["0 9 * * 1#2", "每月第 2 个星期一 09:00"],
    ["0 9 * * 6#L", "每月最后一个星期六 09:00"],
    ["*/5 * * * *", "Cron */5 * * * *"],
  ])("formats %s without changing its expression or time zone", (expression, text) => {
    const schedule = { type: "cron" as const, expression, timeZone: "UTC" };
    expect(routineCronText(schedule)).toBe(`${text} UTC`);
    expect(schedule.expression).toBe(expression);
  });
});
