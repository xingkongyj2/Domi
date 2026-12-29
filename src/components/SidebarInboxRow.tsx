import { SidebarNavRow } from "./SidebarNavRow";
import { NavigationIcon } from "@/components/NavigationIcon";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { closeInbox, openInbox, readInboxLine, useInboxPanel, useInboxSupport, useInboxView, type InboxPage } from "@/state/inbox";
import { useStoreSelector } from "@/state/store-select";
import { activityUnread, forYouCount } from "./inbox/inbox-view";
import { inboxAttentionEntries, unreadConversations } from "./inbox/InboxActive";

function useInboxNavigation(page: InboxPage, onOpened?: () => void) {
  const support = useInboxSupport();
  const { open, reading, tab = "workspace" } = useInboxPanel();
  const active = open && tab === page;
  const toggle = () => {
    if (!active) openInbox({ tab: page });
    else if (reading) readInboxLine(null);
    else closeInbox();
    onOpened?.();
  };
  return { active, toggle, supported: support !== "no" };
}

export function SidebarActivityButton() {
  const { supported, active, toggle } = useInboxNavigation("activity");
  const view = useInboxView();
  const needsAttention = useStoreSelector((state) => {
    if (forYouCount(view) || activityUnread(view)) return true;
    const entries = inboxAttentionEntries(state, view);
    return entries.some(({ task }) => task.activity === "waiting-on-you") || unreadConversations(entries, view) > 0;
  });
  if (!supported) return null;
  const label = t("home.tab.activity");
  return (
    <button type="button" data-sidebar-activity="" title={label}
      aria-label={needsAttention ? t("inbox.row.activity") : label}
      aria-current={active ? "page" : undefined}
      onClick={toggle}
      className="relative flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-secondary transition-colors duration-[120ms] hover:bg-ink/[0.05] hover:text-ink aria-[current=page]:bg-ink/[0.08] aria-[current=page]:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none touch:size-10">
      <NavigationIcon name="activity" />
      {needsAttention && <span data-inbox-activity="" aria-hidden="true" className="absolute end-1.5 top-1.5 size-1.5 rounded-full bg-accent" />}
    </button>
  );
}

export function SidebarInboxRow({ icons, large, compact = false, rail = false, running, onOpened }: {
  icons: boolean;
  large: boolean;
  compact?: boolean;
  rail?: boolean;
  running: boolean;
  onOpened?: () => void;
}) {
  const { supported, active, toggle } = useInboxNavigation("workspace", onOpened);
  const view = useInboxView();
  if (!supported) return null;
  const count = forYouCount(view);
  const shown = count > 9 ? "9+" : String(count);
  const label = count > 0 ? t("inbox.row.count", { count }) : t("inbox.panel.title");
  const iconsOnly = rail || icons;
  const badge = rail ? (
    count > 0 && <span aria-hidden="true" data-inbox-count="" className="absolute end-1.5 top-1.5 size-1.5 rounded-full bg-ink" />
  ) : count > 0 ? (
    <span aria-hidden="true" data-inbox-count="" className={cn(
      "flex h-[18px] min-w-5 items-center justify-center rounded-full bg-inset px-1.5 text-[11px] font-semibold tabular-nums text-ink-secondary",
      icons && "absolute -end-0.5 -top-0.5 bg-warning text-panel",
    )}>{shown}</span>
  ) : null;

  const row = (
    <SidebarNavRow
      data-sidebar-inbox={count}
      aria-label={label}
      title={label}
      aria-pressed={active}
      active={active}
      iconsOnly={iconsOnly}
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
