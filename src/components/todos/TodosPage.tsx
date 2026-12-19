import { ArrowUp, Plus, Search, SlidersHorizontal, Trash2, Undo2, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Select } from "@/components/Select";
import { ToolPage } from "@/components/ToolPageShell";
import { cn } from "@/lib/cn";
import { intlLocale, t } from "@/lib/i18n";
import { randomUuid } from "@/lib/random-uuid";
import { TODO_LIMITS, type Todo, type TodoDraft } from "../../../shared/todos";
import { TodoEditor } from "./TodoEditor";
import { TodoRow } from "./TodoRow";
import { calendarDays, inView, newDraft, todoGroups, views, type TodoSort, type TodoView } from "./todo-list";
import { useTodos } from "./use-todos";
import "./todos.css";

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

export function TodosPage() {
  const days = useDays();
  const { items, saving, failure, loadFailed, reload, commit, notice, dismissError, dismissNotice } = useTodos();
  const [view, setView] = useState<TodoView>("open");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<TodoSort>("date");
  const [list, setList] = useState("");
  const [filters, setFilters] = useState(false);
  const [title, setTitle] = useState("");
  const [editor, setEditor] = useState<Todo | "new">();
  const quick = useRef<HTMLInputElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const filtersId = useId();
  const lists = useMemo(() => [...new Set(items?.map((item) => item.list).filter(Boolean))].sort(), [items]);
  const selected = lists.includes(list) ? list : "";
  const groups = useMemo(() => todoGroups(items ?? [], days, view, selected, query, sort), [items, days, view, selected, query, sort]);
  const completed = items?.filter((item) => item.completedAt !== null).length ?? 0;
  const defaults = { ...newDraft(view, selected, days), title };
  const filtered = Boolean(query.trim() || selected);
  const disabled = !items || saving;

  function closeEditor() {
    if (failure === "todos.conflict") reload();
    dismissError();
    setEditor(undefined);
  }
  function openEditor(next: Todo | "new") {
    dismissError();
    setEditor(next);
  }
  async function save(draft: TodoDraft, copy = false) {
    const existing = editor && editor !== "new" && !copy ? editor : null;
    const item = existing ? { ...existing, ...draft } : {
      ...draft, id: randomUuid(), revision: null, createdAt: Date.now(), completedAt: null,
    };
    if (!await commit([{ type: "save", item }], existing ? "todos.updated" : "todos.added")) return;
    setEditor(undefined);
    if (!existing) {
      if (!copy) setTitle("");
      setQuery("");
      if (selected && item.list !== selected) setList("");
      if (!inView(item, view, days)) setView("open");
      requestAnimationFrame(() => quick.current?.focus());
    }
  }
  function remove(rows: Todo[]) {
    void commit(rows.map(({ id, revision }) => ({ type: "delete", id, revision })),
      rows.length > 1 ? "todos.cleared" : "todos.deleted");
  }
  function resetFilters() {
    setQuery("");
    setList("");
    setSort("date");
  }
  function toggleFilters() {
    if (filters) {
      resetFilters();
      filterButton.current?.focus();
    } else requestAnimationFrame(() => search.current?.focus());
    setFilters(!filters);
  }

  return (
    <ToolPage label={t("todos.title")}>
      <div className="todos-page relative flex min-h-0 flex-1 flex-col text-[13px] text-ink">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 pb-24 pt-4 md:px-8 md:pt-12">
            <header className="mb-6 flex items-center justify-between gap-3 max-md:ps-12">
              <div className="min-w-0">
                <h1 className="truncate text-[20px] font-semibold tracking-[-0.01em]">{t("todos.title")}</h1>
                <p className="mt-1 truncate text-xs text-ink-secondary">
                  {new Date(`${days.today}T12:00`).toLocaleDateString(intlLocale(), { month: "long", day: "numeric", weekday: "long" })}
                </p>
              </div>
              {!!items?.length && (
                <div className="w-28 shrink-0 text-end text-xs tabular-nums text-ink-secondary md:w-36">
                  {t("todos.progress", { count: completed, total: items.length })}
                  <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-ink/[0.08]">
                    <div className="h-full origin-left rounded-full bg-ink transition-transform duration-200 ease-out motion-reduce:transition-none rtl:origin-right"
                      style={{ transform: `scaleX(${completed / items.length})` }} />
                  </div>
                </div>
              )}
            </header>
            <div className="mb-4 flex items-center justify-between gap-1">
              <div role="group" aria-label={t("todos.views")} className="flex min-w-0 flex-wrap gap-1">
                {views.map((key) => (
                  <button type="button" key={key} aria-pressed={view === key} onClick={() => setView(key)}
                    className="ui-pill todo-tab px-3 max-sm:px-2">
                    {t(`todos.${key}`)}
                  </button>
                ))}
              </div>
              <button type="button" ref={filterButton} className={cn("ui-icon-button shrink-0", filters && "bg-raised text-ink")}
                aria-label={t("todos.filters")} title={t("todos.filters")} aria-expanded={filters} aria-controls={filtersId}
                onClick={toggleFilters}><Search size={16} aria-hidden="true" /></button>
            </div>
            <div hidden={!filters} id={filtersId} className="mb-4 animate-msg-in motion-reduce:animate-none">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex h-8 min-w-36 flex-1 items-center gap-2 rounded-lg bg-inset ps-3 pe-1 focus-within:ring-1 focus-within:ring-focus">
                  <Search size={14} className="shrink-0 text-ink-tertiary" aria-hidden="true" />
                  <input ref={search} type="search" dir="auto" aria-label={t("todos.search")} placeholder={t("todos.search")}
                    className="min-w-0 flex-1 bg-transparent placeholder:text-ink-tertiary focus:outline-none"
                    onKeyDown={(event) => { if (event.key === "Escape" && !query) toggleFilters(); }}
                    value={query} onChange={(event) => setQuery(event.target.value)} />
                </div>
                {lists.length > 0 && <Select size="sm" variant="hairline" className="max-w-40" aria-label={t("todos.list")}
                  value={selected} onChange={(event) => setList(event.target.value)}>
                  <option value="">{t("todos.allLists")}</option>
                  {lists.map((name) => <option key={name} value={name}>{name}</option>)}
                </Select>}
                {view !== "done" && <Select size="sm" variant="hairline" aria-label={t("todos.sort")}
                  value={sort} onChange={(event) => setSort(event.target.value as TodoSort)}>
                  <option value="date">{t("todos.sortDate")}</option>
                  <option value="priority">{t("todos.sortPriority")}</option>
                  <option value="newest">{t("todos.sortNewest")}</option>
                </Select>}
                <button type="button" className="ui-icon-button" onClick={toggleFilters} title={t("common.close")} aria-label={t("common.close")}>
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            {view !== "done" && (
              <form className="flex items-center gap-2 rounded-xl border border-hairline bg-composer py-2 ps-4 pe-2 transition-colors duration-[120ms] focus-within:border-focus motion-reduce:transition-none"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!disabled && title.trim()) void save({ ...defaults, title: title.trim() });
                }}>
                <Plus size={16} aria-hidden="true" className="shrink-0 text-ink-secondary" />
                <input ref={quick} className="h-8 min-w-0 flex-1 bg-transparent placeholder:text-ink-tertiary focus:outline-none" dir="auto"
                  aria-label={t("todos.new")} value={title} maxLength={TODO_LIMITS.title} readOnly={saving}
                  placeholder={t("todos.placeholder")} onChange={(event) => setTitle(event.target.value)} />
                <button type="button" className="ui-pill gap-1" disabled={disabled} onClick={() => openEditor("new")}>
                  <SlidersHorizontal size={14} aria-hidden="true" />{t("todos.details")}
                </button>
                <button type="submit" className="ui-button ui-button-primary size-8 shrink-0 rounded-full p-0" disabled={disabled || !title.trim()}
                  aria-label={t("common.add")} title={t("common.add")}><ArrowUp size={16} aria-hidden="true" /></button>
              </form>
            )}
            {(loadFailed || (failure && !editor)) && <div role="alert" className="sticky top-2 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-app p-2 text-danger">
              {t(failure ?? "todos.loadError")}
              <button type="button" className="ui-button" onClick={() => { dismissError(); reload(); }}>{t("todos.refresh")}</button>
            </div>}
            <div key={view} className="mt-6 space-y-5 animate-msg-in motion-reduce:animate-none">
              {!items && !loadFailed && <p role="status" className="text-ink-secondary">{t("todos.loading")}</p>}
              {items && !groups.size && (
                <div className="flex flex-col items-center gap-3 py-12 text-ink-secondary" role="status">
                  <p>{t(filtered ? "todos.noResults" : items.length || view !== "open" ? `todos.empty.${view}` : "todos.empty")}</p>
                  {filtered && <button type="button" className="ui-button" onClick={resetFilters}>{t("todos.reset")}</button>}
                </div>
              )}
              {[...groups].map(([section, rows]) => (
                <section key={section} className="animate-fade-in motion-reduce:animate-none">
                  <div className="mb-1 flex min-h-7 items-center justify-between gap-2">
                    <h2 className={cn("flex items-center gap-2 font-medium", section === "overdue" ? "text-warning" : "text-ink-secondary")}>
                      {t(`todos.${section}`)}<span className="text-xs tabular-nums text-ink-tertiary">{rows.length}</span>
                    </h2>
                    {view === "done" && <button type="button" disabled={saving} className="ui-pill hover:text-danger" onClick={() => remove(rows)}>
                      <Trash2 size={14} aria-hidden="true" />{t(filtered ? "todos.clearShown" : "todos.clearDone")}
                    </button>}
                  </div>
                  <ul className="-mx-1">
                    {rows.map((item) => <TodoRow key={item.id} item={item} days={days} datedToday={section === "today"} saving={saving} commit={commit}
                      onEdit={() => openEditor(item)} onDelete={() => remove([item])} />)}
                  </ul>
                </section>
              ))}
            </div>
          </div>
        </div>
        {notice && <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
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
        {editor && <TodoEditor initial={editor === "new" ? defaults : editor} editing={editor !== "new"} days={days}
          lists={lists} saving={saving} failure={failure} onSave={(draft, copy) => void save(draft, copy)} onClose={closeEditor} />}
      </div>
    </ToolPage>
  );
}
