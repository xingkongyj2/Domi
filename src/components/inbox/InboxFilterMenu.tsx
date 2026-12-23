import { useRef, useState } from "react";
import { Check, SlidersHorizontal } from "lucide-react";
import { usePopoverDismiss } from "@/hooks/use-popover-dismiss";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import type { LocaleKey } from "@/locales";
import type { BotFace } from "../SidebarBotActivity";
import { ActivityAvatar } from "./ActivityRow";
import { allActivity, inScope, type ActivityFilter, type ActivityItem, type ActivitySource, type WorkbenchScope } from "./inbox-workbench";

const scopes: Record<WorkbenchScope, LocaleKey> = {
  all: "inbox.workbench.all", waiting: "inbox.activity.waiting", working: "inbox.workbench.working",
  recent: "inbox.activity.recent", finished: "inbox.workbench.finished",
};
const readOptions = { all: "inbox.filter.readAll", unread: "inbox.filter.unreadOnly", read: "inbox.filter.readOnly" } as const;
const option = "flex w-full min-w-0 items-center justify-between gap-1 rounded-lg px-2 py-2 text-start text-[13px] text-ink-secondary hover:bg-ink/[0.04] aria-pressed:bg-ink/[0.07] aria-pressed:font-medium aria-pressed:text-ink touch:min-h-11";
const heading = "mb-1 mt-3 px-2 text-[12px] font-medium text-ink-secondary";

function FilterOptions({ filter, items, faces, change }: FilterProps) {
  const sources = new Map<string, ActivitySource & { count: number }>();
  for (const { source } of items) {
    if (!source) continue;
    const old = sources.get(source.key);
    sources.set(source.key, { ...(old?.memberIds?.length ? old : source), count: (old?.count ?? 0) + 1 });
  }
  const owners = [...sources.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const unread = items.filter(item => item.unread).length;
  return (
    <>
      <div className="flex items-center justify-between px-2">
        <span className="text-[14px] font-semibold">{t("inbox.filter.button")}</span>
        <button type="button" data-inbox-filter-reset onClick={() => change(allActivity)}
          className="rounded-lg px-2 py-1 text-[13px] text-accent-text hover:bg-raised">{t("inbox.filter.reset")}</button>
      </div>
      <p className={heading}>{t("inbox.activity.section")}</p>
      <div className="grid grid-cols-2 gap-1">
        {(Object.keys(scopes) as WorkbenchScope[]).map(key =>
          <button type="button" key={key} data-workbench-scope={key} aria-pressed={filter.scope === key} className={option}
            onClick={() => change({ ...filter, scope: filter.scope === key ? "all" : key })}>
            <span>{t(scopes[key])}</span>
            <span className="text-[12px] tabular-nums">{items.filter(item => inScope(item, key)).length}</span>
          </button>)}
      </div>
      <p className={heading}>{t("inbox.filter.readState")}</p>
      <div className="flex gap-1" role="group" aria-label={t("inbox.filter.readState")}>
        {(Object.keys(readOptions) as ActivityFilter["read"][]).map(key =>
          <button type="button" key={key} data-workbench-read={key} aria-pressed={filter.read === key}
            className={cn(option, "justify-center")} onClick={() => change({ ...filter, read: key })}>
            {t(readOptions[key])}
            {key === "unread" && unread > 0 && <span data-workbench-unread-count className="tabular-nums">{unread}</span>}
          </button>)}
      </div>
      {(filter.pinned || items.some(item => item.pin)) && (
        <label className="mt-2 flex items-center gap-2 px-2 py-2 text-[13px]">
          <input type="checkbox" checked={filter.pinned} onChange={event => change({ ...filter, pinned: event.target.checked })} />
          {t("inbox.activity.pinned")}
        </label>
      )}
      {owners.length > 0 && (
        <>
          <p className={heading}>{t("inbox.activity.source")}</p>
          <button type="button" data-workbench-source="" aria-pressed={!filter.owner} className={option}
            onClick={() => change({ ...filter, owner: "" })}>{t("inbox.workbench.allSources")}{!filter.owner && <Check size={14} aria-hidden="true" />}</button>
          {owners.map(source => (
            <button type="button" key={source.key} data-workbench-source={source.key} aria-pressed={source.key === filter.owner}
              className={cn(option, "gap-2")} onClick={() => change({ ...filter, owner: filter.owner === source.key ? "" : source.key })}>
              <ActivityAvatar source={source} faces={faces} small />
              <span className="min-w-0 flex-1 truncate">{source.name}</span>
              <span className="tabular-nums">{source.count}</span>
            </button>
          ))}
        </>
      )}
    </>
  );
}

interface FilterProps {
  filter: ActivityFilter;
  items: ActivityItem[];
  faces: BotFace[];
  change(next: ActivityFilter): void;
}

export function InboxFilterMenu(props: FilterProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  usePopoverDismiss(open, rootRef, () => setOpen(false));
  const { scope, read, owner, pinned } = props.filter;
  const count = [scope !== "all", read !== "all", owner, pinned].filter(Boolean).length;
  return (
    <div ref={rootRef} className="relative shrink-0" onKeyDown={event => {
      if (open && event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    }} onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button type="button" ref={trigger} data-inbox-filter-trigger aria-haspopup="dialog" aria-expanded={open}
        onClick={() => setOpen(!open)} className={cn("flex h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-ink-secondary hover:bg-raised touch:h-11",
          (open || count > 0) && "bg-composer text-ink shadow-(--shadow-float)")}>
        <SlidersHorizontal size={16} aria-hidden="true" />{t("inbox.filter.button")}
        {count > 0 && <span data-inbox-filter-active-count className="tabular-nums">{count}</span>}
      </button>
      {open && <div role="dialog" aria-label={t("inbox.filter.button")} data-inbox-filter-popover
        className="absolute end-0 top-full z-40 mt-2 max-h-[min(60dvh,32rem)] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl bg-menu p-3 text-ink shadow-(--shadow-float) ring-1 ring-ink/[0.08]">
        <FilterOptions {...props} />
      </div>}
    </div>
  );
}
