import { ChevronRight, Ellipsis, Pin, PinOff, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { localizedTaskTitle } from "@/lib/task-title";
import type { LocaleKey } from "@/locales";
import type { InboxRow } from "../../../shared/inbox";
import { BotAvatar } from "../Avatar";
import { GroupChatAvatar } from "../GroupChatAvatar";
import { InboxSender } from "../InboxLine";
import { attentionOwnerName, attentionRowStatus, groupMemberFaces, isOpenThread, type BotFace } from "../SidebarBotActivity";
import { SidebarPopoverMenu, type SidebarMenuItem } from "../SidebarPopoverMenu";
import { formatUpdatedAt, threadUpdatedLabel } from "../SidebarThreadRow";
import { ACTION_LOOK } from "./InboxRow";
import type { InboxWorkbenchProps } from "./InboxWorkbench";
import { answerKindOf, choicesLine, headlineOf, singleQuestion } from "./inbox-answer";
import { placeOf, quickActions, reasonOf, senderLabel } from "./inbox-view";
import type { ActivityItem, ActivitySource } from "./inbox-workbench";

export function ActivityAvatar({ source, faces, small = false }: {
  source: ActivitySource; faces: readonly BotFace[]; small?: boolean;
}) {
  if (source.botId) {
    const bot = faces.find(face => face.id === source.botId);
    return <BotAvatar bot={bot ?? { name: source.name, color: "blue" }} state="happy" size={small ? 20 : 36} motion="none" motionKey={0} animated={false} />;
  }
  const members = groupMemberFaces(source.memberIds, faces);
  return members.length
    ? <GroupChatAvatar members={members} size={small ? "xs" : "rail"} state="happy" />
    : <Users size={small ? 16 : 22} aria-hidden="true" className="text-ink-secondary" />;
}

function rowAction(row: InboxRow): LocaleKey {
  switch (answerKindOf(row)) {
    case "question": return choicesLine(row) ? "inbox.activity.choose" : "inbox.activity.answer";
    case "reply": return "chat.reply";
    case "approval": return "inbox.activity.review";
    case "sign-in": return "inbox.activity.signIn";
    case "connect": return "inbox.activity.view";
    case "password": return "inbox.activity.provide";
    default: return row.kind === "result" ? "inbox.activity.report" : "inbox.activity.view";
  }
}

type RowProps = Pick<InboxWorkbenchProps, "now" | "faces" | "openThread" | "held" | "onActionRow" | "onJumpThread" | "onUnpinThread"> & { onOpenRow(row: InboxRow): void };

export function ActivityRow({ item, actions }: { item: ActivityItem; actions: RowProps }) {
  const { content, section, at, pin, unread } = item;
  const { faces, now, onOpenRow, onJumpThread, onActionRow, onUnpinThread } = actions;
  const row = "row" in content ? content.row : undefined;
  const entry = "entry" in content ? content.entry : undefined;
  const waiting = section === "waiting";
  const working = section === "working";
  const current = entry ? isOpenThread(entry, actions.openThread) : row?.id === actions.held;
  const question = row?.kind === "ask" && row.card && !row.card.tool ? singleQuestion(row) : null;
  const title = "row" in content ? question?.question.trim() || headlineOf(content.row) : localizedTaskTitle(content.entry.task.title);
  const name = "row" in content ? senderLabel(content.row) : attentionOwnerName(content.entry);
  const action = row ? rowAction(row) : working && !entry?.task.waitingForTeammates ? "inbox.activity.progress" : waiting ? "inbox.activity.view" : "inbox.activity.chat";
  const when = threadUpdatedLabel(at, now);
  const status = entry && working
    ? entry.task.waitingForTeammates ? t("inbox.activity.teammate")
      : entry.task.queued && !entry.task.busy && entry.task.activity !== "working" ? t("inbox.activity.queued")
      : entry.task.handoff ? attentionRowStatus(entry.task).label : null
    : row && (row.reason || row.kind === "notice") ? reasonOf(row) : null;
  const hint = [title, name, status, row && placeOf(row), row && choicesLine(row), when].filter(Boolean).join(" · ");
  const menu: SidebarMenuItem[] = row ? quickActions(row).filter(key => key !== "open" || row.replies || row.tab === "needs-you").map(key => {
    const { Icon, label } = ACTION_LOOK[key];
    return { key, icon: <Icon size={16} />, label: t(key === "close" ? "inbox.action.closeQuestion" : label), onSelect: () => key === "reply" ? onOpenRow(row) : onActionRow(row, key) };
  }) : [];
  if (pin && row) {
    menu.push({ key: "pinned", label: t("inbox.activity.pinnedOpen"), icon: <Pin size={16} />, onSelect: () => onJumpThread(pin) });
    menu.push({ key: "unpin", label: t("sidebar.bot.unpin"), icon: <PinOff size={16} />, onSelect: () => onUnpinThread(pin) });
  }

  return (
    <div data-inbox-row={row?.id} data-tab={row?.tab} data-unread={unread ? "" : undefined}
      data-inbox-current={current ? "" : undefined} data-inbox-pinned={pin ? "" : undefined}
      className={cn("flex min-w-0 items-center gap-1 pe-2 hover:bg-ink/[0.03] @lg:pe-4", current && "bg-raised")}>
      <button type="button" data-workbench-thread={entry?.task.threadId} data-open-thread={current || undefined}
        data-pinned-row={pin ? "" : undefined} aria-current={current ? "page" : undefined} title={hint}
        onClick={() => "row" in content ? onOpenRow(content.row) : onJumpThread(content.entry)}
        className={cn("flex min-w-0 flex-1 cursor-pointer items-center gap-2 py-4 ps-3 pe-1 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus @lg:gap-4 @lg:ps-6 @lg:pe-2",
          waiting ? "min-h-22 @max-md:grid @max-md:grid-cols-[2rem_minmax(0,1fr)_auto] @max-md:gap-y-1 @max-md:py-3" : "min-h-19")}>
        <span data-workbench-avatar={entry?.kind} className={cn("relative flex size-9 shrink-0 items-center justify-center", waiting && "@max-md:row-span-2 @max-md:self-start")}>
          {row ? <InboxSender from={row.from} size={36} /> : item.source && <ActivityAvatar source={item.source} faces={faces} />}
          {unread && <span role="img" aria-label={t("task.unread")} data-inbox-unread-dot="" className="absolute end-0 top-0 size-2 rounded-full bg-accent ring-2 ring-app" />}
        </span>
        <span className={cn("min-w-0 flex-1", waiting && "@max-md:contents")}>
          <span data-inbox-subject="" data-pinned-title={pin ? "" : undefined} className={cn("line-clamp-2 text-ink [overflow-wrap:anywhere]",
            waiting ? "col-span-2 text-[15px] font-semibold leading-6 @md:text-[16px]" : "text-[15px] font-medium leading-6")}>{title}</span>
          <span className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] leading-[18px] text-ink-secondary @md:gap-x-2 @md:text-[13px]">
            {pin && <Pin size={12} aria-label={t("sidebar.pinnedThreads.title")} />}
            <span data-inbox-from="" className="max-w-full truncate">{name}</span>
            {status && <span data-inbox-reason="" className="max-w-full truncate">{status}</span>}
            {when && <time className="shrink-0 tabular-nums" data-finished-when={section === "recent" ? "" : undefined}
              dateTime={new Date(at).toISOString()} title={formatUpdatedAt(at)}>·&nbsp; {when}</time>}
          </span>
        </span>
        <span className={cn("flex shrink-0 items-center gap-1 text-[13px] font-medium", waiting
          ? "justify-center rounded-full bg-ink/[0.055] px-3 py-1.5 text-ink @md:max-w-[34%] @md:py-2 @lg:min-w-19"
          : "text-ink-secondary")}>
          <span className={waiting ? "truncate" : "sr-only @lg:not-sr-only"}>{t(action)}</span>
          {!waiting && <ChevronRight size={15} aria-hidden="true" className="rtl:rotate-180" />}
        </span>
      </button>
      {pin && !row && <button type="button" data-inbox-unpin aria-label={t("sidebar.bot.unpin")} title={t("sidebar.bot.unpin")}
        onClick={() => onUnpinThread(pin)} className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-secondary hover:bg-raised touch:size-10">
        <PinOff size={15} aria-hidden="true" />
      </button>}
      {menu.length > 0 && <SidebarPopoverMenu items={menu} ariaLabel={t("inbox.activity.more")} placement="above" align="end"
        triggerLabel={t("inbox.activity.more") + " · " + title} triggerTitle={t("inbox.activity.more")}
        triggerClassName="flex size-8 items-center justify-center rounded-full text-ink-secondary hover:bg-raised touch:size-10"
        renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />} />}
    </div>
  );
}
