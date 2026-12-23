import { useRef, type CSSProperties, type ReactNode } from "react";

import { useAssistantBackdropForBot } from "@/lib/assistant-backdrop";
import { MARKET_ASSISTANTS, marketAssistantMatches } from "@/lib/assistant-market";
import { brandStatus, productName } from "@/lib/brand";
import { DEFAULT_BOT_NAME } from "@/lib/default-bot";
import { appendComposerDraft } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import { firstSentence } from "@/lib/soul";
import type { Bot } from "@/state/store";
import { mascotBodyColorSchema } from "../../shared/bot-avatar";
import { tuanziVariantFromBodyId } from "../../shared/tuanzi-bodies";
import { AssistantHomeBackdrop } from "./AssistantHomeBackdrop";
import { BotAvatar } from "./Avatar";
import { ConversationScene, GreetingRays, plushForBot } from "./ConversationScene";
import { HomeRecentSessions } from "./HomeRecentSessions";
import { mascotStyle, tuanziStyleForColor } from "./tuanzi/mascots";

export function isTianshuHomeBot(bot: Pick<Bot, "defaultBot" | "chiefOfStaff" | "name">): boolean {
  return Boolean(bot.defaultBot || bot.chiefOfStaff || bot.name.trim() === DEFAULT_BOT_NAME);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hexToHsl(hex: string): [number, number, number] {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255;
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255;
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    hue < 60 ? [c, x, 0]
      : hue < 120 ? [x, c, 0]
        : hue < 180 ? [0, c, x]
          : hue < 240 ? [0, x, c]
            : hue < 300 ? [x, 0, c]
              : [c, 0, x];
  const ch = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, "0");
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

function hueDistance(a: number, b: number): number {
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}

function silkPairFromHue(baseHex: string, companionHex?: string): { primary: string; secondary: string } {
  const [h, s, l] = hexToHsl(baseHex);
  const primary = hslToHex(h, clamp(s, 0.42, 0.82), clamp(l, 0.52, 0.66));

  if (companionHex && /^#[0-9a-f]{6}$/i.test(companionHex)) {
    const [ch, cs, cl] = hexToHsl(companionHex);
    if (cs >= 0.2 && hueDistance(h, ch) <= 48) {
      const secondary = hslToHex(ch, clamp(cs * 0.86, 0.4, 0.78), clamp(cl, 0.62, 0.76));
      if (secondary.toLowerCase() !== primary.toLowerCase()) return { primary, secondary };
    }
  }

  return {
    primary,
    secondary: hslToHex(h + 24, clamp(s * 0.82, 0.38, 0.74), clamp(l + 0.09, 0.62, 0.76)),
  };
}

export function mascotHomePalette(bot: Pick<Bot, "mascotBody" | "mascotBodyColor" | "color">): {
  primary: string;
  secondary: string;
} {
  const bodyId = bot.mascotBody ?? undefined;
  const custom = mascotBodyColorSchema.safeParse(bot.mascotBodyColor).data;

  const variant = tuanziVariantFromBodyId(bodyId);
  const style = variant ? mascotStyle(variant) : tuanziStyleForColor(bot.color, custom);
  const [, s, l] = hexToHsl(style.body);

  if (l < 0.14) {
    const accent = style.accent || "#22b573";
    const [ah, as, al] = hexToHsl(accent);
    return {
      primary: hslToHex(ah, clamp(as * 0.24, 0.1, 0.2), 0.46),
      secondary: hslToHex(ah, clamp(as, 0.52, 0.8), clamp(al + 0.06, 0.54, 0.68)),
    };
  }

  if (l > 0.9 || s < 0.14) {
    const warmBase = style.shade && hexToHsl(style.shade)[1] >= 0.14 ? style.shade : "#dfd2c0";
    const [wh, ws] = hexToHsl(warmBase);
    const primary = hslToHex(wh, clamp(ws + 0.14, 0.34, 0.52), 0.68);
    const companion = style.blush ?? style.accent ?? "#e8c4b4";
    const [ch, cs, cl] = hexToHsl(companion);
    return {
      primary,
      secondary: hslToHex(ch, clamp(cs * 0.8, 0.44, 0.72), clamp(cl, 0.66, 0.78)),
    };
  }

  return silkPairFromHue(style.body, style.blush);
}

function cleanSummaryLine(line: string): string {
  return line
    .trim()
    .replace(/^#{1,6}\s+/, "")
    .replace(/^(?:[-*•]|\d+[.)])\s+/, "")
    .replace(/[*_`]+/g, "")
    .trim();
}

export function botHomeSummary(
  bot: Pick<Bot, "name" | "title" | "description" | "soul">,
  excluded: readonly string[] = [],
): string | null {
  const skip = new Set(
    [bot.name, bot.title, ...excluded].map((value) => value?.trim()).filter(Boolean),
  );
  const direct = bot.description?.trim() ?? "";
  if (direct && !skip.has(direct)) return direct;

  const soul = bot.soul?.trim() ?? "";
  if (!soul) return null;

  const rawLines = soul.split(/\r?\n/).map((line) => line.trim()).filter((line) => Boolean(line) && !/^[-*_]{3,}$/.test(line));
  const bodyLine = rawLines.find((line) => !/^#{1,6}\s+/.test(line)) ?? rawLines[0];
  if (!bodyLine) return null;
  const cleaned = firstSentence(cleanSummaryLine(bodyLine), 120);
  return cleaned && !skip.has(cleaned) ? cleaned : null;
}

export function ChatHomeStage({
  bot,
  composer,
  onOpenProfile,
}: {
  bot: Bot;
  composer: ReactNode;
  onOpenProfile: () => void;
}) {
  const composerRef = useRef<HTMLDivElement>(null);
  const tianshu = isTianshuHomeBot(bot);
  const backdropStyle = useAssistantBackdropForBot(tianshu);

  const customBrand = tianshu && brandStatus().source === "file";
  const section = bot.section?.trim();
  const title = bot.title?.trim();
  const role = section && title && section !== title
    ? `${section} · ${title}`
    : title || section || t("home.assistant.roleFallback");
  const caption = tianshu ? null : botHomeSummary(bot, [role]);
  const plush = backdropStyle === (tianshu ? "horizon" : "contours");
  const shape = tianshu ? "mochi" : plushForBot(bot);
  const palette = plush && !tianshu && bot.mascotBodyColor ? mascotHomePalette(bot) : undefined;
  const name = customBrand ? productName() : bot.name;
  const assistant = tianshu ? undefined : MARKET_ASSISTANTS.find((item) =>
    bot.marketAssistantId ? item.id === bot.marketAssistantId : marketAssistantMatches(bot, item),
  );

  const insertPrompt = (prompt: string) => {
    const input = composerRef.current?.querySelector("textarea");
    if (!input || input.disabled) return;
    appendComposerDraft(`bot:${bot.id}:${bot.threadId}`, prompt);
    input.focus();
  };
  return (
    <div
      data-home-stage={tianshu ? "tianshu" : ""}
      className="conversation-start"
      data-plush={plush ? shape : undefined}
      style={palette && { "--assistant-tint": palette.primary, "--assistant-glow": palette.secondary } as CSSProperties}
    >
      {plush
        ? <ConversationScene key={bot.threadId} scene={tianshu ? "horizon" : "contours"} shape={shape} />
        : <AssistantHomeBackdrop style={backdropStyle} />}
      <div className="conversation-viewport">
        <div className="m-auto flex w-full max-w-[580px] shrink-0 flex-col items-center text-center">
          <button
            type="button"
            data-home-avatar=""
            onClick={onOpenProfile}
            title={t("chat.openProfileAria", { name: bot.name })}
            aria-label={t("chat.openProfileAria", { name: bot.name })}
            className="relative flex max-w-full items-center gap-2 rounded-xl px-7 py-1 hover:bg-ink/[0.05] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
          >
            {(!plush || bot.avatarUrl) && <BotAvatar bot={bot} size={36} state="idle" motion="none" />}
            <h1 dir="auto" className="min-w-0 truncate text-[20px] font-semibold leading-[30px] tracking-[-0.01em] text-ink">
              {tianshu && plush ? t("home.greeting", { name }) : name}
            </h1>
            {plush && <GreetingRays />}
          </button>
          {!tianshu && <div dir="auto" title={caption ?? role} data-home-subtitle="" className="mt-1 max-w-full truncate px-4 text-[13px] leading-5 text-ink-secondary">
            {role}
          </div>}
          <div ref={composerRef} data-home-composer={tianshu ? "tianshu" : ""} className="relative z-[1] mt-6 w-full text-start">
            {composer}
          </div>
          {assistant && <div className="mt-4 flex max-w-full flex-wrap justify-center gap-2">
            {assistant.samplePromptKeys.map((key) => (
              <button key={key} type="button" data-sample-prompt="" title={t(key)}
                className="home-recent-pill h-8 max-w-[240px] truncate rounded-full px-3 text-[13px] text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-focus touch:h-11"
                onClick={() => insertPrompt(t(key))}>
                {t(key)}
              </button>
            ))}
          </div>}
          {tianshu && <HomeRecentSessions excludeBotId={bot.id} />}
        </div>
      </div>
    </div>
  );
}
