import { NavigationIcon } from "./NavigationIcon";
import { memo, useMemo } from "react";

import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { localizedTaskTitle } from "@/lib/task-title";
import type { Group } from "@/state/store";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { SIMPLE_ROW_FOCUS } from "./SidebarSimpleTop";
import { threadRecency, useRelativeNow } from "./SidebarThreadRow";
import { groupChatGroups, shortChatTime } from "./sidebar-bot-chats";

const STUDIO_PANE_CARD =
  "mb-2 me-2 flex h-[calc(100%-8px)] w-[252px] shrink-0 flex-col overflow-hidden rounded-[16px] bg-app shadow-[0_1px_3px_rgb(60_50_40_/_0.035),0_6px_20px_-4px_rgb(60_50_40_/_0.055)]";

export const SidebarStudioPane = memo(function SidebarStudioPane({ group }: { group: Group }) {
  const dispatch = useStoreDispatch();
  const bots = useStoreSelector((s) => s.bots);
  const now = useRelativeNow();
  const tasks = useMemo(() => groupChatGroups(group, bots).open, [group, bots]);

  return (
    <div
      data-sidebar-studio-pane="group"
      className={STUDIO_PANE_CARD}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 pb-2.5 pt-3.5">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[16px] font-semibold leading-6 text-ink">{group.name}</div>
        </div>
        {!group.dm && (
          <button
            type="button"
            data-studio-new-chat=""
            onClick={() => dispatch({ type: "newGroupTask", groupId: group.id })}
            aria-label={t("task.newShort")}
            title={t("task.newShort")}
            className="flex size-[34px] shrink-0 items-center justify-center rounded-[11px] bg-ink text-app shadow-(--shadow-float) transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <NavigationIcon name="conversation" />
          </button>
        )}
      </div>

      <div className="px-4 pb-1.5 pt-1 text-[11px] font-medium leading-4 text-ink-tertiary">
        {t("sidebar.allChats")}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="flex flex-col gap-1">
          {tasks.map((task) => {
            const current = task.threadId === group.threadId;
            const title = localizedTaskTitle(task.title || t("task.newShort"));
            const stamp = shortChatTime(threadRecency(task), now);
            return (
              <button
                key={task.threadId}
                type="button"
                data-studio-chat-row={task.threadId}
                data-active={current ? "" : undefined}
                onClick={() => {
                  if (!current) dispatch({ type: "switchGroupTask", groupId: group.id, threadId: task.threadId });
                }}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[12px] px-3 py-2.5 text-left transition-colors",
                  SIMPLE_ROW_FOCUS,
                  current ? "bg-composer font-semibold text-ink shadow-(--shadow-float)" : "text-ink-secondary hover:bg-ink/[0.04] hover:text-ink",
                )}
              >
                <span dir="auto" className="min-w-0 flex-1 truncate text-[13px] leading-[18px]">{title}</span>
                {stamp && <span className="shrink-0 text-[10.5px] tabular-nums text-ink-tertiary">{stamp}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
