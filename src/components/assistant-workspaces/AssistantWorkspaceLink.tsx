import { TvMinimalPlay } from "lucide-react";
import { ASSISTANT_WORKSPACES, workspaceAssistantFor } from "../../../shared/assistant-workspaces";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import type { Dispatch } from "react";
import type { Action, Bot } from "@/state/store";
import { closeInbox } from "@/state/inbox";

const pageLinks = {
  media: { icon: TvMinimalPlay, label: "mediaLibrary.title" },
} as const;

export function AssistantWorkspaceLink({ bot, dispatch, active = false, className }: {
  bot: Bot; dispatch: Dispatch<Action>; active?: boolean; className?: string;
}) {
  const id = workspaceAssistantFor(bot);
  if (!id) return null;
  const { icon: Icon, label } = pageLinks[ASSISTANT_WORKSPACES[id].page];
  return (
    <button type="button" data-assistant-workspace-link={bot.id} aria-current={active ? "page" : undefined}
      aria-label={t(label)} title={t(label)}
      onClick={() => { closeInbox(); dispatch({ type: "showAssistantWorkspace", botId: bot.id }); }}
      className={cn("inline-flex size-7 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-focus",
        active ? "bg-ink/[0.08] text-ink" : "text-ink-secondary hover:bg-ink/[0.05] hover:text-ink", className)}>
      <Icon size={17} aria-hidden="true" />
    </button>
  );
}
