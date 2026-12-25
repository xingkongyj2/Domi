import type { ReactNode } from "react";

import { useAssistantBackdropForBot } from "@/lib/assistant-backdrop";
import { ASSISTANT_CATEGORIES, MARKET_ASSISTANTS, marketAssistantMatches } from "@/lib/assistant-market";
import { brandStatus, productName } from "@/lib/brand";
import { DEFAULT_BOT_NAME } from "@/lib/default-bot";
import { t } from "@/lib/i18n";
import { firstSentence } from "@/lib/soul";
import type { Bot } from "@/state/store";
import { AssistantHomeBackdrop } from "./AssistantHomeBackdrop";
import { BotAvatar } from "./Avatar";
import { ConversationScene } from "./ConversationScene";
import { HomeRecentSessions } from "./HomeRecentSessions";

export function isTianshuHomeBot(bot: Pick<Bot, "defaultBot" | "chiefOfStaff" | "name">): boolean {
  return Boolean(bot.defaultBot || bot.chiefOfStaff || bot.name.trim() === DEFAULT_BOT_NAME);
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
  const tianshu = isTianshuHomeBot(bot);
  const backdropStyle = useAssistantBackdropForBot(tianshu);

  const customBrand = tianshu && brandStatus().source === "file";
  const section = bot.section?.trim();
  const title = bot.title?.trim();
  const assistant = tianshu ? undefined : MARKET_ASSISTANTS.find((item) => marketAssistantMatches(bot, item));
  const category = ASSISTANT_CATEGORIES.find((item) => item.id === assistant?.category);
  const subtitle = tianshu ? t("chat.chiefOfStaff")
    : category ? t(category.labelKey) : section || title || t("home.assistant.roleFallback");
  const role = section && title && section !== title
    ? `${section} · ${title}`
    : title || section || t("home.assistant.roleFallback");
  const caption = tianshu ? null : botHomeSummary(bot, [role]);
  const plush = backdropStyle === (tianshu ? "horizon" : "contours");
  const name = customBrand ? productName() : bot.name;

  return (
    <div
      data-home-stage={tianshu ? "tianshu" : ""}
      className="conversation-start"
      data-plush={plush ? (tianshu ? "mochi" : "assistant") : undefined}
    >
      {!plush && <AssistantHomeBackdrop style={backdropStyle} />}
      <div className="conversation-viewport">
        <div className="conversation-content mx-auto w-full max-w-[580px] shrink-0">
          <div className="conversation-heading">
            {plush
              ? <ConversationScene key={bot.id} scene={tianshu ? "horizon" : "contours"} bot={bot} onOpen={onOpenProfile} />
              : <BotAvatar bot={bot} size={64} state="idle" animated trackPointer={false} />}
            <button type="button" data-home-avatar="" onClick={onOpenProfile}
              title={tianshu ? name : [role, caption].filter(Boolean).join(" · ")}
              aria-label={t("chat.openProfileAria", { name: bot.name })}
              className="conversation-title">
              <h1 dir="auto">{tianshu && plush ? t("home.greeting", { name }) : name}</h1>
              <span data-home-subtitle="" dir="auto">{subtitle}</span>
            </button>
          </div>
          <div data-home-composer={tianshu ? "tianshu" : ""} className="relative z-[1] w-full text-start">
            {composer}
          </div>
          {tianshu && <HomeRecentSessions excludeBotId={bot.id} />}
        </div>
      </div>
    </div>
  );
}
