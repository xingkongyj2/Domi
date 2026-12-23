import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, it } from "vitest";

import zh from "./zh.json";
import { APP_LOCALE } from "../../shared/app-language";

const ELECTRON = fileURLToPath(new URL("../../electron/", import.meta.url));
const code = readdirSync(ELECTRON)
  .filter((name) => /\.(?:mjs|cjs)$/.test(name) && !/\.test\.|\.node-test\./.test(name))
  .map((name) => readFileSync(join(ELECTRON, name), "utf8"))
  .join("\n");
const used = new Set([...code.matchAll(/["'](native\.[A-Za-z0-9.]+)["']/g)].map((match) => match[1]!));
const catalog = Object.keys(zh).filter((key) => key.startsWith("native."));

it("every native key main asks for is in the Chinese catalog", () => {
  expect([...used].filter((key) => !Object.hasOwn(zh, key))).toEqual([]);
});

it("ships the generated Chinese menu and dialog strings", () => {
  const pack = JSON.parse(readFileSync(join(ELECTRON, "native-locales.json"), "utf8"));
  expect(Object.keys(pack)).toEqual(["zh"]);
  expect(Object.keys(pack.zh).filter((key) => key.startsWith("native.")).sort()).toEqual(catalog.sort());
});

it("main uses the Simplified Chinese catalog for all its strings", () => {
  const text = createRequire(import.meta.url)("../../electron/native-text.cjs") as {
    intlTag(): string;
    t(key: string): string;
  };
  expect(text.intlTag()).toBe(APP_LOCALE);
  for (const key of catalog) expect(text.t(key), key).toBe(zh[key as keyof typeof zh]);
});
