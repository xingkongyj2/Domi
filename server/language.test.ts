import { expect, it } from "vitest";

import { intlLocale } from "./language.ts";
import { replyLanguagePart } from "./system-prompt.ts";

it.each(["zh", "en", "en-US", "zh-TW", "not a locale!", undefined])("formats dates in Simplified Chinese for %s", (code) => {
  expect(intlLocale(code)).toBe("zh-CN");
});

it("requests Simplified Chinese replies and preserves explicit translation requests", () => {
  expect(replyLanguagePart().text).toContain("Simplified Chinese");
  expect(replyLanguagePart().text).toContain("translation");
});
