import { useRef, useState } from "react";
import { Send, X } from "lucide-react";

import { useModalDialog } from "@/hooks/use-modal-dialog";
import { t } from "@/lib/i18n";
import { imeComposing } from "@/lib/send-key";
import { type Bot } from "@/state/store";
import { Layer } from "../Layer";
import { Select } from "../Select";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";

/** The bot "+ New" talks to: the one open now, else the one most recently talked to. */
export function defaultBot(bots: readonly Bot[], selectedId: string): Bot | undefined {
  const open = bots.find((bot) => bot.id === selectedId);
  if (open) return open;
  const lastAt = (bot: Bot) => bot.messages.at(-1)?.at ?? 0;
  return [...bots].sort((left, right) => lastAt(right) - lastAt(left))[0];
}

/** "+ New": say what should happen and a bot sets it up in chat, exactly as if you had asked it there. */
export function NewAutomation({ initialText = "", onClose, onSetUpYourself }: {
  initialText?: string;
  onClose: () => void;
  /** The bot this box would have asked, so the editor starts with it chosen. */
  onSetUpYourself: (botId: string) => void;
}) {
  const state = useStoreSelector((s) => ({ bots: s.bots, selectedId: s.selectedId }), sameFields), dispatch = useStoreDispatch();
  const bots = state.bots.filter((bot) => !bot.hidden);
  const [text, setText] = useState(initialText);
  const [botId, setBotId] = useState(() => defaultBot(bots, state.selectedId)?.id ?? "");
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalDialog(dialogRef, onClose);
  const bot = bots.find((candidate) => candidate.id === botId);

  const send = () => {
    const request = text.trim();
    if (!request || !bot) return;
    // A normal chat message: the bot sets the automation up with its trigger tool and the person sees its card there.
    dispatch({ type: "select", id: bot.id });
    dispatch({ type: "send", botId: bot.id, text: request, threadId: bot.threadId });
    onClose();
  };
  return (
    <Layer modal>
      <div className="ui-scrim fixed inset-0 z-50 flex items-start justify-center p-5 pt-[14vh]" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={t("automations.newBox.title")} tabIndex={-1} className="ui-modal w-full max-w-[560px] p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[17px] font-semibold text-ink">{t("automations.newBox.title")}</h2>
          <button type="button" onClick={onClose} aria-label={t("automations.newBox.cancel")} className="rounded-full p-1.5 text-ink-secondary transition-colors hover:bg-ink/[0.06] hover:text-ink"><X size={16} /></button>
        </div>
        <textarea autoFocus value={text} onChange={(event) => setText(event.target.value)} rows={3} aria-label={t("automations.newBox.title")} placeholder={t("automations.newBox.placeholder")}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !imeComposing(event.nativeEvent)) { event.preventDefault(); send(); } }}
          className="mt-4 w-full resize-none rounded-xl bg-ink/[0.04] px-3.5 py-3 text-[14px] leading-relaxed text-ink outline-none ring-1 ring-inset ring-ink/[0.08] placeholder:text-ink-tertiary focus:bg-composer focus:ring-ink/25" />
        {bots.length === 0 && <p className="mt-2 text-[13px] text-warning">{t("automations.newBox.noBots")}</p>}
        {bots.length > 1 && (
          <label className="mt-3 flex items-center gap-2 text-[13px] text-ink-secondary">
            {t("automations.newBox.bot")}
            <Select size="sm" value={botId} onChange={(event) => setBotId(event.target.value)} aria-label={t("automations.newBox.bot")} className="max-w-[220px]">
              {bots.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
            </Select>
          </label>
        )}
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" onClick={() => onSetUpYourself(botId)} className="rounded-lg px-2 py-1.5 text-[13px] text-ink-secondary underline-offset-2 hover:text-ink hover:underline">{t("automations.newBox.yourself")}</button>
          <button type="button" disabled={!text.trim() || !bot} onClick={send} className="ui-button ui-button-primary rounded-xl px-4 py-2 text-[13px] font-medium"><Send size={14} />{t("automations.newBox.send")}</button>
        </div>
      </div>
    </div>
    </Layer>
  );
}
