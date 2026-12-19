import { CalendarDays, ChevronDown, ListChecks, Tag, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { intlLocale, t } from "@/lib/i18n";
import type { Todo } from "../../../shared/todos";
import { Importance, TodoCheck } from "./TodoControls";
import type { Days } from "./todo-list";
import type { useTodos } from "./use-todos";

function shortDate(date: Date, days: Days) {
  return date.toLocaleDateString(intlLocale(), {
    month: "short", day: "numeric", year: date.getFullYear() === Number(days.today.slice(0, 4)) ? undefined : "numeric",
  });
}

function dateLabel(item: Todo, days: Days) {
  if (item.completedAt !== null) return t("todos.finished", { date: shortDate(new Date(item.completedAt), days) });
  if (!item.due) return null;
  if (item.due === days.today) return t("todos.today");
  if (item.due === days.tomorrow) return t("todos.tomorrow");
  return shortDate(new Date(`${item.due}T12:00`), days);
}

export function TodoRow({ item, days, datedToday, saving, commit, onEdit, onDelete }: {
  item: Todo;
  days: Days;
  datedToday: boolean;
  saving: boolean;
  commit: ReturnType<typeof useTodos>["commit"];
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const stepsId = useId();
  const row = useRef<HTMLLIElement>(null);
  const done = item.completedAt !== null;
  const checked = leaving ? !done : done;
  const date = datedToday ? null : dateLabel(item, days);
  const overdue = !done && !!item.due && item.due < days.today;
  const meta = date || item.list || item.notes;
  const stepCount = item.steps.filter((step) => step.done).length;
  const update = (patch: Partial<Todo>) => void commit([{ type: "save", item: { ...item, ...patch } }]);

  async function toggle() {
    setLeaving(true);
    const reduced = document.documentElement.dataset.reducedMotion === "true" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animation = reduced ? undefined : row.current?.animate?.([
      { opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-4px)" },
    ], { duration: 160, delay: 80, easing: "ease-out", fill: "forwards" });
    const saved = await commit([{ type: "save", item: { ...item, completedAt: done ? null : Date.now() } }],
      done ? "todos.reopened" : "todos.completed", animation?.finished.catch(() => undefined));
    animation?.cancel();
    if (!saved) setLeaving(false);
  }

  return (
    <li ref={row} className="group animate-msg-in rounded-xl motion-reduce:animate-none transition-colors duration-[120ms] hover:bg-ink/[0.06] motion-reduce:transition-none">
      <div className="flex items-center gap-1 px-1 py-1">
        <TodoCheck checked={checked} title={item.title} disabled={saving} onChange={() => void toggle()} />
        <button type="button" className="min-w-0 flex-1 rounded-lg py-2 text-start" title={item.title}
          aria-label={t("todos.openItem", { title: item.title })} aria-disabled={saving} onClick={saving ? undefined : onEdit}>
          <span dir="auto" className={cn("block truncate text-[13px] font-medium leading-[18px]", checked && "text-ink-secondary line-through")}>{item.title}</span>
          {meta && <span className="mt-1 flex items-center gap-3 overflow-hidden text-xs text-ink-secondary max-sm:gap-2">
            {date && <span className={cn("flex shrink-0 items-center gap-1 tabular-nums", overdue && "text-warning")}>
              <CalendarDays size={14} aria-hidden="true" />{date}
            </span>}
            {item.list && <span className={cn("flex min-w-0 items-center gap-1", item.notes && "sm:max-w-[40%]")}>
              <Tag size={14} aria-hidden="true" className="shrink-0" /><bdi className="truncate">{item.list}</bdi>
            </span>}
            {item.notes && <bdi className={cn("min-w-0 flex-1 truncate text-ink-tertiary", (date || item.list) && "max-sm:hidden")}>{item.notes}</bdi>}
          </span>}
        </button>
        {item.steps.length > 0 && (
          <button type="button" className="ui-pill shrink-0 gap-1 px-2 tabular-nums" aria-expanded={expanded} aria-controls={stepsId}
            title={t("todos.steps")} aria-label={t("todos.stepProgress", { count: stepCount, total: item.steps.length })}
            onClick={() => setExpanded(!expanded)}>
            <ListChecks size={14} aria-hidden="true" className="max-sm:hidden" />
            {stepCount}/{item.steps.length}
            <ChevronDown size={12} aria-hidden="true" className={cn("transition-transform duration-200 motion-reduce:transition-none", expanded && "rotate-180")} />
          </button>
        )}
        <Importance checked={item.important} disabled={saving} onChange={() => update({ important: !item.important })} />
        <button type="button" aria-label={t("todos.delete", { title: item.title })} title={t("common.delete")} aria-disabled={saving}
          className="ui-icon-button shrink-0 opacity-0 hover:text-danger group-hover:opacity-100 group-focus-within:opacity-100 touch:opacity-100 max-sm:opacity-100"
          onClick={saving ? undefined : onDelete}><Trash2 size={16} aria-hidden="true" /></button>
      </div>
      {item.steps.length > 0 && <ul id={stepsId} hidden={!expanded} className="animate-msg-in pb-2 pe-3 ps-9 motion-reduce:animate-none">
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
