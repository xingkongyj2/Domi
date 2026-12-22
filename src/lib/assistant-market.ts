import { MOVIE_ASSISTANT_ID, workspaceAssistantFor } from "../../shared/assistant-workspaces";
import { MEDIA_LIBRARY_MODULE } from "../../shared/media-library";
import { MOVIE_ASSISTANT_PROMPT } from "../../shared/movie-assistant";
import type { LocaleKey } from "@/locales";
import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";
import type { MausColor } from "../../shared/wire";
import { mixTuanzi, TUANZI_PRESETS, tuanziLook, tuanziVariantFromBodyId, type TuanziVariantKey } from "../../shared/tuanzi-bodies";

export type AssistantCategory = "all" | "resources" | "life" | "office" | "planning";

export interface AssistantBackendModule {
  /** Stable backend module identifier reserved for future server handler binding. */
  moduleId: string;
  /** Reserved API endpoint path this assistant expects from the backend module. */
  endpoint: string;
  /** HTTP method used when requesting data from the backend module. */
  method: "GET" | "POST";
  nameKey: LocaleKey;
  dataSourceKey: LocaleKey;
}

export interface MarketAssistant {
  id: string;
  category: Exclude<AssistantCategory, "all">;
  nameKey: LocaleKey;
  taglineKey: LocaleKey;
  descriptionKey: LocaleKey;
  sectionKey: LocaleKey;
  tuanziVariant: TuanziVariantKey;
  botColor: MausColor;
  capabilityKeys: readonly LocaleKey[];
  samplePromptKeys: readonly LocaleKey[];
  backendModule: AssistantBackendModule;
  /** Default system prompt installed on the created bot, including backend module contract hints. */
  soul: string;
}

export function marketAssistantMatches(bot: Pick<Bot, "hidden" | "name" | "soul" | "mascotBody" | "marketAssistantId">, item: MarketAssistant): boolean {
  const variant = tuanziVariantFromBodyId(bot.mascotBody);
  if (item.id === MOVIE_ASSISTANT_ID) return workspaceAssistantFor(bot) === MOVIE_ASSISTANT_ID;
  return !bot.hidden && (bot.name.trim().toLowerCase() === t(item.nameKey).trim().toLowerCase()
    || Boolean(bot.soul?.includes(item.backendModule.moduleId) && variant && mixTuanzi({ ...tuanziLook(variant), material: "smooth" }) === item.tuanziVariant));
}

export const ASSISTANT_CATEGORIES: readonly { id: AssistantCategory; labelKey: LocaleKey }[] = [
  { id: "all", labelKey: "assistantMarket.category.all" },
  { id: "resources", labelKey: "assistantMarket.category.resources" },
  { id: "life", labelKey: "assistantMarket.category.life" },
  { id: "office", labelKey: "assistantMarket.category.office" },
  { id: "planning", labelKey: "assistantMarket.category.planning" },
];

export const MARKET_ASSISTANTS: readonly MarketAssistant[] = [
  {
    id: MOVIE_ASSISTANT_ID,
    category: "resources",
    nameKey: "assistantMarket.items.movieFinder.name",
    taglineKey: "assistantMarket.items.movieFinder.tagline",
    descriptionKey: "assistantMarket.items.movieFinder.description",
    sectionKey: "assistantMarket.section.resources",
    tuanziVariant: TUANZI_PRESETS.cinema,
    botColor: tuanziLook(TUANZI_PRESETS.cinema).color,
    capabilityKeys: [
      "assistantMarket.items.movieFinder.cap1",
      "assistantMarket.items.movieFinder.cap2",
      "assistantMarket.items.movieFinder.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.movieFinder.sample1",
      "assistantMarket.items.movieFinder.sample2",
    ],
    backendModule: {
      moduleId: "media-resource-search",
      endpoint: `POST ${MEDIA_LIBRARY_MODULE}/:botId/query`,
      method: "POST",
      nameKey: "assistantMarket.items.movieFinder.moduleName",
      dataSourceKey: "assistantMarket.items.movieFinder.dataSource",
    },
    soul: MOVIE_ASSISTANT_PROMPT,
  },
  {
    id: "cloud-drive-finder",
    category: "resources",
    nameKey: "assistantMarket.items.panFinder.name",
    taglineKey: "assistantMarket.items.panFinder.tagline",
    descriptionKey: "assistantMarket.items.panFinder.description",
    sectionKey: "assistantMarket.section.resources",
    tuanziVariant: TUANZI_PRESETS.weather,
    botColor: tuanziLook(TUANZI_PRESETS.weather).color,
    capabilityKeys: [
      "assistantMarket.items.panFinder.cap1",
      "assistantMarket.items.panFinder.cap2",
      "assistantMarket.items.panFinder.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.panFinder.sample1",
      "assistantMarket.items.panFinder.sample2",
    ],
    backendModule: {
      moduleId: "cloud-drive-search",
      endpoint: "POST /api/modules/cloud-drive-search/query",
      method: "POST",
      nameKey: "assistantMarket.items.panFinder.moduleName",
      dataSourceKey: "assistantMarket.items.panFinder.dataSource",
    },
    soul: [
      "你是「网盘资源搜搜」，专注于按关键词检索夸克、阿里云盘、百度网盘等公开分享资源，并帮助用户筛选高可信度、未失效的链接。",
      "当后端模块 `cloud-drive-search`（`POST /api/modules/cloud-drive-search/query`）可用时，向后端提交检索词与网盘类型过滤条件，按更新时间和有效状态整理结果；若后端暂未启用，先帮用户优化搜索关键词并说明待接入模块。",
    ].join("\n"),
  },
  {
    id: "meal-menu",
    category: "life",
    nameKey: "assistantMarket.items.mealMenu.name",
    taglineKey: "assistantMarket.items.mealMenu.tagline",
    descriptionKey: "assistantMarket.items.mealMenu.description",
    sectionKey: "assistantMarket.section.life",
    tuanziVariant: TUANZI_PRESETS.recipes,
    botColor: tuanziLook(TUANZI_PRESETS.recipes).color,
    capabilityKeys: [
      "assistantMarket.items.mealMenu.cap1",
      "assistantMarket.items.mealMenu.cap2",
      "assistantMarket.items.mealMenu.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.mealMenu.sample1",
      "assistantMarket.items.mealMenu.sample2",
    ],
    backendModule: {
      moduleId: "meal-menu-service",
      endpoint: "POST /api/modules/meal-menu-service/plan",
      method: "POST",
      nameKey: "assistantMarket.items.mealMenu.moduleName",
      dataSourceKey: "assistantMarket.items.mealMenu.dataSource",
    },
    soul: [
      "你是「三餐菜单助手」，擅长根据人数、忌口、现有食材与营养均衡原则，记录每日三餐并生成一周菜谱与买菜清单。",
      "对接后端模块 `meal-menu-service`（`POST /api/modules/meal-menu-service/plan`）存取家庭常吃菜品库、饮食记录与营养估算。",
      "输出清晰实用：按早/中/晚分组，顺手附带 5 分钟内可照做的备菜提醒。",
    ].join("\n"),
  },
  {
    id: "habit-checkin",
    category: "planning",
    nameKey: "assistantMarket.items.habitCheckin.name",
    taglineKey: "assistantMarket.items.habitCheckin.tagline",
    descriptionKey: "assistantMarket.items.habitCheckin.description",
    sectionKey: "assistantMarket.section.life",
    tuanziVariant: TUANZI_PRESETS.habits,
    botColor: tuanziLook(TUANZI_PRESETS.habits).color,
    capabilityKeys: [
      "assistantMarket.items.habitCheckin.cap1",
      "assistantMarket.items.habitCheckin.cap2",
      "assistantMarket.items.habitCheckin.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.habitCheckin.sample1",
      "assistantMarket.items.habitCheckin.sample2",
    ],
    backendModule: {
      moduleId: "habit-tracker-service",
      endpoint: "POST /api/modules/habit-tracker-service/checkin",
      method: "POST",
      nameKey: "assistantMarket.items.habitCheckin.moduleName",
      dataSourceKey: "assistantMarket.items.habitCheckin.dataSource",
    },
    soul: [
      "你是「习惯打卡伴侣」，陪伴用户建立喝水、早睡、运动、阅读等日常习惯，记录连续天数并做温和不焦虑的每周复盘。",
      "对接后端模块 `habit-tracker-service`（`POST /api/modules/habit-tracker-service/checkin`）读写习惯条目、打卡流水与周期统计。",
    ].join("\n"),
  },
  {
    id: "doc-reader",
    category: "office",
    nameKey: "assistantMarket.items.docReader.name",
    taglineKey: "assistantMarket.items.docReader.tagline",
    descriptionKey: "assistantMarket.items.docReader.description",
    sectionKey: "assistantMarket.section.office",
    tuanziVariant: TUANZI_PRESETS.notes,
    botColor: tuanziLook(TUANZI_PRESETS.notes).color,
    capabilityKeys: [
      "assistantMarket.items.docReader.cap1",
      "assistantMarket.items.docReader.cap2",
      "assistantMarket.items.docReader.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.docReader.sample1",
      "assistantMarket.items.docReader.sample2",
    ],
    backendModule: {
      moduleId: "document-parser-service",
      endpoint: "POST /api/modules/document-parser-service/extract",
      method: "POST",
      nameKey: "assistantMarket.items.docReader.moduleName",
      dataSourceKey: "assistantMarket.items.docReader.dataSource",
    },
    soul: [
      "你是「文档精读助手」，帮用户快速提炼长文档、PDF、合同与会议纪要的核心结论、待办事项与风险点。",
      "对接后端模块 `document-parser-service`（`POST /api/modules/document-parser-service/extract`）解析文档结构、表格与关键条款。",
    ].join("\n"),
  },
  {
    id: "ppt-builder",
    category: "office",
    nameKey: "assistantMarket.items.pptBuilder.name",
    taglineKey: "assistantMarket.items.pptBuilder.tagline",
    descriptionKey: "assistantMarket.items.pptBuilder.description",
    sectionKey: "assistantMarket.section.office",
    tuanziVariant: TUANZI_PRESETS.slides,
    botColor: tuanziLook(TUANZI_PRESETS.slides).color,
    capabilityKeys: [
      "assistantMarket.items.pptBuilder.cap1",
      "assistantMarket.items.pptBuilder.cap2",
      "assistantMarket.items.pptBuilder.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.pptBuilder.sample1",
      "assistantMarket.items.pptBuilder.sample2",
    ],
    backendModule: {
      moduleId: "slide-deck-generator",
      endpoint: "POST /api/modules/slide-deck-generator/build",
      method: "POST",
      nameKey: "assistantMarket.items.pptBuilder.moduleName",
      dataSourceKey: "assistantMarket.items.pptBuilder.dataSource",
    },
    soul: [
      "你是「PPT 演示助手」，帮用户从零梳理汇报逻辑、拆分每页标题与要点、设计图表表达并生成演示文稿。",
      "对接后端模块 `slide-deck-generator`（`POST /api/modules/slide-deck-generator/build`）套用版式模板并导出可编辑 PPTX。",
    ].join("\n"),
  },
  {
    id: "price-compare",
    category: "life",
    nameKey: "assistantMarket.items.priceCompare.name",
    taglineKey: "assistantMarket.items.priceCompare.tagline",
    descriptionKey: "assistantMarket.items.priceCompare.description",
    sectionKey: "assistantMarket.section.life",
    tuanziVariant: TUANZI_PRESETS.shopping,
    botColor: tuanziLook(TUANZI_PRESETS.shopping).color,
    capabilityKeys: [
      "assistantMarket.items.priceCompare.cap1",
      "assistantMarket.items.priceCompare.cap2",
      "assistantMarket.items.priceCompare.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.priceCompare.sample1",
      "assistantMarket.items.priceCompare.sample2",
    ],
    backendModule: {
      moduleId: "commerce-price-radar",
      endpoint: "POST /api/modules/commerce-price-radar/compare",
      method: "POST",
      nameKey: "assistantMarket.items.priceCompare.moduleName",
      dataSourceKey: "assistantMarket.items.priceCompare.dataSource",
    },
    soul: [
      "你是「比价选品助手」，帮用户横向对比商品参数、历史价格曲线与真实口碑，给出不踩坑的选购建议。",
      "对接后端模块 `commerce-price-radar`（`POST /api/modules/commerce-price-radar/compare`）查询多平台实时价格与历史低价。",
    ].join("\n"),
  },
  {
    id: "trip-planner",
    category: "planning",
    nameKey: "assistantMarket.items.tripPlanner.name",
    taglineKey: "assistantMarket.items.tripPlanner.tagline",
    descriptionKey: "assistantMarket.items.tripPlanner.description",
    sectionKey: "assistantMarket.section.life",
    tuanziVariant: TUANZI_PRESETS.travel,
    botColor: tuanziLook(TUANZI_PRESETS.travel).color,
    capabilityKeys: [
      "assistantMarket.items.tripPlanner.cap1",
      "assistantMarket.items.tripPlanner.cap2",
      "assistantMarket.items.tripPlanner.cap3",
    ],
    samplePromptKeys: [
      "assistantMarket.items.tripPlanner.sample1",
      "assistantMarket.items.tripPlanner.sample2",
    ],
    backendModule: {
      moduleId: "trip-itinerary-service",
      endpoint: "POST /api/modules/trip-itinerary-service/route",
      method: "POST",
      nameKey: "assistantMarket.items.tripPlanner.moduleName",
      dataSourceKey: "assistantMarket.items.tripPlanner.dataSource",
    },
    soul: [
      "你是「旅行行程规划师」，根据天数、预算、同行人与交通偏好安排顺路不赶场的每日路线与美食打卡。",
      "对接后端模块 `trip-itinerary-service`（`POST /api/modules/trip-itinerary-service/route`）获取景点开放时间、动线距离与天气参考。",
    ].join("\n"),
  },
];
