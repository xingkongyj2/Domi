import { ChevronDown, CornerDownLeft, Ellipsis, Folder, Plus, Search, Trash2, Undo2, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ToolPage } from "@/components/ToolPageShell";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { TODO_LIMITS, type Todo, type TodoChange, type TodoDraft } from "../../../shared/todos";
import { HabitsPanel, HabitViews } from "./HabitsPanel";
import { CalendarDate, TodoCalendar } from "./TodoCalendar";
import { TodoEditor } from "./TodoEditor";
import { TodoRest } from "./TodoRest";
import { TodoRow } from "./TodoRow";
import { TodoBatch, TodoGroupForm, TodoOptions, TodoToolbar, TodoViews } from "./TodoToolbar";
import {
  calendarDays, completeTodo, createTodo, inView, matches, newDraft, onDay, reorder, startTimes, todoGroups,
  type TodoMode, type TodoSectionKey, type TodoSort, type TodoView,
} from "./todo-list";
import { useTodos } from "./use-todos";
import "./todos.css";

const modeKey = "domi.todos.view";

function initialMode(): TodoMode {
  try { return localStorage.getItem(modeKey) === "calendar" ? "calendar" : "list"; }
  catch { return "list"; }
}

function useDays() {
  const [days, setDays] = useState(() => calendarDays(Date.now()));
  useEffect(() => {
    const refresh = () => {
      const next = calendarDays(Date.now());
      if (next.today !== days.today) setDays(next);
    };
    const timer = setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [days]);
  return days;
}

function TodoSection({ title, count, children, warning, clear }: {
  title: string;
  count: number;
  children: ReactNode;
  warning?: boolean;
  clear?: () => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const id = useId();
  return <section className="todo-section">
    <div className="mb-1 flex min-h-7 items-center justify-between gap-2">
      <h2 className={cn("font-medium", warning ? "text-warning" : "text-ink-secondary")}>
        <button type="button" className="flex min-h-7 items-center gap-2 rounded-md touch:min-h-10"
          aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
          {title}<span className="text-xs tabular-nums text-ink-tertiary">{count}</span>
          <ChevronDown size={12} aria-hidden="true" className={cn("transition-transform duration-200 motion-reduce:transition-none", !expanded && "-rotate-90 rtl:rotate-90")} />
        </button>
      </h2>
      {clear && <button type="button" className="ui-pill hover:text-danger" onClick={clear}>
        <Trash2 size={14} aria-hidden="true" />{t("todos.clearDone")}
      </button>}
    </div>
    <ul id={id} hidden={!expanded} className="-mx-2 animate-fade-in motion-reduce:animate-none">{children}</ul>
  </section>;
}

function AnimatedRows({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || document.documentElement.dataset.reducedMotion === "true" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const next = new Map<string, number>();
    for (const row of root.querySelectorAll<HTMLElement>("[data-todo-id]")) {
      const id = row.dataset.todoId!;
      const top = row.offsetTop;
      const prior = previous.current.get(id);
      next.set(id, top);
      if (prior !== undefined && prior !== top && Math.abs(prior - top) < 240) {
        row.animate?.([{ transform: `translateY(${prior - top}px)` }, { transform: "none" }],
          { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      }
    }
    previous.current = next;
  });
  return <div ref={ref} className="todo-rows relative animate-msg-in motion-reduce:animate-none">{children}</div>;
}

export function TodosPage() {
  const days = useDays();
  const { items, groups, saving, failure, loadFailed, reload, commit, notice, dismissError, dismissNotice } = useTodos();
  const [habitTab, setHabitTab] = useState(false);
  const [archived, setArchived] = useState(false);
  const [mode, setMode] = useState(initialMode);
  const [date, setDate] = useState<string>();
  const [active, setView] = useState<TodoView>("inbox");
  const [list, setList] = useState("");
  const [calendarGroup, setCalendarGroup] = useState("");
  const [sort, setSort] = useState<TodoSort>("date");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [groupForm, setGroupForm] = useState<string>();
  const [selected, setSelected] = useState<Set<string>>();
  const [adding, setAdding] = useState<"start" | "end">();
  const [title, setTitle] = useState("");
  const [editor, setEditor] = useState<{ draft: TodoDraft; existing?: Todo }>();
  const quick = useRef<HTMLInputElement>(null);
  const addTrigger = useRef<HTMLButtonElement>(null);
  const inlineTrigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const day = date ?? days.today;
  const calendar = mode === "calendar";
  const habit = !calendar && habitTab;
  const searchLabel = t(calendar ? "todos.searchCalendar" : habit ? "todos.searchHabits" : "todos.searchAll");
  const filtering = !!query.trim();
  const disabled = !items || saving;
  const lists = useMemo(() => [...new Set([...(groups ?? []), ...(items ?? []).filter((item) => !item.checkIns).map((item) => item.list).filter(Boolean)])], [groups, items]);
  const selectedGroup = calendar ? calendarGroup : list;
  const group = lists.includes(selectedGroup) ? selectedGroup : "";
  const visibleItems = useMemo(() => (items ?? []).filter((item) =>
    (!group || (!item.checkIns && item.list === group)) && (!calendar || matches(item, query))), [calendar, group, items, query]);
  const defaults = calendar ? { ...newDraft("today", group, days), due: day, title } : { ...newDraft(active, group, days), title };
  const sections = useMemo(() => {
    if (calendar || habit) return new Map<TodoSectionKey, Todo[]>();
    if (filtering) {
      const results = (items ?? []).filter((item) => !item.checkIns && matches(item, query));
      return new Map(results.length ? [["results" as const, results]] : []);
    }
    return todoGroups(visibleItems, days, active, "", "", sort);
  }, [items, visibleItems, days, active, calendar, habit, filtering, query, sort]);
  const rows = (calendar ? visibleItems.filter((item) => onDay(item, day)) : [...sections.values()].flat())
    .filter((item) => !item.checkIns);
  const picked = rows.filter((item) => selected?.has(item.id));

  function reset() {
    setQuery("");
    setSearching(false);
    setSelected(undefined);
    setGroupForm(undefined);
    setAdding(undefined);
    scroller.current?.scrollTo?.({ top: 0 });
  }
  function choose(next: TodoView, name = "") {
    reset();
    setView(next);
    setList(name);
  }
  function changeArea(next: boolean) {
    if (!calendar && next === habit) return;
    if (calendar) changeMode("list");
    else reset();
    setHabitTab(next);
    setArchived(false);
  }
  function changeMode(next: TodoMode) {
    if (next === mode) return;
    reset();
    setDate(undefined);
    setCalendarGroup("");
    setMode(next);
    try { localStorage.setItem(modeKey, next); } catch {}
  }
  function openSearch() {
    reset();
    setSearching(!searching);
    if (!searching) requestAnimationFrame(() => search.current?.focus());
  }
  function cancelAdd() {
    setAdding(undefined);
    setTitle("");
    requestAnimationFrame(() => (adding === "end" ? inlineTrigger.current : addTrigger.current)?.focus({ preventScroll: true }));
  }
  function add(position: "start" | "end" = "start") {
    if (position === "start") reset();
    if (habit) { openEditor(newDraft("habits", "", days)); return; }
    if (!calendar && active === "done") choose("inbox");
    setAdding(position);
    requestAnimationFrame(() => quick.current?.focus());
  }
  function create(asHabit: boolean) {
    reset();
    openEditor(asHabit ? { ...newDraft("habits", "", days), due: day } : defaults);
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || disabled ||
          document.querySelector('[role="dialog"][aria-modal="true"], [role="menu"]') ||
          (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable="true"]'))) return;
      if (event.key === "Escape") { reset(); return; }
      if (event.key === "/") { event.preventDefault(); openSearch(); }
      if (event.key.toLowerCase() === "n") { event.preventDefault(); add(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  function closeEditor() {
    if (failure === "todos.conflict") reload();
    dismissError();
    setEditor(undefined);
  }
  function openEditor(draft: TodoDraft, existing?: Todo) {
    dismissError();
    setEditor({ draft, existing });
  }
  async function save(draft: TodoDraft, copy = false) {
    const existing = !copy && editor?.existing;
    const change: TodoChange = existing ? { type: "save", item: { ...existing, ...draft } } : createTodo(draft);
    const batch: TodoChange[] = [change];
    if (!draft.checkIns && draft.list && !lists.includes(draft.list)) batch.push({ type: "groups", before: groups ?? [], after: [...lists, draft.list] });
    const notice = draft.checkIns ? (existing ? "todos.habitUpdated" : "todos.habitAdded") : (existing ? "todos.updated" : "todos.added");
    if (!await commit(batch, notice)) return;
    setEditor(undefined);
    if (!existing && draft.checkIns) {
      setArchived(false);
      if (calendar) {
        setCalendarGroup("");
        if (draft.due && draft.due > day) setDate(draft.due);
      }
    }
    if (!existing && !draft.checkIns) {
      if (!copy) setTitle("");
      if (calendar) {
        if (group && draft.list !== group) setCalendarGroup(draft.list);
        if (draft.due) setDate(draft.due === days.today ? undefined : draft.due);
        else { changeArea(false); choose("inbox", draft.list); }
      } else if (!inView({ ...draft, completedAt: null }, active, days) || (group && draft.list !== group)) {
        choose(!draft.due ? "inbox" : draft.due === days.today ? "today" : "open", draft.list);
      }
      if (editor) setAdding(undefined);
      else requestAnimationFrame(() => quick.current?.focus());
    }
  }
  function remove(tasks: Todo[]) {
    return commit(tasks.map(({ id, revision }) => ({ type: "delete", id, revision })), tasks[0].checkIns ? "todos.habitDeleted" : "todos.deleted");
  }
  async function updateGroup(original: string, name: string) {
    const after = original ? lists.map((value) => value === original ? name : value).filter(Boolean) : [...lists, name];
    const batch: TodoChange[] = [{ type: "groups", before: groups ?? [], after }];
    if (original) for (const item of items ?? []) {
      if (!item.checkIns && item.list === original) batch.push({ type: "save", item: { ...item, list: name } });
    }
    if (await commit(batch, !name ? "todos.groupRemoved" : original ? "todos.groupRenamed" : "todos.groupAdded")) {
      if (original && list === original) setList(name);
      selectGroup(name);
    }
  }
  async function bulk(action: "complete" | "today" | "tomorrow" | "remove" | "move", name = "") {
    if (!picked.length) return;
    const saved = action === "remove" ? await remove(picked) : action === "complete"
      ? await commit(picked.flatMap((item) => completeTodo(item, days.today)), "todos.completed")
      : await commit(picked.map((item) => ({ type: "save", item: action === "move" ? { ...item, list: name } : { ...item, due: action === "today" ? days.today : days.tomorrow } })),
        action === "move" ? "todos.moved" : "todos.rescheduled");
    if (saved) setSelected(undefined);
  }
  function move(source: string, target: string) {
    const changes = reorder(rows, source, target);
    if (changes.length) void commit(changes, "todos.ordered");
  }
  function row(item: Todo, hideDate = false) {
    const manual = !item.checkIns && !filtering && !calendar && sort === "manual" && active !== "done" && !selected;
    return <TodoRow key={item.id} item={item} days={days} calendarDay={calendar ? day : undefined}
      hideDate={hideDate} saving={saving} commit={commit}
      onEdit={() => openEditor(item, item)} onDelete={() => void remove([item])}
      selected={item.checkIns ? undefined : selected?.has(item.id)} onSelect={() => {
        const next = new Set(selected);
        if (next.has(item.id)) next.delete(item.id);
        else next.add(item.id);
        setSelected(next);
      }}
      onReorder={manual ? (by) => {
        const target = rows[rows.indexOf(item) + by];
        if (target) move(item.id, target.id);
      } : undefined}
      onDropItem={manual ? (source) => move(source, item.id) : undefined} />;
  }

  function selectGroup(name: string) {
    reset();
    if (calendar) setCalendarGroup(name);
    else setList(name);
  }
  function changeDay(key: string) {
    if (key.length !== 10 || key < "0001-01-01") return;
    setDate(key === days.today ? undefined : key);
    setSelected(undefined);
  }
  const calendarDate = { day, today: days.today, items: visibleItems, onDayChange: changeDay };
  const options = !habit && <TodoOptions group={group} groups={lists} disabled={disabled} onGroup={selectGroup}
    view={calendar ? undefined : active} onView={(next) => choose(next, group)}
    sort={!filtering && !calendar && active !== "done" ? sort : undefined} setSort={setSort}
    selecting={!!selected} onSelect={() => {
      setAdding(undefined);
      setGroupForm(undefined);
      setSelected(selected ? undefined : new Set());
    }}
    editGroup={(kind) => {
      if (kind === "remove") { void updateGroup(group, ""); return; }
      reset();
      setGroupForm(kind === "new" ? "" : group);
    }} />;
  const quickEntry = <form className="todo-quick animate-msg-in motion-reduce:animate-none" onSubmit={(event) => {
    event.preventDefault();
    if (!disabled && title.trim()) void save({ ...defaults, title: title.trim() });
  }}>
    <span className="todo-leading-icon"><Plus size={16} aria-hidden="true" /></span>
    <input ref={quick} dir="auto" aria-label={t("todos.name")} value={title} maxLength={TODO_LIMITS.title} readOnly={saving}
      className="h-9 min-w-0 flex-1 bg-transparent placeholder:text-ink-tertiary"
      placeholder={t("todos.quick")} onChange={(event) => setTitle(event.target.value)}
      onKeyDown={(event) => { if (event.key === "Escape" && !event.nativeEvent.isComposing) cancelAdd(); }} />
    <button type="button" className="ui-icon-button shrink-0" disabled={disabled} title={t("todos.details")} aria-label={t("todos.details")}
      onClick={() => openEditor(defaults)}><Ellipsis size={16} aria-hidden="true" /></button>
    {title.trim() && <button type="submit" className="ui-icon-button shrink-0" aria-label={t("common.add")} title={t("common.add")} disabled={disabled}>
      <CornerDownLeft size={16} aria-hidden="true" className="rtl:-scale-x-100" />
    </button>}
    <button type="button" className="ui-icon-button shrink-0" aria-label={t("common.cancel")} onClick={cancelAdd}><X size={16} aria-hidden="true" /></button>
  </form>;

  return (
    <ToolPage label={t("todos.title")}>
      <div className="todos-page relative flex min-h-0 flex-1 flex-col text-[13px] text-ink">
        <TodoToolbar onHabit={changeArea} onSearch={openSearch} searching={searching} options={options}
          searchLabel={searchLabel} completed={notice?.message === "todos.completed" || notice?.message === "todos.checkSaved" || notice?.message === "todos.nextCreated"}
          calendar={calendar} onCalendar={() => changeMode(calendar ? "list" : "calendar")}
          disabled={disabled} onAdd={create} addRef={addTrigger} habit={habit}>
          {calendar ? <CalendarDate {...calendarDate} /> : habit ?
            <HabitViews items={searching ? [] : items ?? []} archived={archived} setArchived={setArchived} today={days.today} /> :
            <TodoViews view={active} onView={(next) => choose(next, group)} />}
        </TodoToolbar>
        <div className="min-h-0 flex-1 overflow-y-auto" ref={scroller}>
          <div className="todo-content">
            {!habit && group && (!searching || calendar) && groupForm === undefined &&
              <button type="button" className="ui-pill mb-3 max-w-full" title={t("todos.allGroups")} onClick={() => selectGroup("")}>
                <Folder size={14} aria-hidden="true" /><bdi className="truncate">{group}</bdi><X size={12} aria-hidden="true" />
              </button>}
            {groupForm !== undefined && <TodoGroupForm original={groupForm} groups={lists} save={(value) => void updateGroup(groupForm, value)}
              disabled={disabled} close={() => setGroupForm(undefined)} />}
            {searching && <div className="todo-search flex items-center gap-2 rounded-lg bg-inset ps-3 pe-1 animate-msg-in motion-reduce:animate-none">
              <Search size={14} className="shrink-0 text-ink-tertiary" aria-hidden="true" />
              <input ref={search} type="search" dir="auto" aria-label={calendar || habit ? searchLabel : t("todos.search")} placeholder={searchLabel}
                className="h-9 min-w-0 flex-1 bg-transparent placeholder:text-ink-tertiary focus:outline-none"
                onKeyDown={(event) => { if (event.key === "Escape" && !event.nativeEvent.isComposing) { event.preventDefault(); reset(); } }}
                value={query} onChange={(event) => { setQuery(event.target.value); setSelected(undefined); }} />
              <button type="button" className="ui-icon-button" onClick={reset} aria-label={t("common.close")}><X size={16} aria-hidden="true" /></button>
            </div>}
            {selected && <TodoBatch rows={rows} picked={picked} groups={lists} select={setSelected} disabled={disabled}
              apply={(action, name) => void bulk(action, name)} close={() => setSelected(undefined)} />}
            {(loadFailed || (failure && !editor)) && <div role="alert" className="sticky top-2 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-app p-2 text-danger">
              {t(failure ?? "todos.loadError")}
              <button type="button" className="ui-button" onClick={() => { dismissError(); reload(); }}>{t("todos.refresh")}</button>
            </div>}
            <div className="todo-body">
              {adding === "start" && quickEntry}
              {!items && !loadFailed && <p role="status" className="text-ink-secondary">{t("todos.loading")}</p>}
              {items && habit && <HabitsPanel items={items} query={query} today={days.today} saving={saving} commit={commit}
                archived={archived}
                edit={(item) => openEditor(item ?? newDraft("habits", "", days), item)}
                remove={(item) => void remove([item])} />}
              {items && !habit && <AnimatedRows key={calendar ? "calendar" : filtering ? "search" : `list:${active}:${group}`}>
                {calendar ? <TodoCalendar {...calendarDate} filtered={filtering || !!group} renderRow={row} disabled={disabled || !!selected}
                  onMove={(id, due) => {
                    const item = items.find((entry) => entry.id === id);
                    if (item && !item.checkIns && item.due !== due) void commit([{ type: "save", item: { ...item, due } }], "todos.rescheduled");
                  }}
                  onAdd={(period) => openEditor({ ...defaults, time: startTimes[period] })} />
                  : !sections.size && active === "today" && !filtering && !group ?
                    !adding && <TodoRest label={t("todos.empty.today")} />
                  : !sections.size ? !adding && <div className="todo-empty" role="status">
                    <p>{t(filtering ? "todos.noResults" : group ? "todos.empty.group" : `todos.empty.${active}`)}</p>
                    {filtering ? <button type="button" className="ui-button" onClick={reset}>{t("todos.reset")}</button>
                      : !selected && groupForm === undefined && active !== "done" && <button type="button" className="ui-pill" onClick={() => add()} disabled={disabled}>
                        <Plus size={16} aria-hidden="true" />{t("todos.add")}
                      </button>}
                  </div> : [...sections].map(([key, groupRows]) =>
                    !filtering && (active === "inbox" || (active === "today" && key !== "habits")) ?
                    <ul key={key} className="-mx-2">{groupRows.map((item) => row(item, active === "today"))}</ul> :
                    <TodoSection key={key} count={groupRows.length} title={t(key === "habits" ? "todos.habitsToday" : `todos.${key}`)} warning={key === "overdue"}
                      clear={key === "done" && !selected && !disabled ? () => void remove(groupRows) : undefined}>
                      {groupRows.map((item) => row(item, key === "today"))}
                    </TodoSection>)}
                {adding === "end" ? quickEntry : !!sections.size && !filtering && !calendar && active !== "done" && !adding && !selected && groupForm === undefined &&
                  <button type="button" ref={inlineTrigger} className="todo-add-line" onClick={() => add("end")} disabled={disabled}>
                    <span className="todo-leading-icon"><Plus size={16} aria-hidden="true" /></span>{t("todos.add")}
                  </button>}
              </AnimatedRows>}
            </div>
          </div>
        </div>
        {notice && <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
          <div role="status" className="popover-surface pointer-events-auto flex items-center gap-3 rounded-xl py-2 ps-4 pe-2 animate-pop-in motion-reduce:animate-none">
            {t(notice.message)}
            <button type="button" className="ui-pill" disabled={saving} onClick={() => void commit(notice.undo)}>
              <Undo2 size={14} aria-hidden="true" />{t("common.undo")}
            </button>
            <button type="button" className="ui-icon-button" aria-label={t("common.close")} onClick={dismissNotice}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </div>}
        {editor && <TodoEditor initial={editor.draft} editing={!!editor.existing} days={days}
          lists={lists} saving={saving} failure={failure} onSave={(draft, copy) => void save(draft, copy)} onClose={closeEditor} />}
      </div>
    </ToolPage>
  );
}
