import { TUANZI_PRESETS, tuanziBodyId, tuanziLook } from "../../../shared/tuanzi-bodies";
import type { HomeWeather, WeatherCity } from "@/lib/home-weather";
import { activeLocale } from "@/lib/i18n";
import type { BotBodyId } from "../../../shared/bot-body";
import type { MausColor } from "../../../shared/wire";

const SAMPLE_PREF_KEY = "domi-home-sample-preview";

export function readHomeSampleEnabled(): boolean {
  try {
    return localStorage.getItem(SAMPLE_PREF_KEY) !== "0";
  } catch {
    return true;
  }
}

export function saveHomeSampleEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SAMPLE_PREF_KEY, enabled ? "1" : "0");
  } catch {
    // Storage can be disabled in a restricted browser profile.
  }
}

function isoDateOffset(now: number, offsetDays: number): string {
  const d = new Date(now + offsetDays * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function sampleWeatherCity(): WeatherCity {
  const zh = activeLocale() !== "en";
  return {
    id: 1816670,
    name: zh ? "北京" : "Beijing",
    latitude: 39.9042,
    longitude: 116.4074,
    country: zh ? "中国" : "China",
  };
}

export function sampleHomeWeather(now: number): HomeWeather {
  const hour = new Date(now).getHours();
  const night = hour >= 19 || hour < 6;
  const today = isoDateOffset(now, 0);
  return {
    today,
    current: { temperature: night ? 11 : 18, code: 0, night },
    days: [
      { date: today, code: 0, low: 10, high: 20 },
      { date: isoDateOffset(now, 1), code: 0, low: 11, high: 21 },
      { date: isoDateOffset(now, 2), code: 3, low: 8, high: 16 },
      { date: isoDateOffset(now, 3), code: 63, low: 7, high: 13 },
      { date: isoDateOffset(now, 4), code: 73, low: -5, high: 1 },
      { date: isoDateOffset(now, 5), code: 95, low: 6, high: 12 },
    ],
  };
}

export interface SampleAutomation {
  id: string;
  name: string;
  botName: string;
  at: number;
}

export function sampleUpcomingAutomations(now: number): SampleAutomation[] {
  const zh = activeLocale() !== "en";
  const nextMorning = new Date(now);
  nextMorning.setHours(8, 0, 0, 0);
  if (nextMorning.getTime() <= now) nextMorning.setDate(nextMorning.getDate() + 1);
  const sundayEvening = new Date(nextMorning.getTime() + 10.5 * 3_600_000);
  return [
    {
      id: "sample-briefing",
      name: zh ? "早间简报与日程提醒" : "Morning briefing & weather",
      botName: zh ? "多米" : "Domi",
      at: nextMorning.getTime(),
    },
    {
      id: "sample-meals",
      name: zh ? "下周三餐与采买清单" : "Weekly meal prep list",
      botName: zh ? "三餐菜单" : "Meal menu",
      at: sundayEvening.getTime(),
    },
  ];
}

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, " ").trim())}`;
}

const AUTUMN_MOVIE_ART = svgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#221811"/>
        <stop offset="44%" stop-color="#53351d"/>
        <stop offset="78%" stop-color="#b46b29"/>
        <stop offset="100%" stop-color="#e19d47"/>
      </linearGradient>
      <radialGradient id="sun" cx="76%" cy="38%" r="42%">
        <stop offset="0%" stop-color="#fef08a" stop-opacity="0.9"/>
        <stop offset="36%" stop-color="#f59e0b" stop-opacity="0.48"/>
        <stop offset="100%" stop-color="#451a03" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="640" height="360" fill="url(#sky)"/>
    <circle cx="486" cy="136" r="158" fill="url(#sun)"/>
    <path d="M0 262 Q190 218 390 246 T640 230 L640 360 L0 360 Z" fill="#2c1d11" opacity="0.74"/>
    <path d="M0 296 Q230 264 440 286 T640 272 L640 360 L0 360 Z" fill="#18110c" opacity="0.88"/>
    <circle cx="526" cy="100" r="28" fill="#fde68a" opacity="0.16"/>
    <circle cx="408" cy="192" r="18" fill="#fbbf24" opacity="0.15"/>
    <circle cx="566" cy="182" r="34" fill="#fed7aa" opacity="0.12"/>
  </svg>
`);

const COSMOS_MOVIE_ART = svgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#0b1020"/>
        <stop offset="52%" stop-color="#172542"/>
        <stop offset="100%" stop-color="#090d18"/>
      </linearGradient>
      <radialGradient id="ring" cx="72%" cy="46%" r="46%">
        <stop offset="0%" stop-color="#fff7ed" stop-opacity="0.95"/>
        <stop offset="22%" stop-color="#fdba74" stop-opacity="0.65"/>
        <stop offset="50%" stop-color="#38bdf8" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#0b1020" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="640" height="360" fill="url(#bg)"/>
    <ellipse cx="458" cy="166" rx="205" ry="40" transform="rotate(-12 458 166)" fill="url(#ring)"/>
    <circle cx="458" cy="166" r="56" fill="#070a14"/>
    <circle cx="458" cy="166" r="57.5" fill="none" stroke="#fed7aa" stroke-opacity="0.65" stroke-width="2.2"/>
    <ellipse cx="458" cy="166" rx="146" ry="20" transform="rotate(-12 458 166)" fill="none" stroke="#ffedd5" stroke-opacity="0.52" stroke-width="2.6"/>
    <circle cx="130" cy="64" r="1.6" fill="#fff" opacity="0.65"/>
    <circle cx="260" cy="96" r="1.3" fill="#fff" opacity="0.5"/>
    <circle cx="556" cy="54" r="1.8" fill="#fff" opacity="0.72"/>
    <circle cx="332" cy="44" r="1.4" fill="#bae6fd" opacity="0.55"/>
  </svg>
`);

export interface SampleMovie {
  id: string;
  title: string;
  search: string;
  progress: string;
  percent: number;
  artwork: string;
}

export function sampleMovies(): SampleMovie[] {
  const zh = activeLocale() !== "en";
  return [
    {
      id: "long-season",
      title: zh ? "漫长的季节" : "The Long Season",
      search: zh ? "漫长的季节 4K" : "The Long Season 4K",
      progress: zh ? "第 6 集 · 已看 38 分钟" : "Episode 6 · 38 min watched",
      percent: 68,
      artwork: AUTUMN_MOVIE_ART,
    },
    {
      id: "interstellar",
      title: zh ? "星际穿越" : "Interstellar",
      search: zh ? "诺兰 高分科幻" : "Nolan sci-fi",
      progress: zh ? "01:42:10 · 剩余 47 分钟" : "01:42:10 · 47 min left",
      percent: 62,
      artwork: COSMOS_MOVIE_ART,
    },
  ];
}

export interface SampleAssistantSummary {
  id: string;
  assistantId: string;
  name: string;
  role: string;
  color: MausColor;
  mascotBody: BotBodyId;
  badge?: string;
  headline: string;
  summary: string;
  rows?: readonly [string, string][];
  chips?: readonly string[];
  ring?: { value: string; percent: number };
  footerLeft: string;
}

export function sampleAssistantSummaries(): SampleAssistantSummary[] {
  const zh = activeLocale() !== "en";
  return [
    {
      id: "habit-checkin",
      assistantId: "habit-checkin",
      name: zh ? "习惯打卡" : "Habit check-in",
      role: zh ? "阶段小结" : "Daily digest",
      color: tuanziLook(TUANZI_PRESETS.habits).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.habits),
      badge: zh ? "连续 14 天" : "14-day streak",
      headline: zh ? "本周完成率 92%" : "92% completed this week",
      summary: zh ? "今天还差「睡前阅读 20 分钟」即可达成满勤。" : "One item left today: 20 min reading before sleep.",
      ring: { value: "3/4", percent: 75 },
      chips: zh ? ["✓ 喝水 2L", "✓ 晚间散步", "○ 睡前阅读"] : ["✓ Water 2L", "✓ Evening walk", "○ Reading"],
      footerLeft: zh ? "今日 3 / 4 项已完成" : "3 of 4 habits done today",
    },
    {
      id: "meal-menu",
      assistantId: "meal-menu",
      name: zh ? "三餐菜单" : "Meal menu",
      role: zh ? "今日总结" : "Today's meals",
      color: tuanziLook(TUANZI_PRESETS.recipes).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.recipes),
      headline: zh ? "今日三餐已归档" : "All three meals logged",
      summary: zh ? "营养均衡 · 约 1,680 kcal" : "Balanced · ~1,680 kcal",
      rows: zh
        ? [["早", "燕麦拿铁 + 水煮蛋"], ["午", "照烧鸡腿饭 · 少油"], ["晚", "番茄牛腩 + 清炒时蔬"]]
        : [["AM", "Oat latte & boiled egg"], ["PM", "Teriyaki chicken bowl"], ["Eve", "Tomato beef & greens"]],
      footerLeft: zh ? "营养均衡 · 约 1,680 kcal" : "Balanced · ~1,680 kcal",
    },
    {
      id: "ppt-builder",
      assistantId: "ppt-builder",
      name: zh ? "文档与 PPT" : "Docs & slides",
      role: zh ? "最近产出" : "Recent output",
      color: tuanziLook(TUANZI_PRESETS.slides).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.slides),
      headline: zh ? "Q4 产品复盘演示稿（12 页）" : "Q4 product review deck (12 slides)",
      summary: zh ? "已提炼 3 个核心增长结论与下季度路线图，图表页样式已对齐极简暖白主题。" : "Distilled 3 key growth insights and next-quarter roadmap with clean slide layouts.",
      footerLeft: zh ? "大纲与成稿就绪" : "Outline & draft ready",
    },
    {
      id: "cloud-drive-finder",
      assistantId: "cloud-drive-finder",
      name: zh ? "资源雷达" : "Resource finder",
      role: zh ? "最近整理" : "Latest collection",
      color: tuanziLook(TUANZI_PRESETS.weather).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.weather),
      headline: zh ? "极简设计参考与字体合集" : "Minimal UI & font collection",
      summary: zh ? "汇总了 6 套开源无衬线字体与 14 组 Bento 排版灵感，已去重保存。" : "Collected 6 open-source sans fonts and 14 Bento layout references, deduplicated.",
      footerLeft: zh ? "共 20 条有效链接" : "20 verified links",
    },
  ];
}
