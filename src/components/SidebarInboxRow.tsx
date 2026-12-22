import { SidebarNavRow } from "./SidebarNavRow";
import { NavigationIcon } from "@/components/NavigationIcon";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { closeInbox, openInbox, readInboxLine, useInboxPanel, useInboxSupport, useInboxView } from "@/state/inbox";
import { useStore } from "@/state/store";
import { activityUnread, forYouCount } from "./inbox/inbox-view";
import { inboxAttentionEntries, unreadConversations } from "./inbox/InboxActive";

export function SidebarInboxRow({ icons, large, compact = false, rail = false, running, onOpened }: {
  icons: boolean;
  large: boolean;
  compact?: boolean;
  rail?: boolean;
  running: boolean;
  onOpened?: () => void;
}) {
  const support = useInboxSupport();
  const view = useInboxView();
  const { state } = useStore();
  const { open, reading } = useInboxPanel();
  if (support === "no") return null;
  const count = forYouCount(view);
  const activity = count === 0 && (activityUnread(view) || unreadConversations(inboxAttentionEntries(state, view), view) > 0);
  const shown = count > 9 ? "9+" : String(count);
  const label = count > 0 ? t("inbox.row.count", { count }) : activity ? t("inbox.row.activity") : t("inbox.panel.title");
  const toggle = () => {
    if (open) {
      if (reading) readInboxLine(null);
      else closeInbox();
    } else {
      openInbox();
      onOpened?.();
    }
  };
  const iconsOnly = rail || icons;
  const badge = rail ? (
    (count > 0 || activity) && <span aria-hidden="true" data-inbox-count={count > 0 ? "" : undefined}
      className={cn("absolute end-1.5 top-1.5 size-1.5 rounded-full", count > 0 ? "bg-ink" : "bg-accent")} />
  ) : count > 0 ? (
    <span aria-hidden="true" data-inbox-count="" className={cn(
      "flex h-[18px] min-w-5 items-center justify-center rounded-full bg-inset px-1.5 text-[11px] font-semibold tabular-nums text-ink-secondary",
      icons && "absolute -end-0.5 -top-0.5 bg-warning text-panel",
    )}>{shown}</span>
  ) : activity && <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full bg-accent", icons && "absolute end-1 top-1")} />;

  const row = (
    <SidebarNavRow
      data-sidebar-inbox={count}
      data-inbox-activity={activity ? "" : undefined}
      aria-label={label}
      title={label}
      aria-pressed={open}
      active={open}
      iconsOnly={iconsOnly}
      emphasized={activity}
      label={t("inbox.panel.title")}
      className={icons && !rail ? "mb-1 size-[46px]" : undefined}
      icon={() => (
        <>
          <NavigationIcon name="home" size={rail || compact ? 16 : icons ? 20 : large ? 17 : 16} />
          {running && <span data-inbox-running="" aria-hidden="true"
            className="absolute -bottom-0.5 -end-0.5 size-2 rounded-full border border-panel bg-success" />}
        </>
      )}
      trailing={badge}
      onClick={toggle}
    />
  );
  return iconsOnly ? row : <div className="px-3 pb-1">{row}</div>;
}
