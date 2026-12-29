import { useEffect, useMemo, useRef, useState } from "react";
import { NavigationIcon } from "./NavigationIcon";
import { CONTENT_CARD } from "./elevated";

import { automationsFrom, automationSentence, automationStatus, orderAutomations, runLine, statusLine, type Automation } from "@/lib/automations";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { isRoutineProblemRun } from "@/lib/routines";
import { type Bot } from "@/state/store";
import { useBotsApartFromTurns } from "@/state/apart-from-turns";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { useMinuteTick } from "@/lib/minute-tick";
import { useAutomationActions } from "./automations/actions";
import { AutomationPanel } from "./automations/AutomationPanel";
import { AutomationsCalendar } from "./automations/AutomationsCalendar";
import { LimitWarnings } from "./automations/LimitWarnings";
import { NewAutomation } from "./automations/NewAutomation";
import { FixButton, StatusMark } from "./automations/parts";
import { RoutineEditor } from "./RoutineCalendarPage";
import { Select } from "./Select";
import { Segmented, Switch } from "./SettingsPrimitives";
import { TOOL_PAGE_TITLE, ToolPage, ToolPageActions, ToolPageContent, ToolPageHeader, ToolPageHeading } from "./ToolPageShell";

/** The bot filter earns its place only on a long list shared by several bots. */
const FILTER_FROM = 9;
const NO_BOTS: Bot[] = [];

export function TriggersPage({ onBack, onOpenRoom, reserveCaption = false }: { onBack: () => void; onOpenRoom: (id: string) => void; reserveCaption?: boolean }) {
  const state = useStoreSelector((s) => ({
    routinesFocus: s.routinesFocus, routines: s.routines, routineRuns: s.routineRuns,
    routinesUnreadable: s.config?.routinesUnreadable, routinesLoadState: s.routinesLoadState, hydrated: s.hydrated,
  }), sameFields), bots = useBotsApartFromTurns(), dispatch = useStoreDispatch();
  const actions = useAutomationActions();
  useMinuteTick();
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const focus = state.routinesFocus;
  const view = focus?.view === "calendar" ? "calendar" : "list";
  const [openId, setOpenId] = useState<string | null>(focus?.section !== "logs" ? focus?.routineId ?? null : null);
  const [botFilter, setBotFilter] = useState(focus?.botId ?? "all");
  const [newText, setNewText] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id?: string; botId?: string } | null>(null);
  const visibleBots = bots.filter((bot) => !bot.hidden);
  const editorBots = useStoreSelector((s) => editing ? s.bots : NO_BOTS).filter((bot) => !bot.hidden);
  const botName = (botId: string) => bots.find((bot) => bot.id === botId)?.name ?? t("routines.unavailableBot");

  useEffect(() => {
    setBotFilter(focus?.botId ?? "all");
    if (focus?.routineId && focus.section !== "logs") setOpenId(focus.routineId);
  }, [focus]);
  useEffect(() => { backButtonRef.current?.focus({ preventScroll: true }); }, [view]);

  const all = useMemo(() => automationsFrom({ routines: state.routines, runs: state.routineRuns, bots }),
    [state.routines, state.routineRuns, bots]);
  const showFilter = all.length >= FILTER_FROM && new Set(all.map((automation) => automation.botId)).size > 1;
  const listed = orderAutomations(all.filter((automation) => !showFilter || botFilter === "all" || automation.botId === botFilter));
  const open = all.find((automation) => automation.id === openId) ?? null;
  const sentenceOf = (automation: Automation) => automationSentence(automation, botName(automation.botId));

  const editRoutine = editing?.id ? state.routines.find((routine) => routine.id === editing.id) : undefined;

  const title = t("automations.title");
  const toolbar = (
    <ToolPageActions>
      {showFilter && view === "list" && (
        <Select size="sm" aria-label={t("automations.allBots")} value={botFilter} onChange={(event) => setBotFilter(event.target.value)} className="max-w-[180px]">
          <option value="all">{t("automations.allBots")}</option>
          {visibleBots.map((bot) => <option key={bot.id} value={bot.id}>{bot.name}</option>)}
        </Select>
      )}
      <Segmented label={t("automations.view")} value={view}
        options={[{ value: "list", label: t("automations.list") }, { value: "calendar", label: t("automations.calendar") }]}
        onChange={(option) => dispatch({ type: "showRoutines", view: option, botId: botFilter === "all" ? undefined : botFilter })} />
      <button type="button" onClick={() => setNewText("")} title={t("automations.new")}
        className="ui-button ui-button-primary touch:min-h-10 max-[22rem]:size-10 max-[22rem]:p-0">
        <NavigationIcon name="create" /><span className="max-[22rem]:sr-only">{t("automations.new")}</span>
      </button>
    </ToolPageActions>
  );

  return (
    <ToolPage label={title}>
      {view === "calendar" ? (
        <ToolPageHeader backLabel={t("automations.back")} onBack={onBack} backRef={backButtonRef} besideSidebar={false} reserveCaption={reserveCaption} tourId="automations-page">
          <h1 className={TOOL_PAGE_TITLE}>{title}</h1>
          {toolbar}
        </ToolPageHeader>
      ) : (
        <ToolPageHeading title={title} reserveCaption={reserveCaption} tourId="automations-page">{toolbar}</ToolPageHeading>
      )}

      <div className="relative flex min-h-0 flex-1">
        {view === "calendar" ? <AutomationsCalendar botFilter={botFilter} selectedAutomationId={openId} onOpenAutomation={setOpenId} onOpenRoom={onOpenRoom} /> : (
          <ToolPageContent>
            <LimitWarnings botFilter={showFilter ? botFilter : "all"} />
            {state.routinesUnreadable && <div role="alert" className="mb-4 rounded-lg bg-danger/10 p-3 text-[12px] leading-relaxed text-danger" data-routines-unreadable="">{t("routines.unreadable")}</div>}
            {all.length === 0 && !state.routinesUnreadable && state.routinesLoadState !== "loading" && state.hydrated ? (
              <section aria-label={t("automations.empty.title")} className="px-6 py-16 text-center">
                <NavigationIcon name="automations" size={24} className="mx-auto mb-4" />
                <h2 className="text-[17px] font-semibold text-ink">{t("automations.empty.title")}</h2>
                <button type="button" onClick={() => setNewText(t("automations.empty.example"))} className="mt-3 text-[14px] text-ink-secondary underline-offset-4 hover:text-ink hover:underline">{t("automations.empty.try")}</button>
                <div><button type="button" onClick={() => setNewText("")} className="ui-button ui-button-lg mt-6"><NavigationIcon name="create" />{t("automations.new")}</button></div>
              </section>
            ) : (
              <ul aria-label={t("automations.title")} className={cn(CONTENT_CARD, "divide-y divide-ink/[0.06] overflow-hidden")}>
                {listed.map((automation) => {
                  const status = automationStatus(automation);
                  const name = automation.name.trim();
                  const unseenProblem = automation.runs.find((run) => isRoutineProblemRun(run) && !run.seenAt);
                  const problemLine = unseenProblem && runLine(unseenProblem);
                  return (
                    <li key={automation.id} data-automation={automation.id} data-automation-status={status.state} className={cn("relative flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-ink/[0.025]", openId === automation.id && "bg-ink/[0.04]")}>
                      <StatusMark status={status} className="mt-[5px]" />
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => setOpenId(automation.id)} className="block text-left text-[15px] font-medium leading-snug text-ink after:absolute after:inset-0">{name || sentenceOf(automation)}</button>
                        {name && <div className="mt-0.5 text-[13px] text-ink">{sentenceOf(automation)}</div>}
                        {status.state === "needs-you"
                          ? <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-warning">{t("automations.needsYou", { reason: status.reason ?? "" })}<FixButton automation={automation} status={status} actions={actions} onEdit={() => setEditing({ id: automation.id })} className="relative z-10" /></div>
                          : <div className="mt-0.5 text-[13px] text-ink-secondary">{statusLine(automation)}</div>}
                        {problemLine && <button type="button" onClick={() => setOpenId(automation.id)} className="mt-1 flex items-baseline gap-2 text-left text-[13px] text-danger">
                          <span aria-hidden="true" className="size-2 shrink-0 self-center rounded-full bg-danger" />
                          <span>{problemLine.when} {problemLine.mark} {problemLine.text}</span>
                        </button>}
                        {!!automation.noStartStreak && <div className="mt-1 text-[13px] text-warning" data-automation-no-start="">{t("routines.noStartStreak", { count: automation.noStartStreak })}</div>}
                        {actions.error && actions.errorFor?.endsWith(`:${automation.id}`) && <p role="alert" className="mt-1 text-[12px] text-danger">{actions.error}</p>}
                      </div>
                      {status.state !== "done" && <Switch checked={automation.enabled} disabled={actions.busy === `toggle:${automation.id}`} aria-label={t("automations.toggle", { name: automation.name })} onClick={() => void actions.toggle(automation)} className="relative z-10 mt-0.5 shrink-0" />}
                    </li>
                  );
                })}
              </ul>
            )}
            {actions.error && !listed.some((automation) => actions.errorFor?.endsWith(`:${automation.id}`)) && <p role="alert" className="mt-3 text-[12px] text-danger">{actions.error}</p>}
          </ToolPageContent>
        )}
        {open && (
          <div className="absolute inset-y-0 right-0 z-30 flex shadow-2xl lg:static lg:shadow-none">
            <AutomationPanel key={open.id} automation={open} sentence={sentenceOf(open)} onClose={() => setOpenId(null)} onDeleted={() => setOpenId(null)} onEdit={() => setEditing({ id: open.id })} />
          </div>
        )}
      </div>

      {newText !== null && (
        <NewAutomation initialText={newText} onClose={() => setNewText(null)} onSetUpYourself={(botId) => { setNewText(null); setEditing({ botId }); }} />
      )}
      {editing && (editRoutine || !editing.id) && <RoutineEditor routine={editRoutine} bots={editorBots} initialBotId={editing.botId} plain onClose={() => setEditing(null)} />}
    </ToolPage>
  );
}
