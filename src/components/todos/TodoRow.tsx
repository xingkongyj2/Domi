import { ArrowDown, ArrowUp, Bell, CalendarPlus, Check, ChevronDown, Clock3, Ellipsis, ListChecks, Repeat2, Star, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { SidebarPopoverMenu, type SidebarMenuItem } from "@/components/SidebarPopoverMenu";
import { cn } from "@/lib/cn";
import { intlLocale, t } from "@/lib/i18n";
import type { Todo } from "../../../shared/todos";
import { Importance, TodoCheck, TodoNotesPreview } from "./TodoControls";
import { completeTodo, isChecked, localDay, type Days } from "./todo-list";
import type { useTodos } from "./use-todos";

type Commit = ReturnType<typeof useTodos>["commit"];

function dateLabel(item: Todo, days: Days) {
  const short = (date: Date) => date.toLocaleDateString(intlLocale(), {
    month: "short", day: "numeric", year: date.getFullYear() === Number(days.today.slice(0, 4)) ? undefined : "numeric",
  });
  if (item.completedAt !== null) return t("todos.finished", { date: short(new Date(item.completedAt)) });
  if (!item.due) return null;
  if (item.due === days.today) return t("todos.today");
  if (item.due === days.tomorrow) return t("todos.tomorrow");
  return short(localDay(item.due));
}

export function TodoRow({ item, days, calendarDay, hideDate, saving, commit, onEdit, onDelete,
  selected, onSelect, onReorder, onDropItem }: {
  item: Todo;
  days: Days;
  calendarDay?: string;
  hideDate?: boolean;
  saving: boolean;
  commit: Commit;
  onEdit: () => void;
  onDelete: () => void;
  selected?: boolean;
  onSelect: () => void;
  onReorder?: (by: number) => void;
  onDropItem?: (source: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [drop, setDrop] = useState(false);
  const stepsId = useId();
  const row = useRef<HTMLLIElement>(null);
  const day = calendarDay ?? days.today;
  const habit = !!item.checkIns;
  const done = habit ? isChecked(item, day) : item.completedAt !== null;
  const checked = leaving ? !done : done;
  const blocked = day > days.today || day < (item.due ?? day);
  const date = calendarDay || hideDate || habit ? null : dateLabel(item, days);
  const overdue = !done && !habit && !!item.due && item.due < days.today;
  const stepCount = item.steps.filter((step) => step.done).length;
  const update = (patch: Partial<Todo>) => void commit([{ type: "save", item: { ...item, ...patch } }],
    patch.due ? "todos.rescheduled" : "todos.updated");
  const TimeIcon = item.remind ? Bell : Clock3;
  const selection = selected !== undefined;
  const manual = !!onReorder;
  const menu: SidebarMenuItem[] = [
    { key: "edit", label: t(item.checkIns ? "todos.editHabit" : "todos.edit"), onSelect: onEdit },
    { key: "important", label: t(item.important ? "todos.unstar" : "todos.star"),
      onSelect: () => update({ important: !item.important }) },
    ...(!habit && !done ? [
      ...(item.due !== days.today ? [{ key: "today", label: t("todos.toToday"), onSelect: () => update({ due: days.today }) }] : []),
      { key: "tomorrow", label: t("todos.toTomorrow"), onSelect: () => update({ due: days.tomorrow }) },
    ] : []),
    ...(onReorder ? [
      { key: "up", icon: <ArrowUp size={16} aria-hidden="true" />, label: t("todos.moveUp"), onSelect: () => onReorder(-1) },
      { key: "down", icon: <ArrowDown size={16} aria-hidden="true" />, label: t("todos.moveDown"), onSelect: () => onReorder(1) },
    ] : []),
    ...(!habit ? [{ key: "delete", label: t("common.delete"), icon: <Trash2 size={16} aria-hidden="true" />,
      separatorBefore: true, onSelect: onDelete }] : []),
  ];

  async function toggle() {
    if (saving || leaving) return;
    if (habit) {
      if (!blocked) await commit(completeTodo(item, day), done ? "todos.checkRemoved" : "todos.checkSaved");
      return;
    }
    const reduced = document.documentElement.dataset.reducedMotion === "true" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setLeaving(true);
    const animation = reduced || calendarDay ? undefined : row.current?.animate?.([
      { opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-4px)" },
    ], { duration: 150, delay: 100, easing: "ease-out", fill: "forwards" });
    const changes = completeTodo(item, day);
    await commit(changes, done ? "todos.reopened" : changes.length > 1 ? "todos.nextCreated" : "todos.completed",
      animation?.finished.catch(() => undefined));
    animation?.cancel();
    setLeaving(false);
  }

  return (
    <li ref={row} data-todo-id={item.id}
      className={cn("todo-row group animate-msg-in rounded-xl motion-reduce:animate-none transition-colors duration-[120ms] hover:bg-ink/[0.045] motion-reduce:transition-none",
        selected && "bg-ink/[0.06]", drop && "ring-1 ring-focus")}
      draggable={!saving && !selection && (manual || (!!calendarDay && !habit && !done))}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("application/x-domi-todo", item.id);
      }}
      onDragOver={(event) => {
        if (!manual || !event.dataTransfer.types.includes("application/x-domi-todo")) return;
        event.preventDefault();
        setDrop(true);
      }} onDragLeave={() => setDrop(false)} onDrop={(event) => {
        setDrop(false);
        if (!manual) return;
        event.preventDefault();
        onDropItem?.(event.dataTransfer.getData("application/x-domi-todo"));
      }}>
      <div className="todo-row-main">
        {calendarDay && item.time && <time className="todo-time" dateTime={`${calendarDay}T${item.time}`}>{item.time}</time>}
        {selection ? <button type="button" className="ui-icon-button" role="checkbox" aria-checked={selected}
          aria-label={t("todos.select", { title: item.title })} onClick={onSelect}>
          <span className={cn("grid size-4 place-items-center rounded-sm border border-ink-secondary", selected && "border-ink bg-ink text-app")}>
            {selected && <Check size={12} aria-hidden="true" />}
          </span>
        </button> : habit ? <Repeat2 size={16} className="mx-2 shrink-0 text-accent-text" aria-hidden="true" />
          : <TodoCheck checked={checked} title={item.title} disabled={saving} onChange={() => void toggle()} />}
        <button type="button" className="min-w-0 flex-1 rounded-lg py-2 text-start" title={item.title}
          aria-label={t("todos.openItem", { title: item.title })} aria-disabled={saving} onClick={selection ? onSelect : saving ? undefined : onEdit}>
          <span dir="auto" className={cn("todo-name block truncate font-medium", checked && !habit && "todo-done")}>
            {!habit && item.important && <Star size={12} aria-hidden="true" className="todo-title-star me-1 fill-current text-accent-text" />}
            {item.title}
          </span>
          <TodoNotesPreview notes={item.notes} />
          {(date || item.time || (!habit && item.list)) && <span className={cn("todo-mobile-meta truncate text-xs text-ink-secondary",
            calendarDay && (habit || !item.list) && "todo-only-time", overdue && "text-warning")}>
            {calendarDay && item.time && <span className="todo-compact-time">{item.time}{!habit && item.list && " · "}</span>}
            {[date, !calendarDay && item.time, !habit && item.list].filter(Boolean).join(" · ")}
          </span>}
        </button>
        {item.steps.length > 0 && !selection && (
          <button type="button" className="ui-pill shrink-0 gap-1 px-2 tabular-nums" aria-expanded={expanded} aria-controls={stepsId}
            title={t("todos.steps")} aria-label={t("todos.stepProgress", { count: stepCount, total: item.steps.length })}
            onClick={() => setExpanded(!expanded)}>
            <ListChecks size={14} className="todo-steps-icon" aria-hidden="true" />
            {stepCount}/{item.steps.length}
            <ChevronDown size={12} aria-hidden="true" className={cn("todo-step-arrow transition-transform duration-200 motion-reduce:transition-none", expanded && "rotate-180")} />
          </button>
        )}
        <div className="todo-desktop-meta">
          {!habit && item.list && <bdi className="truncate" title={item.list}>{item.list}</bdi>}
          {date && <span className={cn("shrink-0", overdue && "text-warning")}>{date}</span>}
          {item.repeat && <Repeat2 size={14} aria-label={t(`todos.${item.repeat}`)} />}
          {item.time && !calendarDay && <span className="flex shrink-0 items-center gap-1"><TimeIcon size={14} aria-hidden="true" />{item.time}</span>}
        </div>
        {!selection && <>
          {habit && <button type="button" className="ui-pill todo-check-in" aria-pressed={done} disabled={saving || blocked}
            title={blocked ? t("todos.startLater") : item.title} onClick={() => void toggle()}>
            {done && <Check size={14} aria-hidden="true" className="animate-pop-in motion-reduce:animate-none" />}
            {t(done ? "todos.checked" : "todos.checkIn")}
          </button>}
          {!habit && <>
            {!item.due && !done && <button type="button" className="todo-reveal todo-plan ui-icon-button shrink-0" title={t("todos.toToday")}
              aria-label={t("todos.toToday")} disabled={saving} onClick={() => update({ due: days.today })}>
              <CalendarPlus size={16} aria-hidden="true" />
            </button>}
            <span className={cn("todo-priority", !item.important && "todo-reveal")}>
              <Importance checked={item.important} disabled={saving} onChange={() => update({ important: !item.important })} />
            </span>
            <div className="todo-reveal">
              <SidebarPopoverMenu ariaLabel={t("todos.options")} triggerTitle={t("todos.options")} align="end" width={208}
                triggerClassName="ui-icon-button" renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />}
                items={menu.map((entry) => ({ ...entry, disabled: saving }))} />
            </div>
          </>}
        </>}
      </div>
      {item.steps.length > 0 && <ul id={stepsId} hidden={!expanded || selection} className="animate-msg-in pb-2 pe-3 ps-9 motion-reduce:animate-none">
        {item.steps.map((step, index) => (
          <li key={index} className="flex items-center gap-1">
            <TodoCheck checked={step.done} disabled={saving} title={step.title} onChange={() =>
              update({ steps: item.steps.map((current, i) => i === index ? { ...step, done: !step.done } : current) })} />
            <span className={cn("truncate", step.done && "text-ink-secondary line-through")} dir="auto" title={step.title}>{step.title}</span>
          </li>
        ))}
      </ul>}
    </li>
  );
}
