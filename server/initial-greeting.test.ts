import { describe, expect, it } from "vitest";

import { initialGreeting, initialGreetingMessage, setupChoices, setupRequestLine } from "./initial-greeting.ts";

describe("a new bot's greeting", () => {
  it.each(["zh", "zh-CN", "zh-Hans", "zh-Hant", "en", "en-US", "es-MX", undefined])("uses Simplified Chinese for %s", (language) => {
    expect(initialGreeting("Sunny", language)).toBe("你好，我是 Sunny。你希望我帮你做什么？");
    expect(setupRequestLine(language)).toMatch(/^好的。用你自己的话告诉我/);
    expect(setupChoices(language)).toEqual(["研究和深入探讨主题", "帮我留意各种事情", "电子邮件、日历和消息",
      "预订、购物和跑腿", "数据、电子表格和报告"]);
  });

  it("greets the person by name and only offers setup for a blank bot", () => {
    expect(initialGreeting("Scout", "en", "  Ana  María ")).toBe("你好 Ana，我是 Scout。你希望我帮你做什么？");
    expect(initialGreetingMessage("Sunny", true, "王小明")).toMatchObject({
      text: "你好 王小明，我是 Sunny。你希望我帮你做什么？", setupOffer: true, setupChoices: setupChoices(),
    });
    expect(initialGreetingMessage("Sunny", false, "   ")).toEqual({
      role: "bot", kind: "text", text: "你好，我是 Sunny。你希望我帮你做什么？",
    });
  });
});
