// What a person can do to an automation, the same from the page, its panel and the chat card.
import { useState } from "react";

import type { Automation } from "@/lib/automations";
import type { RoutineRun } from "@/lib/routines";
import { useShowThreads } from "@/lib/thread-preferences";
import { api, openBotThread } from "@/state/store";
import { useStoreRef } from "@/state/store-ref";

export function useAutomationActions() {
  const store = useStoreRef(), dispatch = store.dispatch;
  const showThreads = useShowThreads();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  /** What the error is about, e.g. "toggle:<id>", so it shows beside the thing that was clicked. */
  const [errorFor, setErrorFor] = useState<string | null>(null);

  const attempt = async (key: string, work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(key);
    setError("");
    setErrorFor(null);
    try { await work(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : String(failure)); setErrorFor(key); }
    finally { setBusy(null); }
  };

  const toggle = (automation: Automation) => attempt(`toggle:${automation.id}`, async () => {
    const response = await api(`/api/routines/${automation.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !automation.enabled }) });
    dispatch({ type: "routinePatched", routine: response.routine });
  });

  const runNow = (automation: Automation) => attempt(`run:${automation.id}`, () =>
    new Promise<void>((resolve, reject) => dispatch({ type: "runRoutine", routineId: automation.id, onStarted: () => resolve(), onError: reject })));

  /** Asks once (a person deleting their own automation), then deletes it. */
  const remove = async (automation: Automation, question: string): Promise<boolean> => {
    if (!window.confirm(question)) return false;
    dispatch({ type: "deleteRoutine", routineId: automation.id });
    return true;
  };

  const openRun = (automation: Automation, run: RoutineRun | undefined) => {
    const bot = store.state().bots.find((candidate) => candidate.id === automation.botId);
    if (bot && run?.threadId) openBotThread(dispatch, bot, run.threadId, showThreads);
  };

  /** Stops a run that waits on the person, for when the question it waits on was settled somewhere else. */
  const cancelRun = (automation: Automation, run: RoutineRun) => attempt(`cancel:${automation.id}`, async () => {
    const response = await api(`/api/routine-runs/${run.id}/cancel`, { method: "POST" });
    if (response.run) dispatch({ type: "routineRunPatched", run: response.run });
  });

  return { busy, error, errorFor, setError, toggle, runNow, remove, openRun, cancelRun };
}
