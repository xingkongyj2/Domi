import { useState } from "react";

import { signInWaits } from "../../shared/sign-in-request";
import type { ComputerHelpRef } from "../../shared/wire";
import { viewerPillState } from "@/lib/handoff";
import { answerSignIn } from "@/lib/sign-in";
import type { Bot } from "@/state/store";
import { useStoreSelector } from "@/state/store-select";
import { ViewerPill } from "./ViewerPill";

/** The request a bot's place waits on, when it is this one: the card whose Take over opened the viewer while it still
 * waits, else the newest request for the browser, or for its computer. */
export function useWaitingHelp(botId: string): ComputerHelpRef | null {
  const help = useStoreSelector((state) => state.computerControl?.[botId]?.help ?? null);
  const opened = useStoreSelector((state) => {
    const focus = state.signInFocus;
    if (!focus?.threadId || focus.botId !== botId) return null;
    const card = state.bots.find((bot) => bot.id === botId)?.messages.find((row) => row.id === focus.messageId)?.signIn;
    return card && card.stopped !== true && signInWaits(card) ? { botId, threadId: focus.threadId, messageId: focus.messageId, site: focus.site, place: focus.place } : null;
  }, (a, b) => a?.messageId === b?.messageId && a?.threadId === b?.threadId);
  if (opened) return opened;
  return help;
}

/** I'm done answers the request and folds the viewer back into the chat; a failed answer keeps both as they were. */
function useDone(help: ComputerHelpRef | null, onCollapse: () => void) {
  const [busy, setBusy] = useState(false);
  const done = () => {
    if (!help || busy) return;
    setBusy(true);
    answerSignIn(help, "done").then(onCollapse, () => undefined).finally(() => setBusy(false));
  };
  return { busy, done };
}

/**
 * The person's hold on the tab the desktop app's native pane shows: while held, the bot may only read it. Taken and
 * handed back through the app, which names the tab; a hold this view took goes back when the view goes.
 */
export function DesktopViewerPill({ botId, inControl, busy: changing, onTake, onStop, onCollapse }: {
  botId: string;
  inControl: boolean;
  busy: boolean;
  onTake: () => void;
  onStop: () => void;
  onCollapse: () => void;
}) {
  const help = useWaitingHelp(botId);
  const { busy, done } = useDone(help, onCollapse);
  return (
    <div className="pointer-events-none flex shrink-0 justify-center px-4 py-3">
      <ViewerPill state={viewerPillState({ inControl, requestPending: help !== null })} busy={busy || changing} onTake={onTake} onStop={onStop} onDone={done} />
    </div>
  );
}
