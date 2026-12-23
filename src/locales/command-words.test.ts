import { expect, it } from "vitest";
import zh from "./zh.json";

it("provides Chinese command descriptions and the /burst card", () => {
  expect(zh["composer.command.burstDesc"]).toMatch(/\p{Script=Han}/u);
  const keys = Object.keys(zh).filter((key) => /^(?:server\.)?burst\./.test(key) || key === "activity.tool.team.burst");
  expect(keys.length).toBeGreaterThan(30);
  for (const key of keys) expect(zh[key as keyof typeof zh], key).toBeTruthy();
});
