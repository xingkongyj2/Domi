import { greetingName } from "../shared/greeting-name.ts";

export interface PresetRoleShape {
  name?: string;
  title?: string;
  description?: string;
  soul?: string;
}

export interface InitialKickoffPromptOptions {
  language?: string;
  person?: string;
  hasTriggerTool?: boolean;
}

/** True when a bot was created with preset role information rather than left blank. */
export function hasPresetRoleInfo(bot: PresetRoleShape): boolean {
  return Boolean(bot.soul?.trim() || bot.title?.trim() || bot.description?.trim());
}

export function initialKickoffOriginSummary(bot: PresetRoleShape): string {
  const parts = [bot.title?.trim(), bot.description?.trim(), bot.soul?.trim()].filter(Boolean);
  const summary = parts.join(" — ").replace(/\s+/g, " ").trim().slice(0, 320);
  return summary ? `Initial setup and greeting for new bot (${summary})` : "Initial setup and greeting for new bot";
}

/** Immediate short title seed for the bot's first thread before LLM title refinement finishes. */
export function initialKickoffTitleSeed(bot: PresetRoleShape): string {
  return bot.title?.trim() || bot.description?.trim() || bot.soul?.trim() || "";
}

/** Preset text passed to the thread title generator, kept in the user's own language. */
export function initialKickoffTitleInput(bot: PresetRoleShape): string {
  return [bot.title?.trim(), bot.description?.trim(), bot.soul?.trim()].filter(Boolean).join("\n");
}

/** First-turn instructions for a newly created bot with preset role information. */
export function initialKickoffPrompt(bot: PresetRoleShape, opts: InitialKickoffPromptOptions = {}): string {
  const person = greetingName(opts.person);
  const triggerLine = opts.hasTriggerTool !== false
    ? "2. 定时或周期自动化：如果预设指令中描述了定时、周期或事件触发的任务（例如每天早报、定时提醒、周期检查等），且当前生效自动化列表中还没有对应任务、时间与目标也足够明确，请现在就主动调用 `trigger` 工具直接创建（如需确认当前时间或时区，可先调用 `trigger_info`），不要只是口头答应稍后处理或多余反问确认；如果关键信息（如具体时间、目标账号或地址）确实缺失，请不要瞎猜，在回复里简洁询问即可。"
    : "2. 定时或周期自动化：当前所用模型不支持直接创建定时自动化。如果预设指令中提到了定时任务，请在回复中如实说明并提示用户如何配置或切换支持自动化的引擎。";

  return [
    `用户刚刚创建了你${bot.name?.trim() ? `（${bot.name.trim()}）` : ""}，并配置好了你的角色、简介和常驻指令（SOUL.md），现在正首次打开与你的对话。`,
    "",
    "请先仔细阅读系统提示中的角色设定与常驻指令，然后立即按以下要求处理：",
    "1. 认真理解你的角色定位、简介与常驻指令。",
    triggerLine,
    "3. 即时任务与交付：如果常驻指令中描述了可以立刻执行的具体任务、问题或产出要求（在权限和安全边界内），请直接动手完成并给出实质结果；如果缺少关键信息，则先完成力所能及的部分并简洁询问缺失信息。如果预设只定义了人设、风格或按需职责，则不要凭空编造任务或多余调用工具。",
    `4. 第一条回复：请用符合你角色口吻的简体中文向用户${person ? `（${person}）` : ""}发出自然、简洁的第一条回复。体现你已理解角色定位与核心要求；如果刚刚创建了定时任务或完成了初始任务，清晰汇报结果；如果正在等待用户输入，可结合你的角色顺带给出 2～3 个具体的下一步建议。不要使用「你希望我帮你做什么？」这类套话，也不要提及本条初始化提示或系统提示词。`,
  ].join("\n");
}
