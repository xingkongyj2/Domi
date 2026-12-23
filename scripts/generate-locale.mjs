import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function checkCatalog(directory) {
  const files = readdirSync(directory).filter((file) => file.endsWith(".json"));
  if (files.length !== 1 || files[0] !== "zh.json") throw new Error("应用只允许使用简体中文文案 zh.json");
  const raw = readFileSync(resolve(directory, "zh.json"), "utf8");
  const catalog = JSON.parse(raw);
  if (!catalog || typeof catalog !== "object" || Array.isArray(catalog) || !Object.keys(catalog).length) {
    throw new Error("中文文案必须是非空对象");
  }
  const keys = new Set();
  for (const [, token] of raw.matchAll(/("(?:[^"\\]|\\.)*")\s*:/g)) {
    const key = JSON.parse(token);
    if (keys.has(key)) throw new Error(`文案键重复 ${key}`);
    keys.add(key);
  }
  for (const [key, value] of Object.entries(catalog)) {
    if (!key.trim() || typeof value !== "string" || !value.trim()) throw new Error(`无效的中文文案 ${key}`);
  }
  return Object.keys(catalog).length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3 || process.argv[2] !== "--check") throw new Error("仅支持 --check");
  const count = checkCatalog(fileURLToPath(new URL("../src/locales/", import.meta.url)));
  console.log(`已检查简体中文文案，共 ${count} 条。`);
}
