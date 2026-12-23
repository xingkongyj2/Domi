import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { checkCatalog } from "./generate-locale.mjs";

let directory;
beforeEach(() => { directory = mkdtempSync(join(tmpdir(), "domi-catalog-")); });
afterEach(() => rmSync(directory, { recursive: true, force: true }));

it("accepts only the Simplified Chinese catalog", () => {
  expect(() => checkCatalog(directory)).toThrow();
  writeFileSync(join(directory, "zh.json"), JSON.stringify({ hello: "你好，{name}", open: "打开" }));
  expect(checkCatalog(directory)).toBe(2);
  writeFileSync(join(directory, "other.json"), "{}");
  expect(() => checkCatalog(directory)).toThrow(/只允许/);
});

it.each(["null", "[]", "{}", '{"":"文本"}', '{"a":false}', '{"a":" "}', '{"a":"甲","a":"乙"}'])("rejects %s", (raw) => {
  writeFileSync(join(directory, "zh.json"), raw);
  expect(() => checkCatalog(directory)).toThrow();
});
