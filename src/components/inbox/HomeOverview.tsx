import { useState } from "react";
import { ArrowUpRight, CalendarClock, Sparkles, Zap } from "lucide-react";
import { greetingName } from "../../../shared/greeting-name";
import type { InboxRow } from "../../../shared/inbox";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/clock-time";
import { intlLocale, t } from "@/lib/i18n";
import { nextWhen } from "@/lib/automations";
import { closeInbox } from "@/state/inbox";
import { sameFields, sameItems, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import type { AttentionThread } from "../SidebarBotActivity";
import { DomiMark } from "../SidebarSimpleTop";
import { HomeAssistantCards } from "./HomeAssistantCards";
import { HomeWeatherCard } from "./HomeWeatherCard";
import { HOME_CARD, HOME_CARD_LINK, HOME_CARD_TITLE, homeCardDelay, onHomeCardSpotlight } from "./home-card";
import { readHomeSampleEnabled, sampleUpcomingAutomations, saveHomeSampleEnabled } from "./home-sample-data";
import "./home-cards.css";

function GreetingCard({
  now,
  pendingCount,
  sampleEnabled,
  onToggleSample,
}: {
  now: number;
  pendingCount: number;
  sampleEnabled: boolean;
  onToggleSample: () => void;
}) {
  const person = useStoreSelector((state) => greetingName(state.config?.profile?.name));
  const date = new Date(now);
  const hour = date.getHours();
  const greeting = t(hour < 12 ? "home.morning" : hour < 18 ? "home.afternoon" : "home.evening");
  const heading = person ? t("home.personal", { greeting, person }) : greeting;
  return (
    <section
      aria-labelledby="home-greeting-title"
      data-home-greeting=""
      style={homeCardDelay(20)}
      onPointerMove={onHomeCardSpotlight}
      className={cn(
        HOME_CARD,
        "home-greeting-card flex min-h-[214px] flex-col justify-between gap-6 @lg:col-span-6 @3xl:col-span-5",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="home-sprout-plate flex size-9 shrink-0 items-center justify-center rounded-xl">
            <DomiMark className="home-sprout-mark size-[22px]" />
          </span>
          <div className="min-w-0">
            <h2
              id="home-greeting-title"
              title={heading}
              dir="auto"
              className="truncate text-[20px] font-semibold leading-tight tracking-[-0.02em] text-ink"
            >
              {heading}
            </h2>
            <p className="mt-0.5 truncate text-[12px] leading-4 text-ink-tertiary">{t("home.workspace")}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {pendingCount > 0 && (
            <span className="rounded-full bg-ink/[0.05] px-2.5 py-1 text-[11px] font-medium tabular-nums text-ink-secondary">
              {t("home.pending", { count: pendingCount })}
            </span>
          )}
          <button
            type="button"
            data-home-sample-toggle=""
            aria-pressed={sampleEnabled}
            onClick={onToggleSample}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors duration-[120ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none",
              sampleEnabled
                ? "bg-ink text-app hover:opacity-90"
                : "bg-ink/[0.05] text-ink-secondary hover:bg-ink/[0.09] hover:text-ink",
            )}
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>{t("home.sample.toggle")}</span>
          </button>
        </div>
      </div>
      <time dateTime={date.toISOString()} className="flex flex-col gap-1.5">
        <span className="text-[42px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-ink">
          {formatTime(now)}
        </span>
        <span className="text-[13px] leading-5 text-ink-secondary">
          {date.toLocaleDateString(intlLocale(), { year: "numeric", month: "long", day: "numeric", weekday: "long" })}
        </span>
      </time>
    </section>
  );
}

function NextAutomationCard({ now, sampleEnabled }: { now: number; sampleEnabled: boolean }) {
  const dispatch = useStoreDispatch();
  const { routines, bots } = useStoreSelector((state) => ({ routines: state.routines, bots: state.bots }), sameFields);
  const visibleBots = new Map(bots.filter((bot) => !bot.hidden).map((bot) => [bot.id, bot.name]));
  const realNext = routines
    .flatMap((routine) =>
      routine.enabled && routine.nextRunAt !== null && routine.nextRunAt >= now && visibleBots.has(routine.botId)
        ? [{ id: routine.id, name: routine.name, at: routine.nextRunAt, botName: visibleBots.get(routine.botId) ?? "", real: true }]
        : [],
    )
    .sort((a, b) => a.at - b.at)
    .slice(0, 2);

  const showingSample = realNext.length === 0 && sampleEnabled;
  const items = showingSample
    ? sampleUpcomingAutomations(now).map((item) => ({ ...item, real: false }))
    : realNext;

  const open = (routineId?: string) => {
    closeInbox();
    dispatch({ type: "showRoutines", view: "list", routineId });
  };

  return (
    <section
      aria-labelledby="home-automations-title"
      data-home-automations=""
      data-home-sample={showingSample ? "true" : undefined}
      style={homeCardDelay(110)}
      onPointerMove={onHomeCardSpotlight}
      className={cn(
        HOME_CARD,
        "flex min-h-[214px] flex-col justify-between gap-4 @lg:col-span-12 @3xl:col-span-3",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="home-automations-title" className={HOME_CARD_TITLE}>
          <Zap size={16} aria-hidden="true" className="shrink-0 text-success" />
          <span className="truncate">{t("home.automation.next")}</span>
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          {showingSample && (
            <span className="rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] font-medium text-ink-tertiary">
              {t("home.sample.badge")}
            </span>
          )}
          <button
            type="button"
            aria-label={t("sidebar.nav.automations")}
            title={t("sidebar.nav.automations")}
            className="ui-icon-button size-7 shrink-0 rounded-full"
            onClick={() => open()}
          >
            <ArrowUpRight size={16} aria-hidden="true" className="rtl:-scale-x-100" />
          </button>
        </div>
      </div>
      {items.length ? (
        <ul className="flex flex-col gap-2">
          {items.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => open(item.real ? item.id : undefined)}
                title={item.name}
                className={cn(
                  "group flex min-h-12 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start transition-colors duration-[120ms] hover:bg-ink/[0.06] focus-visible:outline-2 focus-visible:outline-focus motion-reduce:transition-none",
                  index === 0 && "bg-ink/[0.04]",
                )}
              >
                <span className="flex shrink-0 flex-col items-center justify-center rounded-lg bg-composer px-2 py-1 text-[12px] font-semibold leading-tight tabular-nums text-ink shadow-xs">
                  {formatTime(item.at)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink" dir="auto">
                    {item.name}
                  </span>
                  <time
                    dateTime={new Date(item.at).toISOString()}
                    className="block truncate text-[12px] tabular-nums text-ink-secondary"
                  >
                    {item.botName ? `${nextWhen(item.at, now)} · ${item.botName}` : nextWhen(item.at, now)}
                  </time>
                </span>
                <CalendarClock size={14} aria-hidden="true" className="shrink-0 text-ink-tertiary" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-auto flex flex-col items-start gap-1">
          <p className="text-[13px] text-ink-secondary">{t("home.automation.empty")}</p>
          <button type="button" className={HOME_CARD_LINK} onClick={() => open()}>
            {t("sidebar.nav.automations")}
            <ArrowUpRight size={14} aria-hidden="true" className="rtl:-scale-x-100" />
          </button>
        </div>
      )}
    </section>
  );
}

export function HomeOverview({ now, entries, rows, onJump, onOpen }: {
  now: number;
  entries: AttentionThread[];
  rows: InboxRow[];
  onJump: (entry: AttentionThread) => void;
  onOpen: (row: InboxRow) => void;
}) {
  const bots = useStoreSelector((state) => state.bots.filter((bot) => !bot.hidden), sameItems);
  const pendingCount = rows.filter((row) => row.tab === "needs-you").length;
  const [sampleEnabled, setSampleEnabled] = useState(readHomeSampleEnabled);
  const toggleSample = () => {
    setSampleEnabled((current) => {
      const next = !current;
      saveHomeSampleEnabled(next);
      return next;
    });
  };

  return (
    <section className="flex min-w-0 flex-col gap-4" aria-labelledby="home-workspace-title">
      <h1 id="home-workspace-title" className="sr-only">{t("home.workspace")}</h1>
      <div className="grid gap-4 @lg:grid-cols-12">
        <GreetingCard
          now={now}
          pendingCount={pendingCount}
          sampleEnabled={sampleEnabled}
          onToggleSample={toggleSample}
        />
        <HomeWeatherCard now={now} sampleEnabled={sampleEnabled} />
        <NextAutomationCard now={now} sampleEnabled={sampleEnabled} />
        <HomeAssistantCards
          bots={bots}
          entries={entries}
          rows={rows}
          sampleEnabled={sampleEnabled}
          onJump={onJump}
          onOpen={onOpen}
        />
      </div>
    </section>
  );
}
