import { useEffect, useState } from "react";
import { Pause, Pencil, Play, Trash2, X } from "lucide-react";

import { automationStatus, automationSubtitle, runLine, STATUS_WORD, type Automation } from "@/lib/automations";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { isRoutineProblemRun } from "@/lib/routines";
import { useAutomationActions } from "./actions";
import { FixButton, StatusMark } from "./parts";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { useMinuteTick } from "@/lib/minute-tick";

const RECENT = 5;
const BUTTON = "flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium disabled:opacity-50";

/** One automation, simply: its sentence, its status, the last five runs plus any failure not yet seen, and what can be done to it. */
export function AutomationPanel({ automation, sentence, onClose, onEdit, onDeleted }: {
  automation: Automation;
  sentence: string;
  onClose: () => void;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  useMinuteTick();
  const state = useStoreSelector((s) => ({ bots: s.bots }), sameFields), dispatch = useStoreDispatch();
  const [unseenRunIds] = useState(() => new Set(automation.runs.filter((run) => isRoutineProblemRun(run) && !run.seenAt).map((run) => run.id)));
  const visibleRuns = automation.runs.filter((run, index) => index < RECENT || unseenRunIds.has(run.id) || (isRoutineProblemRun(run) && !run.seenAt));
  useEffect(() => {
    for (const run of automation.runs) if (isRoutineProblemRun(run) && !run.seenAt) dispatch({ type: "markRoutineRunSeen", runId: run.id });
  }, [automation.runs, dispatch]);
  const actions = useAutomationActions();
  const status = automationStatus(automation);
  const statusWord = t(STATUS_WORD[status.state]);
  const name = automation.name.trim();
  const botName = state.bots.find((bot) => bot.id === automation.botId)?.name ?? t("routines.unavailableBot");
  const instructions = automation.instructions.trim();
  const reason = status.state === "done" ? t("automations.reason.done") : status.reason;

  return (
    <aside aria-label={t("automations.panel.label")} className="flex h-full w-[min(380px,100vw)] shrink-0 flex-col border-l-[0.5px] border-ink/[0.06] bg-app">
      <div className="flex items-start gap-3 border-b border-ink/[0.06] px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug text-ink">{name || sentence}</h2>
          {name && <p className="mt-0.5 text-[13px] text-ink-secondary">{automationSubtitle(automation, botName)}</p>}
        </div>
        <button type="button" onClick={onClose} className="rounded-full p-1.5 text-ink-secondary transition-colors hover:bg-ink/[0.06] hover:text-ink" aria-label={t("automations.panel.close")}><X size={16} /></button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <div className="flex flex-wrap items-center gap-2 text-[13px]" data-automation-status={status.state}>
          <StatusMark status={status} />
          <span className={cn("font-medium", status.state === "needs-you" ? "text-warning" : "text-ink")}>{statusWord}</span>
          {reason && <span className="min-w-0 text-ink-secondary">{reason}</span>}
          <FixButton automation={automation} status={status} actions={actions} onEdit={onEdit} />
        </div>

        {name && instructions && <p data-testid="automation-instructions" className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink">{instructions}</p>}

        <section>
          <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-ink-tertiary">{t("automations.panel.recent")}</h3>
          {automation.runs.length === 0
            ? <p className="text-[13px] text-ink-secondary">{t("automations.panel.noRuns")}</p>
            : <ul className="space-y-1">{visibleRuns.map((run) => {
              const line = runLine(run);
              return (
                <li key={run.id}>
                  <button type="button" disabled={!run.threadId} onClick={() => actions.openRun(automation, run)} title={run.threadId ? t("automations.panel.open") : undefined}
                    className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-ink/[0.04] disabled:hover:bg-transparent">
                    <span className="shrink-0 text-ink-secondary">{line.when}</span>
                    <span className={cn("shrink-0 font-semibold", line.mark === "✓" ? "text-success" : line.mark === "✗" ? "text-danger" : "text-warning")}>{line.mark}</span>
                    <span className="min-w-0 truncate text-ink">{line.text}</span>
                  </button>
                </li>
              );
            })}</ul>}
        </section>
        {actions.error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-[12px] text-danger">{actions.error}</p>}
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-ink/[0.06] px-5 py-3.5">
        <button type="button" disabled={Boolean(actions.busy)} onClick={() => void actions.runNow(automation)} className={cn(BUTTON, "ui-button ui-button-primary rounded-xl")}><Play size={14} />{actions.busy === `run:${automation.id}` ? t("automations.starting") : t("automations.runNow")}</button>
        {status.state !== "done" && <button type="button" disabled={Boolean(actions.busy)} onClick={() => void actions.toggle(automation)} className={cn(BUTTON, "ui-button rounded-xl")}>{automation.enabled ? <Pause size={14} /> : <Play size={14} />}{automation.enabled ? t("automations.pause") : t("automations.resume")}</button>}
        <button type="button" onClick={onEdit} className={cn(BUTTON, "rounded-xl text-ink transition-colors hover:bg-ink/[0.06]")}><Pencil size={14} />{t("automations.edit")}</button>
        <button type="button" disabled={Boolean(actions.busy)} onClick={() => void actions.remove(automation, t("automations.deleteConfirm", { sentence })).then((gone) => { if (gone) onDeleted(); })} className={cn(BUTTON, "rounded-xl text-danger transition-colors hover:bg-danger/10")}><Trash2 size={14} />{t("automations.delete")}</button>
      </div>
    </aside>
  );
}
