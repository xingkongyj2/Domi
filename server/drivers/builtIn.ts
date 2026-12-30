import type { AnyProviderDriver } from "../contracts.ts";
import { AntigravityDriver } from "./antigravity.ts";
import { ClaudeDriver } from "./claude.ts";
import { CodexDriver } from "./codex.ts";
import { KimiAgentDriver } from "./acp/kimi.ts";
import { QwenAgentDriver } from "./acp/qwen.ts";
import { DeepSeekHarnessDriver, usesDeepSeekHarness } from "./acp/deepseek.ts";
import { OpenAICompatDriver } from "./openai-compat.ts";

const apiDriver: typeof OpenAICompatDriver = {
  ...OpenAICompatDriver,
  create: input => (usesDeepSeekHarness(input) ? DeepSeekHarnessDriver : OpenAICompatDriver).create(input),
};

export const BUILT_IN_DRIVERS: readonly AnyProviderDriver[] = [
  ClaudeDriver,
  KimiAgentDriver,
  CodexDriver,
  QwenAgentDriver,
  AntigravityDriver,
  apiDriver,
  DeepSeekHarnessDriver,
];
