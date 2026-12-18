import { useEffect, useState } from "react";
import { ArrowUpRight, Clapperboard, Play, RefreshCw } from "lucide-react";
import { widgetActions, widgetString, type WidgetRoot } from "../../../shared/widget";
import type { InboxRow } from "../../../shared/inbox";
import { openExternalLink } from "@/lib/app-links";
import { MARKET_ASSISTANTS, marketAssistantMatches } from "@/lib/assistant-market";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { localizedTaskTitle } from "@/lib/task-title";
import { closeInbox } from "@/state/inbox";
import { api, visibleMessages, type Bot, type Message } from "@/state/store";
import { useStoreRef } from "@/state/store-ref";
import { BotAvatar } from "../Avatar";
import { selectBotChat } from "../sidebar-bot-chats";
import { threadRecency } from "../SidebarThreadRow";
import type { AttentionThread } from "../SidebarBotActivity";
import { widgetActionUrl } from "../widget/WidgetControls";
import { HOME_CARD, HOME_CARD_INTERACTIVE, HOME_CARD_LINK, HOME_CARD_TITLE, homeCardDelay, onHomeCardSpotlight } from "./home-card";
import { sampleAssistantSummaries, sampleMovies, type SampleAssistantSummary } from "./home-sample-data";
import { threadStatus } from "./thread-filter";

const movieAssistant = MARKET_ASSISTANTS.find((item) => item.id === "movie-finder")!;
type AssistantThread = Extract<AttentionThread, { kind: "bot" }>;
type MessagePage = Pick<Bot, "messages" | "activeLeafId">;

function useRecentMessages(bot: Bot, entry: AssistantThread | undefined): readonly Message[] | undefined {
  const threadId = entry?.task.threadId ?? bot.threadId;
  const revision = entry ? threadRecency(entry.task) : undefined;
  const cached = bot.threadId === threadId && !bot.awaitingThreadSnapshot && bot.messages?.length ? bot : undefined;
  const needsPage = !cached;
  const [loaded, setLoaded] = useState<{ threadId: string; page: MessagePage }>();
  useEffect(() => {
    if (!needsPage || !threadId) return;
    const controller = new AbortController();
    void api<MessagePage>(`/api/threads/${encodeURIComponent(threadId)}/messages?limit=40`, {
      signal: controller.signal, timeoutMs: 8_000, background: true,
    }).then((page) => {
      if (!controller.signal.aborted) setLoaded({ threadId, page });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [threadId, revision, needsPage]);
  const page = cached ?? (loaded?.threadId === threadId ? loaded.page : undefined);
  return page?.messages ? visibleMessages(page) : undefined;
}

function plainLine(text: string | undefined): string | undefined {
  const line = text?.replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, "")
    .replace(/!\[[^\]]*\]\([^\n]*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^\n]*?\)/g, "$1")
    .split(/\r?\n/)
    .map((one) => one.replace(/^\s*(?:#{1,6}\s+|>\s*|[-*]\s+)/, "").replace(/\*\*|__/g, "").trim())
    .find((one) => one && !/^[-*_=`]+$/.test(one));
  return line && line.length > 220 ? `${line.slice(0, 219)}…` : line;
}

function messageSummary(message: Message): string | undefined {
  if (message.role !== "bot") return;
  if (message.kind === "text") return plainLine(message.text);
  if (message.kind === "digest") return plainLine(message.digest?.reply);
  if (message.kind === "widget" && message.widget) {
    return widgetString(message.widget.root, "caption") || widgetString(message.widget.root, "title");
  }
}

function latestSummary(messages: readonly Message[] | undefined): string | undefined {
  if (!messages) return;
  for (let index = messages.length - 1; index >= 0; index--) {
    const summary = messageSummary(messages[index]!);
    if (summary) return summary;
  }
}

function summaryColSpan(index: number, total: number): string {
  if (index === 0) return "@lg:col-span-6 @3xl:col-span-5 min-h-[238px]";
  const rest = total - 1;
  if (rest === 1) return "@lg:col-span-6 @3xl:col-span-12 min-h-[188px]";
  if (rest === 2) return "@lg:col-span-6 @3xl:col-span-6 min-h-[188px]";
  return "@lg:col-span-6 @3xl:col-span-4 min-h-[188px]";
}

function AssistantSummaryCard({
  bot,
  entry,
  row,
  featured,
  colClass,
  delayMs,
  onJump,
  onOpen,
}: {
  bot: Bot;
  entry: AssistantThread | undefined;
  row?: InboxRow;
  featured: boolean;
  colClass: string;
  delayMs: number;
  onJump: (entry: AssistantThread) => void;
  onOpen: (row: InboxRow) => void;
}) {
  const messages = useRecentMessages(bot, entry);
  const waiting = row?.tab === "needs-you" || (entry && threadStatus(entry.task) === "waiting");
  const reply = plainLine(row?.text)
    ?? (waiting && entry ? localizedTaskTitle(entry.task.title) : latestSummary(messages));
  if (!reply || (!row && !entry)) return null;
  const roleLabel = bot.title?.trim() || t("home.assistant.roleFallback");

  return (
    <button
      type="button"
      data-home-assistant={bot.id}
      data-home-waiting={waiting ? "true" : undefined}
      title={reply}
      style={homeCardDelay(delayMs)}
      onPointerMove={onHomeCardSpotlight}
      onClick={() => { if (row) onOpen(row); else if (entry) onJump(entry); }}
      className={cn(
        HOME_CARD,
        HOME_CARD_INTERACTIVE,
        "home-assistant-card group flex cursor-pointer flex-col justify-between gap-4 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        colClass,
      )}
    >
      <span className="flex w-full items-center gap-2.5">
        <BotAvatar bot={bot} state="happy" size={featured ? 32 : 28} motion="none" motionKey={0} animated={false} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium leading-5 text-ink" dir="auto">
            {bot.name}
          </span>
          <span className="block truncate text-[12px] leading-4 text-ink-tertiary" dir="auto">
            {roleLabel}
          </span>
        </span>
        {waiting && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-medium text-ink">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-warning" />
            {t("inbox.workbench.waiting")}
          </span>
        )}
        <ArrowUpRight size={16} aria-hidden="true" className="home-row-cue shrink-0 text-ink-tertiary group-hover:text-ink rtl:-scale-x-100" />
      </span>

      <span
        dir="auto"
        className={cn(
          "text-[13px] leading-5 text-ink-secondary",
          featured ? "line-clamp-4 text-[14px] leading-6 text-ink/90" : "line-clamp-3",
        )}
      >
        {reply}
      </span>

      <span className="flex w-full items-center justify-between gap-2 border-t border-hairline/60 pt-2.5 text-[12px] text-ink-tertiary">
        <span className="truncate">{t("assistantMarket.openChat")}</span>
        <ArrowUpRight size={14} aria-hidden="true" className="home-row-cue shrink-0 text-ink-secondary rtl:-scale-x-100" />
      </span>
    </button>
  );
}

function SampleAssistantCard({
  sample,
  featured,
  colClass,
  delayMs,
  onOpen,
}: {
  sample: SampleAssistantSummary;
  featured: boolean;
  colClass: string;
  delayMs: number;
  onOpen: () => void;
}) {
  const dashOffset = sample.ring ? Math.max(0, 100 - sample.ring.percent) : 0;
  return (
    <button
      type="button"
      data-home-sample-assistant={sample.id}
      data-home-sample="true"
      title={sample.headline}
      style={homeCardDelay(delayMs)}
      onPointerMove={onHomeCardSpotlight}
      onClick={onOpen}
      className={cn(
        HOME_CARD,
        HOME_CARD_INTERACTIVE,
        "home-assistant-card group flex cursor-pointer flex-col justify-between gap-3.5 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        colClass,
      )}
    >
      <span className="flex w-full items-center gap-2.5">
        <BotAvatar
          bot={{ name: sample.name, color: sample.color, mascotBody: sample.mascotBody }}
          state="happy"
          size={featured ? 32 : 28}
          motion="none"
          motionKey={0}
          animated={false}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium leading-5 text-ink" dir="auto">
            {sample.name}
          </span>
          <span className="block truncate text-[12px] leading-4 text-ink-tertiary" dir="auto">
            {sample.role}
          </span>
        </span>
        {sample.badge ? (
          <span className="shrink-0 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-medium text-success">
            {sample.badge}
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-ink/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-ink-tertiary">
            {t("home.sample.badge")}
          </span>
        )}
      </span>

      {sample.ring ? (
        <span className="flex w-full items-center gap-4">
          <span className="relative flex size-14 shrink-0 items-center justify-center">
            <svg viewBox="0 0 40 40" className="size-full -rotate-90" aria-hidden="true">
              <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" strokeWidth="3.5" className="text-ink/[0.08]" />
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="100"
                strokeDashoffset={dashOffset}
                className="text-success"
              />
            </svg>
            <span className="absolute text-[12px] font-semibold tabular-nums text-ink">{sample.ring.value}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-semibold text-ink">{sample.headline}</span>
            <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-5 text-ink-secondary">{sample.summary}</span>
          </span>
        </span>
      ) : sample.rows ? (
        <span className="flex w-full flex-col gap-1.5">
          {sample.rows.map(([slot, dish]) => (
            <span key={slot} className="flex items-center justify-between gap-2 text-[12.5px]">
              <span className="shrink-0 text-ink-tertiary">{slot}</span>
              <span className="min-w-0 truncate font-medium text-ink">{dish}</span>
            </span>
          ))}
        </span>
      ) : (
        <span className="min-w-0 w-full">
          <span className="block truncate text-[14px] font-semibold leading-5 text-ink">{sample.headline}</span>
          <span className="mt-1 line-clamp-2 block text-[12.5px] leading-5 text-ink-secondary">{sample.summary}</span>
        </span>
      )}

      {sample.chips ? (
        <span className="flex flex-wrap gap-1.5">
          {sample.chips.map((chip) => (
            <span key={chip} className="rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] text-ink-secondary">
              {chip}
            </span>
          ))}
        </span>
      ) : (
        <span className="flex w-full items-center justify-between gap-2 border-t border-hairline/60 pt-2.5 text-[12px] text-ink-tertiary">
          <span className="truncate">{sample.footerLeft}</span>
          <ArrowUpRight size={14} aria-hidden="true" className="home-row-cue shrink-0 text-ink-secondary rtl:-scale-x-100" />
        </span>
      )}
    </button>
  );
}

function movieDetails(root: WidgetRoot | undefined) {
  if (!root || root.type !== "Card") return undefined;
  const title = widgetString(root, "title");
  if (!title) return undefined;
  const image = root.children?.find((node) => node.type === "Image");
  const src = image && widgetString(image, "src");
  const artwork = src && /^https:\/\/image\.tmdb\.org\/t\/p\/(?:original|w\d+)\/[a-z\d_-]+\.(?:png|jpe?g|webp)$/i.test(src) ? src : undefined;
  const action = widgetActions(root).find(({ action, label }) => action.type === "open_url" && /^(?:continue watching|接着看|继续观看)$/iu.test(label.trim()));
  const resume = widgetActionUrl(action);
  return { title, artwork, resume, progress: resume ? widgetString(root, "meta") : undefined };
}

function MovieCard({
  bot,
  messages,
  colClass,
  sampleEnabled,
  onOpen,
}: {
  bot?: Bot;
  messages?: readonly Message[];
  colClass: string;
  sampleEnabled: boolean;
  onOpen: () => void;
}) {
  const [sampleIndex, setSampleIndex] = useState(0);
  const recentSearch = messages?.findLast((message) => message.role === "user" && message.kind === "text" && !message.queued && message.text?.trim());
  const afterSearch = recentSearch ? messages?.slice(messages.indexOf(recentSearch) + 1) : messages;
  const movie = movieDetails(afterSearch?.findLast((message) => message.role === "bot" && message.kind === "widget" && message.widget?.root.type === "Card")?.widget?.root);
  const summary = latestSummary(afterSearch);
  const realSearch = plainLine(recentSearch?.text);
  const hasRealContent = Boolean(movie || realSearch);
  const samples = sampleMovies();
  const sampleMovie = !hasRealContent && sampleEnabled ? samples[sampleIndex % samples.length] : undefined;

  const artwork = movie?.artwork ?? sampleMovie?.artwork;
  const search = realSearch ?? sampleMovie?.search;
  const title = movie?.title ?? realSearch ?? sampleMovie?.title ?? t("home.movie.empty");
  const detail = movie?.title && realSearch ? undefined : realSearch ? summary : undefined;
  const progress = movie?.progress ?? sampleMovie?.progress;
  const progressPercent = sampleMovie?.percent;
  const resume = movie?.resume;
  const hasArt = Boolean(artwork);
  const showResume = Boolean(resume || sampleMovie);

  return (
    <section
      aria-labelledby="home-movie-title"
      data-home-movie=""
      data-home-movie-art={hasArt ? "true" : "false"}
      data-home-sample={sampleMovie ? "true" : undefined}
      style={homeCardDelay(155)}
      onPointerMove={onHomeCardSpotlight}
      className={cn(
        HOME_CARD,
        HOME_CARD_INTERACTIVE,
        "home-movie-card flex min-h-[238px] flex-col items-start justify-between gap-4",
        colClass,
      )}
    >
      {artwork && (
        <>
          <img
            className="home-movie-art pointer-events-none absolute -z-20"
            src={artwork}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
          <div aria-hidden="true" className="home-movie-scrim pointer-events-none absolute inset-0 -z-10" />
        </>
      )}

      <div className="relative z-10 flex w-full flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            id="home-movie-title"
            className={cn(HOME_CARD_TITLE, hasArt && "text-current opacity-85")}
          >
            <Clapperboard size={16} aria-hidden="true" className="shrink-0" />
            <span className="truncate">{bot?.name ?? t("home.movie.title")}</span>
          </h2>
          {sampleMovie && (
            <span className="home-movie-art-pill rounded-full px-2 py-0.5 text-[10.5px] font-medium">
              {t("home.sample.badge")}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(movie?.title || sampleMovie) && search && (
            <span
              title={t("home.movie.lastSearch", { search })}
              dir="auto"
              className={cn(
                "max-w-[200px] truncate rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                hasArt ? "home-movie-art-pill" : "bg-ink/[0.05] text-ink-secondary",
              )}
            >
              {t("home.movie.lastSearch", { search })}
            </span>
          )}
          {sampleMovie && (
            <button
              type="button"
              onClick={() => setSampleIndex((current) => (current + 1) % samples.length)}
              className="home-movie-art-secondary inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-[11px] font-medium transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
            >
              <RefreshCw size={11} aria-hidden="true" />
              <span>{t("home.movie.switchSample")}</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative z-10 my-auto min-w-0 max-w-full">
        {realSearch && !movie?.title && (
          <p className={cn("mb-1.5 text-[12px]", hasArt ? "opacity-75" : "text-ink-tertiary")}>
            {t("home.movie.lastSearchLabel")}
          </p>
        )}
        <p
          title={title}
          dir="auto"
          className={cn(
            "truncate text-[22px] font-semibold leading-tight tracking-[-0.02em]",
            !hasArt && "text-ink",
          )}
        >
          {title}
        </p>
        {detail && (
          <p
            title={detail}
            dir="auto"
            className={cn(
              "mt-1.5 line-clamp-2 max-w-[44ch] text-[13px] leading-5",
              hasArt ? "opacity-80" : "text-ink-secondary",
            )}
          >
            {detail}
          </p>
        )}
        {progress && (
          <p dir="auto" className={cn("mt-1.5 truncate text-[12.5px]", hasArt ? "opacity-80" : "text-ink-secondary")}>
            {progress}
          </p>
        )}
        {progressPercent !== undefined && (
          <div aria-hidden="true" className="home-movie-progress-track mt-3 h-1 w-full max-w-[220px] overflow-hidden rounded-full">
            <div className="home-movie-progress-bar h-full rounded-full" style={{ width: `${progressPercent}%` }} />
          </div>
        )}
      </div>

      <div className="relative z-10 flex flex-wrap items-center gap-2.5">
        {showResume && (
          <button
            type="button"
            className={cn(
              "ui-button ui-button-sm ui-button-pill cursor-pointer",
              hasArt ? "home-movie-art-primary border-0" : "ui-button-primary",
            )}
            onClick={() => {
              if (resume) {
                void openExternalLink(resume).catch(() => undefined);
                return;
              }
              onOpen();
            }}
          >
            <Play size={14} aria-hidden="true" fill="currentColor" />
            {t("home.movie.resume")}
          </button>
        )}
        <button
          type="button"
          className={cn(
            hasArt
              ? "home-movie-art-secondary inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
              : HOME_CARD_LINK,
          )}
          onClick={onOpen}
        >
          {t(bot ? "assistantMarket.openChat" : "settings.page.assistants")}
          <ArrowUpRight size={14} aria-hidden="true" className="rtl:-scale-x-100" />
        </button>
      </div>
    </section>
  );
}

function InstalledMovieCard({
  bot,
  entry,
  colClass,
  sampleEnabled,
  onOpen,
}: {
  bot: Bot;
  entry: AssistantThread | undefined;
  colClass: string;
  sampleEnabled: boolean;
  onOpen: () => void;
}) {
  const messages = useRecentMessages(bot, entry);
  return <MovieCard bot={bot} messages={messages} colClass={colClass} sampleEnabled={sampleEnabled} onOpen={onOpen} />;
}

export function HomeAssistantCards({
  bots,
  entries,
  rows,
  sampleEnabled = false,
  onJump,
  onOpen,
}: {
  bots: readonly Bot[];
  entries: readonly AttentionThread[];
  rows: readonly InboxRow[];
  sampleEnabled?: boolean;
  onJump: (entry: AttentionThread) => void;
  onOpen: (row: InboxRow) => void;
}) {
  const store = useStoreRef();
  const movieBot = bots.find((bot) => marketAssistantMatches(bot, movieAssistant));
  const threads = entries.filter((entry): entry is AssistantThread => entry.kind === "bot")
    .sort((a, b) => threadRecency(b.task) - threadRecency(a.task));
  const movieEntry = threads.find((entry) => entry.botId === movieBot?.id);
  const summaries = bots.filter((bot) => bot !== movieBot).flatMap((bot) => {
    const row = rows.find((item) => (item.origin?.botId ?? item.from.botId) === bot.id && !item.origin?.groupId && item.text?.trim());
    const own = threads.filter((entry) => entry.botId === bot.id);
    const entry = own.find((one) => one.task.threadId === row?.origin?.threadId)
      ?? own.find((one) => threadStatus(one.task) === "waiting") ?? own[0];
    return row || entry ? [{ bot, row, entry, waiting: row?.tab === "needs-you" || (entry && threadStatus(entry.task) === "waiting") }] : [];
  }).sort((a, b) => Number(Boolean(b.waiting)) - Number(Boolean(a.waiting)) ||
    (b.row?.at ?? (b.entry ? threadRecency(b.entry.task) : 0)) - (a.row?.at ?? (a.entry ? threadRecency(a.entry.task) : 0)));

  const shownSummaries = summaries.slice(0, 4);
  const sampleCards = sampleEnabled
    ? sampleAssistantSummaries().slice(0, Math.max(0, 4 - shownSummaries.length))
    : [];
  const totalSummaryCards = shownSummaries.length + sampleCards.length;
  const movieColClass = totalSummaryCards > 0 ? "@lg:col-span-12 @3xl:col-span-7" : "@lg:col-span-12 @3xl:col-span-12";

  const openSampleAssistant = (assistantId: string) => {
    const template = MARKET_ASSISTANTS.find((item) => item.id === assistantId);
    const installed = template ? bots.find((bot) => marketAssistantMatches(bot, template)) : undefined;
    if (installed) {
      const state = store.state();
      selectBotChat(store.dispatch, installed, state.pendingQueued, state.groups);
      closeInbox();
      return;
    }
    store.dispatch({ type: "toggleAppSettings", open: true, section: "assistants" });
  };

  return (
    <>
      {movieBot ? (
        <InstalledMovieCard
          key={movieBot.id}
          bot={movieBot}
          entry={movieEntry}
          colClass={movieColClass}
          sampleEnabled={sampleEnabled}
          onOpen={() => {
            if (movieEntry) { onJump(movieEntry); return; }
            const state = store.state();
            selectBotChat(store.dispatch, movieBot, state.pendingQueued, state.groups);
            closeInbox();
          }}
        />
      ) : (
        <MovieCard
          colClass={movieColClass}
          sampleEnabled={sampleEnabled}
          onOpen={() => store.dispatch({ type: "toggleAppSettings", open: true, section: "assistants" })}
        />
      )}
      {shownSummaries.map(({ bot, row, entry }, index) => (
        <AssistantSummaryCard
          key={bot.id}
          bot={bot}
          row={row}
          entry={entry}
          featured={index === 0}
          colClass={summaryColSpan(index, totalSummaryCards)}
          delayMs={200 + index * 45}
          onJump={onJump}
          onOpen={onOpen}
        />
      ))}
      {sampleCards.map((sample, offset) => {
        const index = shownSummaries.length + offset;
        return (
          <SampleAssistantCard
            key={sample.id}
            sample={sample}
            featured={index === 0}
            colClass={summaryColSpan(index, totalSummaryCards)}
            delayMs={200 + index * 45}
            onOpen={() => openSampleAssistant(sample.assistantId)}
          />
        );
      })}
    </>
  );
}
