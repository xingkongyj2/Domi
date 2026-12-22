import { describe, expect, it } from "vitest";
import { isServerLine, serverLine } from "./server-lines.ts";

describe("serverLine", () => {
  it.each(["zh", "zh-TW", "en", "en-US", "unknown", undefined])("writes in Chinese even with language %s", (language) => {
    expect(serverLine(language, "server.reports.when.minutes", { count: 5 })).toBe("在大约 5 分钟后");
    expect(serverLine(language, "server.reports.when.soon")).toBe("尽快");
    expect(serverLine(language, "server.reports.refused", {})).toContain("{detail}");
  });

  it("recognizes legacy English and current Chinese lines with substitutions", () => {
    const key = "server.reports.when.minutes";
    expect(isServerLine(key, "in about 5 minutes")).toBe(true);
    expect(isServerLine(key, serverLine("zh", key, { count: 2 }))).toBe(true);
    expect(isServerLine(key, "I will arrive in about 5 minutes")).toBe(false);
  });
});
