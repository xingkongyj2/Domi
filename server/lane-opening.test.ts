import { describe, expect, it } from "vitest";

import { createJobSlots } from "./job-slots.ts";
import { generateLaneOpening, laneOpeningFromLlm, laneOpeningPrompt } from "./lane-opening.ts";

describe("laneOpeningFromLlm", () => {
  it("keeps one plain sentence and drops the quotes", () => {
    expect(laneOpeningFromLlm('  "我先去 12306 看一眼登录页。\n再回来告诉你。"  ')).toBe("我先去 12306 看一眼登录页。 再回来告诉你。");
  });

  it("gives nothing for an empty reply", () => {
    expect(laneOpeningFromLlm(" \n ")).toBeNull();
  });

  it("caps a runaway reply", () => {
    const line = laneOpeningFromLlm("字".repeat(400));
    expect(line).toHaveLength(280);
    expect(line!.endsWith("…")).toBe(true);
  });
});

describe("laneOpeningPrompt", () => {
  it("speaks Chinese to a Chinese conversation and carries the room's request", () => {
    const prompt = laneOpeningPrompt("查一下去上海的票", "多米", "zh");
    expect(prompt).toContain("机器人「多米」");
    expect(prompt).toContain("查一下去上海的票");
  });

  it("requests a Chinese opening even for English input", () => {
    expect(laneOpeningPrompt("Check the trains.", "Duomi")).toContain("简体中文");
  });
});

describe("generateLaneOpening", () => {
  const slots = createJobSlots(2);

  it("returns the model's own sentence", async () => {
    const seen: string[] = [];
    const line = await generateLaneOpening({
      generateText: async (prompt) => { seen.push(prompt); return "我先看一下登录页。"; },
    }, { ask: "查票", botName: "多米", language: "zh" }, slots);
    expect(line).toBe("我先看一下登录页。");
    expect(seen[0]).toContain("查票");
  });

  it("gives nothing when the model fails or says nothing", async () => {
    const failing = { generateText: async () => { throw new Error("no model"); } };
    expect(await generateLaneOpening(failing, { ask: "查票", botName: "多米" }, slots)).toBeNull();
    expect(await generateLaneOpening({ generateText: async () => "  " }, { ask: "查票", botName: "多米" }, slots)).toBeNull();
  });
});