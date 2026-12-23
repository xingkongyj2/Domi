import { CalendarDays, Check, ChevronDown, Ellipsis, Folder, FolderPlus, Inbox, ListChecks, Pencil, Plus, Search, SlidersHorizontal, Sun, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { SidebarPopoverMenu, type SidebarMenuItem } from "@/components/SidebarPopoverMenu";
import { FLOAT_SURFACE } from "@/components/elevated";
import { TuanziMascot } from "@/components/tuanzi/TuanziMascot";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { captionChrome, useDesktopCapabilities } from "@/components/DesktopCapabilities";
import { TOOL_PAGE_TITLE, ToolPageActions, ToolPageHeaderFrame } from "@/components/ToolPageShell";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { TODO_LIMITS, type Todo } from "../../../shared/todos";
import { filters, type TodoSort, type TodoView } from "./todo-list";

export function TodoToolbar({ onHabit, onSearch, searching, disabled, onAdd, habit, calendar, onCalendar,
  addRef, searchLabel, completed, children, options }: {
  children: ReactNode;
  options: ReactNode;
  searchLabel: string;
  completed: boolean;
  addRef: Ref<HTMLButtonElement>;
  calendar: boolean;
  onCalendar: () => void;
  onHabit: (value: boolean) => void;
  onSearch: () => void;
  searching: boolean;
  disabled: boolean;
  onAdd: (asHabit: boolean) => void;
  habit: boolean;
}) {
  const { capabilities } = useDesktopCapabilities();
  const { noDragStyle } = captionChrome(capabilities.windowChrome);
  const modules = [
    { label: t("todos.list"), action: t("todos.new"), character: TUANZI_PRESETS.travel, isHabit: false },
    { label: t("todos.habits"), action: t("todos.newHabit"), character: TUANZI_PRESETS.habits, isHabit: true },
  ];
  const add = modules[habit ? 1 : 0].action;
  return <ToolPageHeaderFrame className="todo-header">
    <h1 className={cn(TOOL_PAGE_TITLE, "todo-tabs rounded-full bg-inset")} style={noDragStyle}
      data-view={calendar ? "calendar" : habit ? "habits" : "list"}>
      <span aria-hidden="true" className={cn(FLOAT_SURFACE, "todo-tab-highlight rounded-full")} />
      {modules.map(({ label, character, isHabit }) => {
        const active = !calendar && isHabit === habit;
        return <button type="button" key={character} aria-pressed={active} className="relative rounded-full"
          onClick={() => onHabit(isHabit)}>
          <TuanziMascot size={28} variant={character} mood={active && completed ? "happy" : "idle"}
            animated={false} trackPointer={false} className="todo-mascot" />
          {label}
        </button>;
      })}
    </h1>
    <div className="todo-tools" style={noDragStyle}>
      {children}
      <ToolPageActions>
        <button type="button" className="ui-icon-button todo-calendar-toggle" aria-pressed={calendar}
          aria-label={t("todos.calendar")} title={t(calendar ? "todos.exitCalendar" : "todos.calendar")} onClick={onCalendar}>
          <CalendarDays size={16} aria-hidden="true" />
        </button>
        <button type="button" aria-label={searchLabel} title={searchLabel} aria-expanded={searching}
          className={cn("ui-icon-button", searching && "bg-ink/[0.06]")} onClick={onSearch}>
          <Search size={16} aria-hidden="true" />
        </button>
        {options}
        {calendar ? <SidebarPopoverMenu ariaLabel={t("common.add")} triggerTitle={t("common.add")} align="end" width={208}
          triggerClassName="ui-button ui-button-primary todo-new"
          renderTrigger={() => <Plus size={16} aria-hidden="true" />}
          items={modules.map(({ action, character, isHabit }) => ({
            key: character, label: action, disabled, onSelect: () => onAdd(isHabit),
            icon: <TuanziMascot size={20} variant={character} animated={false} trackPointer={false} />,
          }))} /> :
          <button ref={addRef} type="button" className="ui-button ui-button-primary todo-new" onClick={() => onAdd(habit)} aria-label={add} title={add} disabled={disabled}>
            <Plus size={16} aria-hidden="true" />
          </button>}
      </ToolPageActions>
    </div>
  </ToolPageHeaderFrame>;
}

const viewLabel = (key: TodoView) => t(key === "open" ? "todos.all" : `todos.${key}`);

export function TodoOptions({ group, groups, onGroup, editGroup, disabled, view, onView, sort, setSort, onSelect, selecting }: {
  group: string;
  groups: string[];
  onGroup: (name: string) => void;
  editGroup: (kind: "new" | "rename" | "remove") => void;
  disabled: boolean;
  view?: TodoView;
  onView: (view: TodoView) => void;
  sort?: TodoSort;
  setSort: (sort: TodoSort) => void;
  onSelect: () => void;
  selecting: boolean;
}) {
  const sorts = { date: "todos.sortDate", priority: "todos.sortPriority", newest: "todos.sortNewest", manual: "todos.sortManual" } as const;
  const items: SidebarMenuItem[] = [
    { key: "groups", icon: <Folder size={16} aria-hidden="true" />, label: t("todos.groups"), onSelect: () => {},
      submenu: [
        { key: "all", label: t("todos.allGroups"), checked: !group, active: !group, onSelect: () => onGroup("") },
        ...groups.map((name) => ({ key: `list:${name}`, label: name, title: name, active: name === group, checked: name === group,
          onSelect: () => onGroup(name) })),
        { key: "add", icon: <FolderPlus size={16} aria-hidden="true" />, label: t("todos.newGroup"), disabled,
          separatorBefore: true, onSelect: () => editGroup("new") },
        ...(group ? [
          { key: "rename", label: t("todos.renameGroup"), disabled, icon: <Pencil size={16} aria-hidden="true" />, onSelect: () => editGroup("rename") },
          { key: "remove", label: t("todos.removeGroup"), disabled, icon: <Trash2 size={16} aria-hidden="true" />, onSelect: () => editGroup("remove") },
        ] : []),
      ] },
  ];
  if (sort) items.push({ key: "sort", label: t("todos.sort"), icon: <SlidersHorizontal size={16} aria-hidden="true" />,
    onSelect: () => {}, submenu: (Object.keys(sorts) as TodoSort[]).map((key) => ({
      key, checked: sort === key, trailing: sort === key && <Check size={14} aria-hidden="true" />,
      label: t(sorts[key]), onSelect: () => setSort(key),
    })) });
  items.push({ key: "batch", label: t(selecting ? "common.cancel" : "todos.multi"), icon: <ListChecks size={16} aria-hidden="true" />,
    onSelect, disabled });
  if (view) items.push(...filters.map((key, i) => ({
    key, label: viewLabel(key), active: view === key, onSelect: () => onView(key),
    separatorBefore: i === 0, heading: i === 0 ? t("todos.moreLists") : undefined,
  })));
  return <SidebarPopoverMenu ariaLabel={t("todos.options")} triggerTitle={t("todos.options")} width={208} align="end"
    triggerClassName="ui-icon-button" renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />} items={items} />;
}

export function TodoViews({ view, onView }: {
  view: TodoView;
  onView: (view: TodoView) => void;
}) {
  return <div className="todo-views" role="group" aria-label={t("todos.views")}>
    {view !== "today" && view !== "inbox" ?
      <button type="button" aria-pressed="true" className="rounded-md" onClick={() => onView("inbox")} title={t("todos.inbox")}>
        {viewLabel(view)}<X size={14} aria-hidden="true" />
      </button> :
      (["inbox", "today"] as const).map((key) => {
        const Icon = key === "inbox" ? Inbox : Sun;
        return <button type="button" key={key} className="rounded-md" aria-label={viewLabel(key)}
          aria-pressed={view === key} onClick={() => onView(key)}>
          <Icon size={16} aria-hidden="true" />{viewLabel(key)}
        </button>;
      })}
  </div>;
}

export function TodoGroupForm({ groups, original, save, close, disabled }: {
  groups: string[];
  original: string;
  save: (name: string) => void;
  close: () => void;
  disabled: boolean;
}) {
  const [text, setText] = useState(original);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.select(); }, []);
  const name = text.trim();
  const exists = name !== original && groups.includes(name);
  return <form className="mt-4 flex flex-wrap items-center gap-2" onSubmit={(event) => {
    event.preventDefault();
    if (name && !exists && name !== original) save(name);
  }}>
    <input ref={ref} type="text" aria-label={t("todos.groupName")} placeholder={t("todos.groupName")} dir="auto"
      className="h-9 min-w-28 flex-1 rounded-lg bg-inset px-3 ring-1 ring-hairline" value={text} readOnly={disabled}
      maxLength={TODO_LIMITS.list} onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => { if (event.key === "Escape" && !event.nativeEvent.isComposing) close(); }} />
    <button type="submit" className="ui-button ui-button-primary" disabled={disabled || !name || exists || name === original}>
      {t(original ? "common.save" : "todos.newGroup")}
    </button>
    <button type="button" className="ui-icon-button" aria-label={t("common.cancel")} onClick={close}><X size={16} aria-hidden="true" /></button>
    {exists && <div role="alert" className="w-full text-danger">{t("todos.groupExists")}</div>}
  </form>;
}

export function TodoBatch({ rows, picked, groups, select, close, apply, disabled }: {
  rows: Todo[];
  picked: Todo[];
  groups: string[];
  select: (ids: Set<string>) => void;
  close: () => void;
  apply: (action: "complete" | "today" | "tomorrow" | "remove" | "move", group?: string) => void;
  disabled: boolean;
}) {
  const all = picked.length === rows.length;
  const inactive = disabled || !picked.length;
  const canSchedule = !inactive && picked.every((item) => !item.checkIns && item.completedAt === null);
  return <div className="mt-4 flex flex-wrap items-center gap-1 rounded-xl bg-ink/[0.045] p-2 animate-msg-in motion-reduce:animate-none">
    <span className="px-2 tabular-nums">{t("todos.selected", { count: picked.length })}</span>
    <button type="button" className="ui-pill" onClick={() => select(new Set(all ? [] : rows.map((row) => row.id)))}>
      {t(all ? "todos.clearSelection" : "todos.selectAll")}
    </button>
    <button type="button" className="ui-pill" disabled={!canSchedule} onClick={() => apply("complete")}>{t("common.done")}</button>
    <button type="button" className="ui-pill" disabled={!canSchedule} onClick={() => apply("today")}>{t("todos.toToday")}</button>
    <button type="button" className="ui-pill" disabled={!canSchedule} onClick={() => apply("tomorrow")}>{t("todos.toTomorrow")}</button>
    <SidebarPopoverMenu ariaLabel={t("todos.moveTo")} width={224} align="end" triggerClassName="ui-pill"
      renderTrigger={() => <>{t("todos.moveTo")}<ChevronDown size={12} aria-hidden="true" /></>}
      items={["", ...groups].map((name) => ({ key: `list:${name}`, label: name || t("todos.ungrouped"), disabled: inactive, onSelect: () => apply("move", name) }))} />
    <button type="button" className="ui-pill hover:text-danger" disabled={inactive} onClick={() => apply("remove")}>{t("common.delete")}</button>
    <button type="button" className="ui-icon-button ms-auto" aria-label={t("common.cancel")} onClick={close}><X size={16} aria-hidden="true" /></button>
  </div>;
}
