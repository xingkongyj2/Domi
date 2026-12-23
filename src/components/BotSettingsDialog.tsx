import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, List, Search, type LucideIcon } from "lucide-react";

import type { Bot, BotSettingsSection } from "@/state/store";
import { cn } from "@/lib/cn";
import { CardLabel, rowCls, RowIcon, RowText } from "./bot-panel/rows";
import { ChatActivityPanelSection } from "./ChatActivity";
import { ChatHeaderMenu } from "./ChatMoreMenu";
import { settingsCardCls } from "./bot-settings/field";
import { BOT_SECTIONS, searchEmptyText, sectionLabel, sectionMatches } from "./bot-settings/sections";
import { useBotSettingsDerived } from "./bot-settings/useBotSettingsDerived";
import { OverviewSection } from "./bot-settings/OverviewSection";
import { IdentitySection } from "./bot-settings/IdentitySection";
import { SlackSection } from "./bot-settings/SlackSection";
import { useSlackManagementUrl } from "./bot-settings/useSlackManagement";
import { SoulSection } from "./bot-settings/SoulSection";
import { SkillsSection } from "./bot-settings/SkillsSection";
import { MemorySection } from "./bot-settings/MemorySection";
import { RoutinesSection } from "./bot-settings/RoutinesSection";
import { AccessSection } from "./bot-settings/AccessSection";
import { ModelSection } from "./bot-settings/ModelSection";
import { PermissionsSection } from "./bot-settings/PermissionsSection";
import { HistorySection } from "./bot-settings/HistorySection";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import { BotPanel } from "./bot-panel/PanelShell";
import { openBotSettings, usePanelLink, linkTarget } from "./bot-panel/panel-link";
import { BOT_PANEL_ID, sidePanelCls, useSidePanelLeave } from "./bot-panel/side-panel";
import { SidePanelResizeHandle, useBotPanelWidth } from "./bot-panel/SidePanelResizeHandle";
import { HistoryRollbackDialog, useBotHistory, useBotOverview } from "./bot-settings/useBotOverview";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";

export function BotSettingsDialog({ bot, overlay = false }: {
  bot: Bot;
  overlay?: boolean;
}) {
  const dispatch = useStoreDispatch();
  const linkedSection = useStoreSelector((s) => s.botSettingsExpandAccordion && !s.botSettingsExpandRemembered ? s.botSettingsSection : null);
  const derived = useBotSettingsDerived(bot);
  const dialogRef = useRef<HTMLElement | null>(null);
  useSidePanelLeave(dialogRef);
  const panelSizing = useBotPanelWidth(dialogRef);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.focus();

    const onKey = (event: KeyboardEvent) => {
      const nested = dialog?.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]');
      if (nested && nested.getClientRects().length > 0) return;
      // BotInstructionsDialog portals to document.body: a key pressed with focus outside this dialog is not ours.
      if (dialog && event.target instanceof Node && !dialog.contains(event.target)) return;
      // A popover or field inside that already handled this Escape keeps the panel open.
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        dispatch({ type: "toggleSettings", open: false });
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [dispatch]);

  return (
    <aside
      ref={dialogRef}
      id={BOT_PANEL_ID}
      data-bot-settings-panel=""
      role="dialog"
      aria-labelledby="bot-settings-title"
      tabIndex={-1}
      style={{ "--side-panel-w": `${panelSizing.width}px` } as CSSProperties}
      className={sidePanelCls(overlay)}
    >
      <SidePanelResizeHandle sizing={panelSizing} panelRef={dialogRef} />
      <BotPanel bot={bot} derived={derived} linkedSection={linkedSection} onClose={() => dispatch({ type: "toggleSettings", open: false })}>
        <MoreSettings bot={bot} derived={derived} linkedSection={linkedSection} />
      </BotPanel>
    </aside>
  );
}

type ExtraSection = Exclude<BotSettingsSection, "library" | "usage"> | "activity";

const extraLabels: Partial<Record<ExtraSection, LocaleKey>> = {
  identity: "botPanel.more.identity",
  soul: "botPanel.more.soul",
  skills: "botPanel.more.skills",
  memory: "memory.upkeep.title",
  routines: "botPanel.more.routines",
  access: "botPanel.more.access",
  model: "model.section.default",
};

function MoreSettings({ bot, derived, linkedSection }: {
  bot: Bot;
  derived: ReturnType<typeof useBotSettingsDerived>;
  linkedSection: BotSettingsSection | null;
}) {
  const dispatch = useStoreDispatch();
  const link = usePanelLink();
  const runs = useStoreSelector((s) => s.routineRuns);
  const slackUrl = useSlackManagementUrl(bot.id);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<ExtraSection | null>(null);
  const root = useRef<HTMLElement>(null);
  const q = query.trim().toLowerCase();
  const showActivity = t("chat.automation.activity").toLowerCase().includes(q) || "activity".includes(q);
  const { overview, overviewError, prompt, promptError } = useBotOverview(bot, {
    overview: section === "overview",
    prompt: section === "overview",
    followEdits: false,
  });
  const history = useBotHistory(bot, section === "history");

  useEffect(() => {
    if (!linkedSection || linkedSection === "library" || linkedSection === "usage") return;
    const target = linkTarget(linkedSection, link);
    if (target.anchor !== linkedSection) return;
    setQuery("");
    setSection(linkedSection);
  }, [linkedSection, link]);

  const pendingScroll = useRef(false);
  useEffect(() => {
    if (!pendingScroll.current || !section) return;
    pendingScroll.current = false;
    root.current?.querySelector(`[data-bot-settings-section="${section}"]`)?.scrollIntoView({ block: "start" });
  }, [section]);

  const renderSectionBody = (id: ExtraSection) => {
    switch (id) {
      case "activity":
        return <ChatActivityPanelSection botId={bot.id} />;
      case "overview":
        return overview === null && overviewError ? (
          <div className={cn(settingsCardCls, "text-[13px] text-ink-secondary")}>{t("botSettings.overviewFailed")}</div>
        ) : (
          <OverviewSection
            overview={overview}
            refreshError={overview !== null && overviewError}
            prompt={prompt}
            promptError={promptError}
            onOpen={(target) => openBotSettings(dispatch, target)}
            onSetup={derived.canCoordinate && !bot.busy ? () => {
              dispatch({ type: "toggleSettings", open: false });
              dispatch({ type: "send", botId: bot.id, text: "/setup", threadId: bot.threadId });
            } : undefined}
          />
        );
      case "identity":
        return <IdentitySection bot={bot} patch={derived.patch} activeState={derived.activeState} mascotMotion={null} parts={["title", "blurb"]} />;
      case "soul":
        return <SoulSection bot={bot} patch={derived.patch} />;
      case "slack":
        return slackUrl ? <SlackSection managementUrl={slackUrl} /> : null;
      case "skills":
        return <SkillsSection bot={bot} />;
      case "memory":
        return <MemorySection bot={bot} active={section === "memory"} onToggle={(enabled) => derived.patch({ memoryEnabled: enabled })} />;
      case "routines":
        return <RoutinesSection bot={bot} routines={derived.botRoutines} runs={runs} />;
      case "access":
        return <AccessSection bot={bot} derived={derived} />;
      case "model":
        return <ModelSection bot={bot} />;
      case "permissions":
        return <PermissionsSection bot={bot} derived={derived} />;
      case "history":
        return history.rows === null && history.error ? (
          <div className={cn(settingsCardCls, "text-[13px] text-ink-secondary")}>{t("botSettings.historyFailed")}</div>
        ) : (
          <HistorySection
            bot={bot}
            rows={history.rows}
            refreshError={history.rows !== null && history.error}
            onRollback={history.requestRollback}
            rollingBack={history.rollingBack || !history.revision}
          />
        );
    }
  };

  const entries: { id: ExtraSection; icon: LucideIcon; label: string; matched: boolean }[] = [
    { id: "activity", icon: List, label: t("chat.automation.activity"), matched: showActivity },
  ];
  for (const entry of BOT_SECTIONS) {
    const { id, icon } = entry;
    if (id === "library" || id === "usage" || (id === "slack" && !slackUrl)) continue;
    const labelKey = extraLabels[id];
    const label = labelKey ? t(labelKey) : sectionLabel(entry);
    entries.push({ id, icon, label, matched: label.toLowerCase().includes(q) || sectionMatches(entry, q) });
  }
  return (
    <section ref={root} data-panel-card="more" tabIndex={-1}>
      <CardLabel action={<ChatHeaderMenu key={bot.threadId} bot={bot} compact />}>{t("botPanel.section.more")}</CardLabel>
      <label className="mb-2 flex h-9 items-center gap-2 rounded-xl bg-ink/[0.045] px-3 text-ink-tertiary focus-within:ring-2 focus-within:ring-focus">
        <Search size={14} className="shrink-0" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => { setQuery(event.target.value); setSection(null); }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !query) return;
            event.preventDefault();
            event.stopPropagation();
            setQuery("");
          }}
          placeholder={t("botSettings.searchAria")}
          aria-label={t("botSettings.searchAria")}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-tertiary focus:outline-none"
        />
      </label>
      {!entries.some((entry) => entry.matched) && (
        <p className="px-3.5 py-4 text-[13px] text-ink-secondary">{searchEmptyText(query.trim())}</p>
      )}
      {entries.map(({ id, icon, label, matched }) => {
        if (!matched && id !== "memory") return null;
        const open = section === id;
        return (
          <div key={id} data-bot-settings-section={id} hidden={!matched} className="scroll-mt-14">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => {
                pendingScroll.current = !open;
                setSection(open ? null : id);
              }}
              className={cn(rowCls, "w-full rounded-lg text-left transition-colors hover:bg-ink/[0.04]", open && "bg-ink/[0.05]")}
            >
              <RowIcon icon={icon} />
              <RowText title={label} />
              <ChevronDown size={15} aria-hidden="true" className={cn("shrink-0 text-ink-tertiary transition-transform motion-reduce:transition-none", open && "rotate-180")} />
            </button>
            {(open || id === "memory") && (
              <div hidden={!open} className="py-2.5">
                {renderSectionBody(id)}
              </div>
            )}
          </div>
        );
      })}
      <HistoryRollbackDialog history={history} returnFocusRef={root} />
    </section>
  );
}
