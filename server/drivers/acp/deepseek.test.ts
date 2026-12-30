import { describe, expect, it, vi } from "vitest";
import { DEEPSEEK_DEFAULT_MODEL } from "../../../shared/api-providers.ts";
import { API_KEY_FLEET } from "../../instance-fleets.ts";
import { BUILT_IN_DRIVERS } from "../builtIn.ts";
import { OpenAICompatDriver } from "../openai-compat.ts";
import { configureDeepSeek, usesDeepSeekHarness } from "./deepseek.ts";
import { DSH_VERSION, pinnedNpmVersion } from "../../engine-versions.ts";

const account = () => ({
  instanceId: "deepseek",
  config: OpenAICompatDriver.decodeConfig(API_KEY_FLEET.deepseek!.config),
  displayName: "DeepSeek",
  enabled: true,
  environment: { OMB_DEEPSEEK_API_KEY: "fixture-only" },
});

describe("DeepSeek Harness", () => {
  it("uses the pinned ACP engine for the built-in account, while the same URL and model on a custom account keep chat", async () => {
    const driver = BUILT_IN_DRIVERS.find(item => item.driverKind === "openai-compat")!;
    const managed = await driver.create(account());
    const custom = await driver.create({ ...account(), instanceId: "openaiCompat" });
    try {
      expect(managed.driverKind).toBe("deepseekHarness");
      expect(managed.adapter.provider).toBe(managed.driverKind);
      expect(managed.adapter.capabilities.strictResume).toBe(true);
      expect(managed.models.options.map(row => row.id)).toContain(DEEPSEEK_DEFAULT_MODEL);
      expect(pinnedNpmVersion(managed.driverKind)).toBe(DSH_VERSION);
      expect(custom.driverKind).toBe("openai-compat");
      expect(custom.adapter.capabilities.strictResume).toBeUndefined();
    } finally {
      await Promise.all([managed.dispose(), custom.dispose()]);
    }
  });

  it("leaves disabled, unconfigured, tool-free and third-party routes alone", () => {
    const input = account();
    expect(usesDeepSeekHarness({ ...input, enabled: false })).toBe(false);
    expect(usesDeepSeekHarness({ ...input, environment: { OMB_DEEPSEEK_API_KEY: "" } })).toBe(false);
    for (const overrides of [{ tools: false }, { url: "https://example.test/v1" }, { preset: "custom" as const }]) {
      expect(usesDeepSeekHarness({ ...input, config: { ...input.config, ...overrides } })).toBe(false);
    }
    expect(usesDeepSeekHarness({ ...input, config: { ...input.config, url: "https://api.deepseek.com/v1" } })).toBe(true);
  });

  it("confirms the exact API route and the user's thinking setting before prompting", async () => {
    const turn = { threadId: "thread", text: "probe", model: "deepseek-flash" };
    const model = JSON.stringify(["deepseek-official", turn.model]);
    const selected = { id: "model", currentValue: model };
    const configOptions = [selected, { id: "reasoning_effort", currentValue: "off" }];
    const request = vi.fn()
      .mockResolvedValueOnce({ configOptions: [selected, { id: "reasoning_effort", currentValue: "high" }] })
      .mockResolvedValueOnce({ configOptions });
    const session = { turn, sessionId: "test", request, configOptions: [] };
    await configureDeepSeek(session, false);
    expect(request.mock.calls).toEqual([
      ["session/set_config_option", { sessionId: "test", configId: "model", value: model }],
      ["session/set_config_option", { sessionId: "test", configId: "reasoning_effort", value: "off" }],
    ]);
    await configureDeepSeek({ ...session, configOptions }, false);
    expect(request).toHaveBeenCalledTimes(2);
    request.mockResolvedValueOnce({ configOptions: [] });
    await expect(configureDeepSeek(session, true)).rejects.toThrow("did not confirm model");
  });
});
