import { useMemo, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, Pin, PinOff, Search, X } from "lucide-react";
import type { InboxRow } from "../../../shared/inbox";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { useHomeTab } from "@/state/inbox";
import type { AttentionThread, BotFace, OpenThread } from "../SidebarBotActivity";
import { WorkspaceTabRow } from "../ToolPageShell";
import { TuanziMascot } from "../tuanzi/TuanziMascot";
import { ActivityRow } from "./ActivityRow";
import { HomeOverview } from "./HomeOverview";
import { HomeTopTabs } from "./HomeTopTabs";
import { InboxReading } from "./InboxReading";
import { InboxFilterMenu } from "./InboxFilterMenu";
import { setAttentionPinned, useAttentionPinned } from "./attention-pinned";
import type { QuickAction } from "./inbox-view";
import { activityItems, allActivity, isSettled, matchesActivity, type ActivityItem, type ActivitySection } from "./inbox-workbench";

const sections = ["waiting", "working", "recent"] as const;
const titles = { waiting: "inbox.activity.waiting", working: "inbox.workbench.working", recent: "inbox.activity.recent" } as const;
const initialUpdates = 3;
const quietButton = "inline-flex min-h-8 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-[13px] text-ink-secondary hover:bg-raised hover:text-ink touch:min-h-11";

export interface InboxWorkbenchProps {
  view: Parameters<typeof InboxReading>[0]["view"] | null;
  reading: InboxRow | undefined;
  readPosition: { index: number; count: number } | null;
  onStep: (by: -1 | 1) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  now: number;
  held: string | null;
  marked: string | null;
  onUndo: () => void;
  hasUnread: boolean;
  markingAll: boolean;
  onMarkAllRead: () => void;
  inboxRows: InboxRow[];
  doneRows: InboxRow[];
  pinnedRows: AttentionThread[];
  activeEntries: AttentionThread[];
  finishedEntries: AttentionThread[];
  faces: BotFace[];
  openThread: OpenThread | undefined;
  onOpenRow: (row: InboxRow, order: string[]) => void;
  onActionRow: (row: InboxRow, action: QuickAction) => void;
  onJumpThread: (entry: AttentionThread) => void;
  onUnpinThread: (entry: AttentionThread) => void;
}

export function InboxWorkbench(props: InboxWorkbenchProps) {
  const { view, reading, readPosition, onStep, onKeyDown, now, marked, onUndo, hasUnread, markingAll, onMarkAllRead,
    inboxRows, doneRows, pinnedRows, activeEntries, finishedEntries, faces, onOpenRow, onJumpThread } = props;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(allActivity);
  const [expanded, setExpanded] = useState(false);
  const [showDone, setShowDone] = useState<boolean>();
  const pinnedActive = useAttentionPinned();
  const homeTab = useHomeTab();
  const showReading = !!reading && !!view;
  const items = useMemo(() => activityItems(inboxRows, doneRows, pinnedRows, activeEntries, finishedEntries),
    [inboxRows, doneRows, pinnedRows, activeEntries, finishedEntries]);
  const pending = items.filter(item => item.section === "waiting").length;
  const filtered = filter.scope !== "all" || filter.read !== "all" || !!filter.owner || filter.pinned || !!query.trim();
  const grouped: Record<ActivitySection, ActivityItem[]> = { waiting: [], working: [], recent: [] };
  const history: ActivityItem[] = [];
  for (const item of items) {
    if (!matchesActivity(item, filter, query)) continue;
    if (isSettled(item)) history.push(item);
    else grouped[item.section].push(item);
  }
  const visible = sections.filter(key => grouped[key].length || (key === "recent" && history.length));
  const first = visible[0];
  const last = visible.at(-1);
  const historyOpen = showDone ?? filtered;
  const changeFilter = (next: typeof filter) => {
    setFilter(next);
    setExpanded(false);
    setShowDone(undefined);
  };
  const clear = () => {
    changeFilter(allActivity);
    setQuery("");
  };
  const heading = (key: ActivitySection) => (
    <h2 className="flex min-w-0 items-center gap-2 text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">
      <span className="truncate">{t(titles[key])}</span>
      {key === "waiting" && <span data-inbox-tab-count className="rounded-full bg-warning/10 px-2 text-[13px] font-medium leading-5 tabular-nums text-warning">{grouped.waiting.length}</span>}
    </h2>
  );
  const controls = (key: ActivitySection) => (
    <>
      {key === "working" && <button type="button" data-inbox-pin aria-pressed={pinnedActive}
        title={t(pinnedActive ? "inbox.activity.unpin" : "inbox.activity.pin")}
        aria-label={t(pinnedActive ? "inbox.activity.unpin" : "inbox.activity.pin")}
        className={quietButton} onClick={() => setAttentionPinned(!pinnedActive)}>
        {pinnedActive ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />}
      </button>}
      {hasUnread && key === last && <button type="button" data-inbox-mark-all onClick={onMarkAllRead}
        title={t("inbox.activity.allRead")} disabled={markingAll} className={cn(quietButton, "disabled:opacity-50")}>
        {t("inbox.markAllRead")}
      </button>}
    </>
  );
  const preview = filtered ? grouped.recent : grouped.recent.filter((item, index) => index < initialUpdates || item.pin || item.unread);
  const recentRows = expanded ? grouped.recent : preview;
  const openVisible = (row: InboxRow) => {
    const order = [...grouped.waiting, ...recentRows].flatMap(item => "row" in item.content ? [item.content.row.id] : []);
    onOpenRow(row, order);
  };
  const actions = { ...props, onOpenRow: openVisible };
  const line = (item: ActivityItem) => <ActivityRow item={item} key={item.key} actions={actions} />;
  const section = (key: ActivitySection) => {
    const recent = key === "recent";
    const rows = grouped[key];
    const more = recent && preview.length < rows.length;
    const shown = recent ? recentRows : rows;
    return (
      <section key={key} aria-label={t(titles[key])} data-inbox-list={key === "waiting" ? "" : undefined}
        data-inbox-active={key === "working" ? "" : undefined} data-inbox-finished={recent ? "" : undefined}>
        {key !== first && <div className="mb-3 flex items-center justify-between gap-2">{heading(key)}{controls(key)}</div>}
        <div className="workspace-card divide-y divide-ink/[0.06] overflow-hidden">
          {shown.map(line)}
          {more && <button type="button" data-inbox-earlier aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
            className="flex min-h-12 w-full items-center justify-center gap-1 text-[13px] text-ink-secondary hover:bg-ink/[0.03]">
            {t(expanded ? "inbox.activity.less" : "inbox.activity.older")}
            <ChevronDown size={15} aria-hidden="true" className={cn(expanded && "rotate-180")} />
          </button>}
          {recent && history.length > 0 && <div data-inbox-done className="divide-y divide-ink/[0.06]">
            <button type="button" data-inbox-done-toggle aria-expanded={historyOpen} onClick={() => setShowDone(!historyOpen)}
              className="flex min-h-12 w-full items-center justify-center gap-2 text-[13px] text-ink-secondary hover:bg-ink/[0.03]">
              <Check size={15} aria-hidden="true" />{t("inbox.activity.history")}<span className="tabular-nums">{history.length}</span>
              <ChevronDown size={15} aria-hidden="true" className={cn(historyOpen && "rotate-180")} />
            </button>
            {historyOpen && history.map(line)}
          </div>}
        </div>
      </section>
    );
  };

  return (
    <main aria-label={t("inbox.panel.title")} data-inbox-panel="page"
      data-workspace-layout={showReading ? undefined : "cards"} data-look="inbox" onKeyDown={onKeyDown}
      className={cn("flex h-full min-w-0 flex-1 flex-col overflow-hidden", showReading ? "bg-app" : "bg-transparent")}>
      <WorkspaceTabRow className={showReading ? undefined : "md:box-content md:pe-(--workspace-gap) md:pt-(--workspace-top-gap)"}>
        <HomeTopTabs pending={pending} />
      </WorkspaceTabRow>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {showReading ? (
          <div className="mx-auto flex min-h-0 w-full max-w-[780px] flex-1 flex-col px-4 py-3 sm:px-8">
            <InboxReading view={view} row={reading} now={now} position={readPosition} onStep={onStep} closeOnOpen />
          </div>
        ) : (
          <div key={homeTab} className="min-h-0 flex-1 overflow-y-auto max-md:[scrollbar-gutter:stable]">
            <div className="@container mx-auto flex min-h-full w-full max-w-[1080px] flex-col gap-5 px-4 pb-12 pt-2 xl:px-6">
              {homeTab === "workspace" ? (
                <HomeOverview now={now} entries={[...pinnedRows, ...activeEntries, ...finishedEntries]} rows={inboxRows} onJump={onJumpThread} onOpen={row => onOpenRow(row, inboxRows.map(item => item.id))} />
              ) : items.length || filtered ? (
                <div data-home-activity-panel="" className="mx-auto w-full max-w-[880px]">
                  <div className="mb-3 flex flex-wrap items-center gap-1 @lg:gap-2">
                    {first ? heading(first) : <h2 className="text-[17px] font-semibold text-ink">{t("inbox.activity.found")}</h2>}
                    <div className="ms-auto flex min-w-0 items-center gap-1 @lg:gap-2">
                      <label className={cn("flex h-9 min-w-0 cursor-text items-center justify-center rounded-lg px-2 text-ink-secondary focus-within:ring-2 focus-within:ring-focus touch:h-11 @lg:gap-2 @lg:bg-ink/[0.045] @lg:px-3",
                        query ? "gap-2 bg-ink/[0.045]" : "focus-within:gap-2 focus-within:bg-ink/[0.045]")}>
                        <Search size={16} aria-hidden="true" className="shrink-0" />
                        <input type="search" data-workbench-search value={query} placeholder={t("inbox.activity.search")} aria-label={t("inbox.activity.search")}
                          onChange={event => { setQuery(event.target.value); setShowDone(undefined); setExpanded(false); }}
                          className={cn("min-w-0 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-tertiary @lg:w-40", query ? "w-32" : "w-0 focus:w-32 @lg:focus:w-40")} />
                      </label>
                      <InboxFilterMenu filter={filter} items={items} faces={faces} change={changeFilter} />
                    </div>
                  </div>
                  {((filtered && first) || first === "working" || (first === last && hasUnread) || (pinnedActive && !grouped.working.length)) && (
                    <div className="mb-2 flex flex-wrap items-center justify-end gap-1">
                      {filtered && <button type="button" onClick={clear} className={cn(quietButton, "me-auto")}>
                        <X size={14} aria-hidden="true" />{t("inbox.filter.clear")}
                      </button>}
                      {first && controls(first)}
                      {pinnedActive && !grouped.working.length && <button type="button" data-inbox-pin className={quietButton}
                        aria-label={t("inbox.activity.unpin")} title={t("inbox.activity.unpin")} onClick={() => setAttentionPinned(false)}>
                        <PinOff size={15} aria-hidden="true" />
                      </button>}
                    </div>
                  )}
                  {first ? <div className="space-y-6">{visible.map(section)}</div> : (
                    <div data-inbox-filter-empty className="workspace-card flex flex-col items-center gap-3 px-6 py-10 text-center">
                      <Search size={22} aria-hidden="true" className="text-ink-secondary" />
                      <p role="status" className="text-[14px] text-ink-secondary">{t("inbox.activity.none")}</p>
                      <button type="button" onClick={clear} className="ui-button ui-button-secondary">{t("inbox.filter.clear")}</button>
                    </div>
                  )}
                </div>
              ) : (
                <div data-home-activity-empty="" className="workspace-card mx-auto flex min-h-56 w-full max-w-[880px] flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                  <TuanziMascot variant="mix-purple-bell-plain-fur" size={56} animated={false} trackPointer={false} />
                  <h2 className="text-[17px] font-semibold text-ink">{t("inbox.activity.empty")}</h2>
                  <p className="text-[14px] leading-6 text-ink-secondary">{t("inbox.activity.hint")}</p>
                </div>
              )}
            </div>
          </div>
        )}
        {marked && (
          <p role="status" data-inbox-marked className="flex shrink-0 items-center justify-center gap-2 border-t border-ink/[0.06] px-3 py-2.5 text-[13px] text-ink-tertiary">
            {t("inbox.markedRead")}<span aria-hidden="true">·</span>
            <button type="button" data-inbox-undo onClick={onUndo} className="font-medium text-accent-text hover:underline">
              {t("common.undo")}
            </button>
          </p>
        )}
      </div>
    </main>
  );
}
