import { SidebarBotActions } from "./SidebarBotActions";
import { Crown } from "lucide-react";
import { memo, useEffect, useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { stateForBot } from "@/lib/mascot";
import { nextRename } from "@/lib/rename";
import { stepKey } from "@/lib/sidebar-bot-drop";
import { api } from "@/state/store";
import { BOT_PROFILE_LIMITS } from "../../shared/bot-profile";
import { BotAvatar } from "./Avatar";
import { botTooltip } from "./BotModelBadge";
import { useMotionBeat } from "./mascot-beat";
import { openBotContextMenu, useVisibleMessages, type BotRowProps } from "./Sidebar";
import { sidebarBotStatus } from "./SidebarBotActivity";
import { botRowDropClass, BotDropLine } from "./SidebarBotDrag";
import { AvatarActivityDot, RowDot, rowSelectedSurface, rowSurface } from "./SidebarRowMarkers";
import { SIMPLE_ROW_FOCUS } from "./SidebarSimpleTop";
import { selectBotChat } from "./sidebar-bot-chats";
import { useBotUnread } from "./unread-notice";

export const SidebarSimpleBotCard = memo(function SidebarSimpleBotCard({
  manager = false,
  ...props
}: BotRowProps & { manager?: boolean }) {
  const {
    bot,
    selected,
    deleting,
    mascotMotion,
    pendingQueued,
    groups,
    instances,
    dispatch,
    onMenu,
    renameRequest,
    botDrag: drag,
    botDrop: drop,
    botDragging: dragging,
  } = props;
  const remoteClient = false;
  const [renamingBot, setRenamingBot] = useState(false);
  const [botDraft, setBotDraft] = useState(bot.name);
  const handledBotRename = useRef(renameRequest ?? 0);
  const finishingBotRename = useRef(false);
  const workspaceActive = props.workspaceActive === true;
  const focused = selected || workspaceActive;

  useEffect(() => {
    if (!renamingBot) setBotDraft(bot.name);
  }, [bot.name, renamingBot]);

  useEffect(() => {
    const req = renameRequest ?? 0;
    if (req === handledBotRename.current) return;
    handledBotRename.current = req;
    if (req === 0) return;
    finishingBotRename.current = false;
    setBotDraft(bot.name);
    setRenamingBot(true);
  }, [renameRequest, bot.name]);

  const visible = useVisibleMessages(bot);
  const { waiting, working, failed, teammateWait, queued } = sidebarBotStatus(bot, pendingQueued, visible);
  const { unread, noticing } = useBotUnread(bot);
  const beat = useMotionBeat(mascotMotion?.kind, mascotMotion?.nonce ?? 0);
  const tooltip = botTooltip(bot, instances);

  const commitBotName = (name: string) => {
    if (remoteClient) {
      void api(`/api/bots/${bot.id}/profile`, { method: "PATCH", body: JSON.stringify({ name }) })
        .then(({ bot: updated }) => dispatch({ type: "botPatched", bot: updated }))
        .catch((cause) => dispatch({ type: "error", message: cause instanceof Error ? cause.message : String(cause) }));
    } else {
      dispatch({ type: "updateBot", botId: bot.id, patch: { name } });
    }
  };

  const finishBotRename = (save: boolean) => {
    if (finishingBotRename.current) return;
    finishingBotRename.current = true;
    const next = save ? nextRename(bot.name, botDraft) : null;
    setRenamingBot(false);
    if (next) commitBotName(next);
    else setBotDraft(bot.name);
  };

  const startBotRename = () => {
    finishingBotRename.current = false;
    setBotDraft(bot.name);
    setRenamingBot(true);
  };

  const selectBot = () => {
    if (renamingBot) return;
    if (workspaceActive) {
      dispatch({ type: "select", id: bot.id });
      return;
    }
    if (!selected) selectBotChat(dispatch, bot, pendingQueued, groups);
  };

  const avatar = (size: number) => (
    <span className="relative flex shrink-0">
      <BotAvatar
        bot={bot}
        state={stateForBot({ ...bot, messages: visible })}
        size={size}
        motion={(beat && mascotMotion?.kind) || "none"}
        motionKey={mascotMotion?.nonce ?? 0}
        animated={beat || working || noticing}
      />
      {bot.chiefOfStaff && (
        <span
          data-testid="chief-badge"
          className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-[#E8993A] text-white ring-[1.5px] ring-[var(--row)]"
        >
          <Crown size={9} strokeWidth={2} fill="currentColor" aria-hidden="true" />
        </span>
      )}
      {!bot.chiefOfStaff && (
        <AvatarActivityDot
          activity={working ? "working" : failed ? "failed" : teammateWait ? "teammate" : queued && !waiting ? "queued" : null}
        />
      )}
    </span>
  );

  const onHeaderKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (renamingBot) return;
    if (drag && stepKey(event)) {
      event.preventDefault();
      drag.step(bot.id, stepKey(event)!);
    }
  };

  const botNameInput = (
    <input
      autoFocus
      value={botDraft}
      maxLength={BOT_PROFILE_LIMITS.name}
      aria-label={t("rename.aria")}
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => setBotDraft(event.target.value)}
      onBlur={() => finishBotRename(true)}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          finishBotRename(true);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finishBotRename(false);
        }
      }}
      className="w-full min-w-0 rounded bg-inset px-1.5 py-0.5 text-[13.5px] font-semibold text-ink focus:outline-none"
    />
  );

  return (
    <div
      className={cn("group relative", botRowDropClass(drop, dragging))}
      data-bot-drop={drop ?? undefined}
      {...(drag && !renamingBot ? drag.row(bot.id) : {})}
    >
      <BotDropLine place={drop} />
      <div
        aria-current={selected && !renamingBot ? "page" : undefined}
        aria-busy={deleting || undefined}
        data-sidebar-bot-row={bot.id}
        data-sidebar-manager={manager ? "" : undefined}
        data-look="sidebar-bot"
        onContextMenu={(event) => openBotContextMenu(onMenu, bot.id, event)}
        className={cn(
          "flex w-full items-center gap-1 px-2.5 text-left transition-all duration-150",
          manager ? "h-[52px] rounded-[14px]" : "h-[42px] rounded-xl",
          focused ? rowSelectedSurface : "hover:bg-ink/[0.045]",
          rowSurface(focused),
        )}
      >
        {renamingBot ? (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {avatar(manager ? 32 : 28)}
            {botNameInput}
          </div>
        ) : (
          <button
            type="button"
            title={tooltip}
            onClick={selectBot}
            onDoubleClick={(event) => {
              event.stopPropagation();
              startBotRename();
            }}
            onKeyDown={onHeaderKeyDown}
            className={cn(
              "flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left",
              SIMPLE_ROW_FOCUS,
            )}
          >
            {avatar(manager ? 32 : 28)}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className={cn("truncate leading-5 text-ink", manager ? "text-[14px] font-semibold" : focused ? "text-[13.5px] font-semibold" : "text-[13.5px] font-medium")}>
                  {bot.name}
                </span>
                {(unread || waiting) && <RowDot waiting={waiting} />}
              </div>
              {(working || waiting || deleting) && (
                <p className={cn("truncate text-[11.5px] leading-4", waiting ? "text-warning" : "text-ink-tertiary")}>
                  {deleting ? t("sidebar.bot.deletingRow") : waiting ? t("sidebar.preview.waiting") : t("sidebar.preview.working")}
                </p>
              )}
            </div>
          </button>
        )}
        {!renamingBot && !deleting && <SidebarBotActions row={props} />}
      </div>
    </div>
  );
});
