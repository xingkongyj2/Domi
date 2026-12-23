import type { BotRoutineTemplate, NewBotDefaults } from "../../shared/new-bot-defaults";
import type { MascotBodyId } from "../../shared/mascot-bodies";
import type { MausColor, ModelSelection } from "../../shared/wire";
import { t } from "@/lib/i18n";

export type ReadyBotCategory = "everyday" | "work" | "writing" | "design" | "sales" | "personal";

export const READY_BOT_CATEGORIES: readonly ReadyBotCategory[] = ["everyday", "work", "writing", "design", "sales", "personal"];

export interface ReadyBot {
  id: string;
  category: ReadyBotCategory;
  name: string;
  title: string;
  description: string;
  soul: string;
  look: { color: MausColor; mascotBody: MascotBodyId };
  tryAsking: string[];
  /** Connected apps the bot works best with; suggested, never connected for the person. */
  apps: string[];
  notes?: Record<string, string>;
  routines?: BotRoutineTemplate[];
  /** The ready bot this one works with, shown on its card. */
  partner?: string;
  /** Checks other bots' work, so it starts on another provider's AI than the person's default when one is ready. */
  checker?: true;
}

const WEEKDAYS = [1, 2, 3, 4, 5];

const paused = (name: string, prompt: string, time: string, weekdays: number[]): BotRoutineTemplate =>
  ({ name, prompt, schedule: { type: "daily", time, weekdays }, enabled: false, overlap: "skip" });

export const READY_BOTS: ReadyBot[] = [
  {
    id: "assistant",
    category: "everyday",
    name: t("readyBots.bot.assistant.name"),
    title: t("readyBots.bot.assistant.title"),
    description: t("readyBots.bot.assistant.description"),
    soul: t("readyBots.bot.assistant.soul"),
    look: { color: "green", mascotBody: "cursor" },
    tryAsking: [t("readyBots.bot.assistant.try"), t("readyBots.bot.assistant.try2"), t("readyBots.bot.assistant.try3")],
    apps: [],
  },
  {
    id: "inbox",
    category: "work",
    name: t("readyBots.bot.inbox.name"),
    title: t("readyBots.bot.inbox.title"),
    description: t("readyBots.bot.inbox.description"),
    soul: t("readyBots.bot.inbox.soul"),
    look: { color: "blue", mascotBody: "squircle" },
    tryAsking: [t("readyBots.bot.inbox.try"), t("readyBots.bot.inbox.try2"), t("readyBots.bot.inbox.try3")],
    apps: ["gmail"],
    routines: [paused(t("readyBots.routine.inbox"), t("readyBots.routine.inbox.prompt"), "08:30", WEEKDAYS)],
  },
  {
    id: "research",
    category: "everyday",
    name: t("readyBots.bot.research.name"),
    title: t("readyBots.bot.research.title"),
    description: t("readyBots.bot.research.description"),
    soul: t("readyBots.bot.research.soul"),
    look: { color: "purple", mascotBody: "diamond" },
    tryAsking: [t("readyBots.bot.research.try"), t("readyBots.bot.research.try2"), t("readyBots.bot.research.try3")],
    apps: [],
  },
  {
    id: "coder",
    category: "work",
    name: t("readyBots.bot.coder.name"),
    title: t("readyBots.bot.coder.title"),
    description: t("readyBots.bot.coder.description"),
    soul: t("readyBots.bot.coder.soul"),
    look: { color: "cyan", mascotBody: "hexagon" },
    tryAsking: [t("readyBots.bot.coder.try"), t("readyBots.bot.coder.try2"), t("readyBots.bot.coder.try3")],
    apps: ["github"],
  },
  {
    id: "community",
    category: "work",
    name: t("readyBots.bot.community.name"),
    title: t("readyBots.bot.community.title"),
    description: t("readyBots.bot.community.description"),
    soul: t("readyBots.bot.community.soul"),
    look: { color: "orange", mascotBody: "shield" },
    tryAsking: [t("readyBots.bot.community.try"), t("readyBots.bot.community.try2"), t("readyBots.bot.community.try3")],
    apps: ["discord", "slack"],
    routines: [paused(t("readyBots.routine.community"), t("readyBots.routine.community.prompt"), "17:00", WEEKDAYS)],
  },
  {
    id: "social",
    category: "work",
    name: t("readyBots.bot.social.name"),
    title: t("readyBots.bot.social.title"),
    description: t("readyBots.bot.social.description"),
    soul: t("readyBots.bot.social.soul"),
    look: { color: "coral", mascotBody: "star" },
    tryAsking: [t("readyBots.bot.social.try"), t("readyBots.bot.social.try2"), t("readyBots.bot.social.try3")],
    apps: ["postiz"],
    notes: {
      "MEMORY.md": "- 社交帖子的语气、主题和频道记录在 memory/social.md，写作前请先阅读。\n",
      "memory/social.md": "---\ntitle: 社交媒体\naliases: [社交, 帖子, 品牌语气, 频道, Postiz]\n---\n\n- 频道和目标受众\n- 语气、常用词和禁用词\n- 可发布和禁止发布的主题\n- 合适的发布时间\n",
    },
    routines: [paused(t("readyBots.routine.socialWeekly"), t("readyBots.routine.socialWeekly.prompt"), "10:00", [1])],
  },
  {
    id: "ops",
    category: "work",
    name: t("readyBots.bot.ops.name"),
    title: t("readyBots.bot.ops.title"),
    description: t("readyBots.bot.ops.description"),
    soul: t("readyBots.bot.ops.soul"),
    look: { color: "yellow", mascotBody: "capsule" },
    tryAsking: [t("readyBots.bot.ops.try"), t("readyBots.bot.ops.try2"), t("readyBots.bot.ops.try3")],
    apps: ["googlecalendar", "notion", "linear"],
    routines: [paused(t("readyBots.routine.ops"), t("readyBots.routine.ops.prompt"), "08:00", WEEKDAYS)],
  },
  {
    id: "writer",
    category: "writing",
    name: t("readyBots.bot.writer.name"),
    title: t("readyBots.bot.writer.title"),
    description: t("readyBots.bot.writer.description"),
    soul: t("readyBots.bot.writer.soul"),
    look: { color: "pink", mascotBody: "drop" },
    tryAsking: [t("readyBots.bot.writer.try"), t("readyBots.bot.writer.try2"), t("readyBots.bot.writer.try3")],
    apps: [],
  },
  {
    id: "editor",
    category: "writing",
    name: t("readyBots.bot.editor.name"),
    title: t("readyBots.bot.editor.title"),
    description: t("readyBots.bot.editor.description"),
    soul: t("readyBots.bot.editor.soul"),
    look: { color: "blue", mascotBody: "squircle" },
    tryAsking: [t("readyBots.bot.editor.try"), t("readyBots.bot.editor.try2"), t("readyBots.bot.editor.try3")],
    apps: [],
    partner: "checker",
  },
  {
    id: "checker",
    category: "writing",
    name: t("readyBots.bot.checker.name"),
    title: t("readyBots.bot.checker.title"),
    description: t("readyBots.bot.checker.description"),
    soul: t("readyBots.bot.checker.soul"),
    look: { color: "teal", mascotBody: "shield" },
    tryAsking: [t("readyBots.bot.checker.try"), t("readyBots.bot.checker.try2"), t("readyBots.bot.checker.try3")],
    apps: [],
    partner: "editor",
    checker: true,
  },
  {
    id: "analyst",
    category: "work",
    name: t("readyBots.bot.analyst.name"),
    title: t("readyBots.bot.analyst.title"),
    description: t("readyBots.bot.analyst.description"),
    soul: t("readyBots.bot.analyst.soul"),
    look: { color: "teal", mascotBody: "circle" },
    tryAsking: [t("readyBots.bot.analyst.try"), t("readyBots.bot.analyst.try2"), t("readyBots.bot.analyst.try3")],
    apps: [],
  },
  {
    id: "meeting-notes",
    category: "work",
    name: t("readyBots.bot.meeting-notes.name"),
    title: t("readyBots.bot.meeting-notes.title"),
    description: t("readyBots.bot.meeting-notes.description"),
    soul: t("readyBots.bot.meeting-notes.soul"),
    look: { color: "coral", mascotBody: "squircle" },
    tryAsking: [t("readyBots.bot.meeting-notes.try"), t("readyBots.bot.meeting-notes.try2"), t("readyBots.bot.meeting-notes.try3")],
    apps: [],
  },
  {
    id: "travel",
    category: "personal",
    name: t("readyBots.bot.travel.name"),
    title: t("readyBots.bot.travel.title"),
    description: t("readyBots.bot.travel.description"),
    soul: t("readyBots.bot.travel.soul"),
    look: { color: "blue", mascotBody: "star" },
    tryAsking: [t("readyBots.bot.travel.try"), t("readyBots.bot.travel.try2"), t("readyBots.bot.travel.try3")],
    apps: ["googlecalendar"],
    notes: {
      "memory/travel.md": "---\ntitle: 旅行偏好\naliases: [旅行, 度假, 航班, 酒店]\n---\n\n- 常用出发机场\n- 预算偏好（经济、适中、舒适）\n- 旅行节奏（轻松、适中、紧凑）\n- 座位、饮食及无障碍需求\n",
    },
  },
  {
    id: "study",
    category: "personal",
    name: t("readyBots.bot.study.name"),
    title: t("readyBots.bot.study.title"),
    description: t("readyBots.bot.study.description"),
    soul: t("readyBots.bot.study.soul"),
    look: { color: "purple", mascotBody: "blob" },
    tryAsking: [t("readyBots.bot.study.try"), t("readyBots.bot.study.try2"), t("readyBots.bot.study.try3")],
    apps: [],
    notes: {
      "memory/study.md": "---\ntitle: 学习进度\naliases: [复习, 考试, 测验, 薄弱知识点]\n---\n\n- 科目\n- 考试日期\n- 待复习的知识点\n",
    },
  },
  {
    id: "humanizer",
    category: "writing",
    name: t("readyBots.bot.humanizer.name"),
    title: t("readyBots.bot.humanizer.title"),
    description: t("readyBots.bot.humanizer.description"),
    soul: t("readyBots.bot.humanizer.soul"),
    look: { color: "pink", mascotBody: "blob" },
    tryAsking: [t("readyBots.bot.humanizer.try"), t("readyBots.bot.humanizer.try2"), t("readyBots.bot.humanizer.try3")],
    apps: [],
    notes: {
      "memory/voice.md": "---\ntitle: 我的写作风格\naliases: [语气, 风格, 措辞]\n---\n\n- 常用词句\n- 避免使用的词句\n- 正式程度（随意、中性、正式）\n",
    },
  },
  {
    id: "design-critic",
    category: "design",
    name: t("readyBots.bot.design-critic.name"),
    title: t("readyBots.bot.design-critic.title"),
    description: t("readyBots.bot.design-critic.description"),
    soul: t("readyBots.bot.design-critic.soul"),
    look: { color: "red", mascotBody: "diamond" },
    tryAsking: [t("readyBots.bot.design-critic.try"), t("readyBots.bot.design-critic.try2"), t("readyBots.bot.design-critic.try3")],
    apps: ["figma"],
  },
  {
    id: "call-coach",
    category: "sales",
    name: t("readyBots.bot.call-coach.name"),
    title: t("readyBots.bot.call-coach.title"),
    description: t("readyBots.bot.call-coach.description"),
    soul: t("readyBots.bot.call-coach.soul"),
    look: { color: "orange", mascotBody: "star" },
    tryAsking: [t("readyBots.bot.call-coach.try"), t("readyBots.bot.call-coach.try2"), t("readyBots.bot.call-coach.try3")],
    apps: ["gong", "hubspot"],
  },
  {
    id: "plant-care",
    category: "personal",
    name: t("readyBots.bot.plant-care.name"),
    title: t("readyBots.bot.plant-care.title"),
    description: t("readyBots.bot.plant-care.description"),
    soul: t("readyBots.bot.plant-care.soul"),
    look: { color: "green", mascotBody: "drop" },
    tryAsking: [t("readyBots.bot.plant-care.try"), t("readyBots.bot.plant-care.try2"), t("readyBots.bot.plant-care.try3")],
    apps: [],
    notes: {
      "MEMORY.md": "- 植物记录在 memory/plants.md，每次浇水、移动或换盆时更新。\n",
      "memory/plants.md": "---\ntitle: 我的植物\naliases: [植物, 浇水, 室内植物, 花园]\n---\n\n每株植物单独记录名称、品种、位置、光照、浇水间隔及上次浇水时间。\n",
    },
    routines: [paused(t("readyBots.routine.plant"), t("readyBots.routine.plant.prompt"), "09:00", [6])],
  },
];

export const CLASSIC_ROLE_IDS = ["assistant", "inbox", "research", "coder", "community", "ops"] as const;

export function readyBot(id: string): ReadyBot | undefined {
  return READY_BOTS.find((bot) => bot.id === id);
}

/** Only who the bot is changes: model, approval level, computer, folder, apps and permissions stay the person's own. */
export function readyBotTemplate(defaults: NewBotDefaults, bot: ReadyBot): NewBotDefaults {
  const template = structuredClone(defaults);
  template.profile = {
    ...template.profile,
    name: bot.name,
    title: bot.title,
    description: bot.description,
    soul: bot.soul,
    color: bot.look.color,
    mascotBody: bot.look.mascotBody,
  };
  for (const [path, text] of Object.entries(bot.notes ?? {})) {
    const own = template.memory[path]?.trimEnd();
    template.memory[path] = own ? `${own}\n${text}` : text;
  }
  template.routines = [...template.routines, ...(bot.routines ?? []).map((routine) => ({ ...routine, enabled: false }))];
  return template;
}

/** A checker starts on `other`, another provider's AI, when the server found one ready: the one exception to
 * readyBotTemplate's rule, made in the open, since the review shows the model before the bot is made. */
export function checkerTemplate(template: NewBotDefaults, other: ModelSelection | null | undefined): NewBotDefaults {
  if (!other) return template;
  const next = structuredClone(template);
  next.profile = { ...next.profile, modelSelection: other };
  return next;
}

export function readyBotCopy(bot: ReadyBot): { title: string; description: string; tryAsking: string } {
  return { title: bot.title, description: bot.description, tryAsking: bot.tryAsking[0]! };
}

export function matchesReadyBot(bot: ReadyBot, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [bot.name, bot.title, bot.description, bot.category, bot.id].some((field) => field.toLowerCase().includes(needle));
}
