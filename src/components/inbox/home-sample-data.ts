import { TUANZI_PRESETS, tuanziBodyId, tuanziLook } from "../../../shared/tuanzi-bodies";
import type { HomeWeather, WeatherCity } from "@/lib/home-weather";
import { t } from "@/lib/i18n";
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
  return {
    id: 1816670,
    name: t("home.sample.city"),
    latitude: 39.9042,
    longitude: 116.4074,
    country: t("home.sample.country"),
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
  const nextMorning = new Date(now);
  nextMorning.setHours(8, 0, 0, 0);
  if (nextMorning.getTime() <= now) nextMorning.setDate(nextMorning.getDate() + 1);
  const sundayEvening = new Date(nextMorning.getTime() + 10.5 * 3_600_000);
  return [
    {
      id: "sample-briefing",
      name: t("home.sample.briefing"),
      botName: t("home.sample.domi"),
      at: nextMorning.getTime(),
    },
    {
      id: "sample-meals",
      name: t("home.sample.shopping"),
      botName: t("home.sample.menu"),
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
  return [
    {
      id: "long-season",
      title: t("home.sample.season.title"),
      search: t("home.sample.season.search"),
      progress: t("home.sample.season.progress"),
      percent: 68,
      artwork: AUTUMN_MOVIE_ART,
    },
    {
      id: "interstellar",
      title: t("home.sample.space.title"),
      search: t("home.sample.space.search"),
      progress: t("home.sample.space.progress"),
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
  return [
    {
      id: "habit-checkin",
      assistantId: "habit-checkin",
      name: t("home.sample.habits.name"),
      role: t("home.sample.habits.role"),
      color: tuanziLook(TUANZI_PRESETS.habits).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.habits),
      badge: t("home.sample.habits.streak"),
      headline: t("home.sample.habits.percent"),
      summary: t("home.sample.habits.summary"),
      ring: { value: "3/4", percent: 75 },
      chips: [t("home.sample.habits.water"), t("home.sample.habits.walk"), t("home.sample.habits.read")],
      footerLeft: t("home.sample.habits.footer"),
    },
    {
      id: "meal-menu",
      assistantId: "meal-menu",
      name: t("home.sample.menu"),
      role: t("home.sample.menu.role"),
      color: tuanziLook(TUANZI_PRESETS.recipes).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.recipes),
      headline: t("home.sample.menu.title"),
      summary: t("home.sample.menu.summary"),
      rows: [[t("home.sample.menu.morning"), t("home.sample.menu.breakfast")], [t("home.sample.menu.noon"), t("home.sample.menu.lunch")], [t("home.sample.menu.evening"), t("home.sample.menu.dinner")]],
      footerLeft: t("home.sample.menu.summary"),
    },
    {
      id: "ppt-builder",
      assistantId: "ppt-builder",
      name: t("home.sample.slides.name"),
      role: t("home.sample.slides.role"),
      color: tuanziLook(TUANZI_PRESETS.slides).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.slides),
      headline: t("home.sample.slides.title"),
      summary: t("home.sample.slides.summary"),
      footerLeft: t("home.sample.slides.footer"),
    },
    {
      id: "cloud-drive-finder",
      assistantId: "cloud-drive-finder",
      name: t("home.sample.links.name"),
      role: t("home.sample.links.role"),
      color: tuanziLook(TUANZI_PRESETS.weather).color,
      mascotBody: tuanziBodyId(TUANZI_PRESETS.weather),
      headline: t("home.sample.links.title"),
      summary: t("home.sample.links.summary"),
      footerLeft: t("home.sample.links.footer"),
    },
  ];
}
