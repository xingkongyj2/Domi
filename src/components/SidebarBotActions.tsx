import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { AssistantWorkspaceLink } from "./assistant-workspaces/AssistantWorkspaceLink";
import { NavigationIcon } from "./NavigationIcon";
import type { BotRowProps } from "./Sidebar";

const action = "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-ink/[0.07] hover:text-ink focus-visible:outline-2 focus-visible:outline-focus";

export function SidebarBotActions({ row, className, onNew }: {
  row: Pick<BotRowProps, "bot" | "selected" | "workspaceActive" | "dispatch" | "onMenu">;
  className?: string;
  onNew?: () => void;
}) {
  const { bot, selected, workspaceActive, dispatch, onMenu } = row;
  const more = t("sidebar.bot.actions", { name: bot.name });
  return (
    <div data-sidebar-bot-actions={bot.id} className={cn("flex shrink-0 items-center gap-0.5", className)}>
      {(selected || workspaceActive) && (
        <button
          type="button"
          data-bot-new-thread={bot.id}
          aria-label={t("task.newShort")}
          title={t("task.newShort")}
          className={action}
          onClick={(event) => {
            event.stopPropagation();
            onNew?.();
            dispatch({ type: "newTask", botId: bot.id });
          }}
        >
          <NavigationIcon name="conversation" />
        </button>
      )}
      <AssistantWorkspaceLink bot={bot} dispatch={dispatch} active={workspaceActive} className="size-6 rounded-full" />
      <button
        type="button"
        data-bot-actions={bot.id}
        aria-label={more}
        title={more}
        aria-haspopup="menu"
        className={action}
        onClick={(event) => {
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          onMenu({ botId: bot.id, x: rect.left, y: rect.bottom });
        }}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
