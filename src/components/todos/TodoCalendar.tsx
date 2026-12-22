import { CalendarFold, ChevronDown, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { intlLocale, t } from "@/lib/i18n";
import { toLocalTimeInput } from "@/lib/routine-calendar";
import type { Todo } from "../../../shared/todos";
import { isChecked, localDay, onDay, periodOf, periods, shiftDay, timeline, weekOf, type Period } from "./todo-list";
import { TodoDayArt } from "./TodoDayArt";
import { TodoRest } from "./TodoRest";

type CalendarDateProps = {
  items: Todo[];
  day: string;
  today: string;
  onDayChange: (day: string) => void;
};

export function CalendarDate({ items, day, today, onDayChange }: CalendarDateProps) {
  const title = localDay(day).toLocaleDateString(intlLocale(), {
    year: day.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined,
    month: "long", day: "numeric",
  });
  const entries = items.filter((item) => onDay(item, day));
  const count = entries.filter((item) => isChecked(item, day)).length;
  return <div className="todo-calendar-heading flex min-w-0 items-center gap-2">
    <label className="todo-calendar-date relative flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-lg">
      {day === today && <span className="todo-date-today shrink-0">{t("todos.today")}</span>}
      <span className="truncate">{title}</span>
      <ChevronDown size={12} aria-hidden="true" className="shrink-0" />
      <input type="date" aria-label={t("todos.date")} min="0001-01-01" max="9999-12-31"
        className="absolute inset-0 size-full cursor-pointer opacity-0" value={day}
        onClick={(event) => { if (event.isTrusted) event.currentTarget.showPicker?.(); }}
        onChange={(event) => { if (event.target.value && event.target.validity.valid) onDayChange(event.target.value); }} />
    </label>
    {day !== today && <button type="button" className="ui-icon-button shrink-0" aria-label={t("todos.todayLink")} title={t("todos.todayLink")}
      onClick={() => onDayChange(today)}><CalendarFold size={16} aria-hidden="true" /></button>}
    {entries.length > 0 && <span className="todo-day-progress shrink-0 text-xs tabular-nums text-ink-secondary">
      {t("todos.progress", { count, total: entries.length })}
    </span>}
  </div>;
}

function Week({ items, day, today, onDayChange, onMove }: CalendarDateProps & {
  onMove: (id: string, day: string) => void;
}) {
  const [drop, setDrop] = useState("");
  return (
    <div className="todo-week-header">
      <div className="todo-week" role="group" aria-label={t("todos.calendar")}>
        <button type="button" className="ui-icon-button" title={t("todos.previousWeek")} aria-label={t("todos.previousWeek")}
          onClick={() => onDayChange(shiftDay(day, -7))}><ChevronLeft size={16} aria-hidden="true" className="rtl:-scale-x-100" /></button>
        {weekOf(day).map((key) => {
          const rows = items.filter((item) => onDay(item, key));
          const count = rows.filter((item) => isChecked(item, key)).length;
          const date = localDay(key);
          const progress = rows.length ? t("todos.progress", { count, total: rows.length }) : t("todos.dayOff");
          const label = date.toLocaleDateString(intlLocale(), { month: "long", day: "numeric", weekday: "long" });
          return <button type="button" key={key} aria-pressed={day === key} aria-current={today === key ? "date" : undefined}
            aria-label={`${label} · ${progress}`} title={progress} onClick={() => onDayChange(key)}
            className={cn("todo-day rounded-xl", drop === key && "ring-1 ring-focus")}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("application/x-domi-todo")) return;
              event.preventDefault();
              setDrop(key);
            }} onDragLeave={() => setDrop("")}
            onDrop={(event) => {
              event.preventDefault();
              setDrop("");
              onMove(event.dataTransfer.getData("application/x-domi-todo"), key);
            }}>
            <span>{date.toLocaleDateString(intlLocale(), { weekday: "short" })}</span>
            <span className="todo-day-number">
              {!!rows.length && <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="19" />
                <circle cx="20" cy="20" r="19" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - count * 100 / rows.length} />
              </svg>}
              <span>{date.getDate()}</span>
            </span>
          </button>;
        })}
        <button type="button" className="ui-icon-button" title={t("todos.nextWeek")} aria-label={t("todos.nextWeek")}
          onClick={() => onDayChange(shiftDay(day, 7))}><ChevronRight size={16} aria-hidden="true" className="rtl:-scale-x-100" /></button>
      </div>
    </div>
  );
}

function DaySection({ period, rows, now, onAdd, renderRow, disabled }: {
  period: Period;
  rows: Todo[];
  now?: string;
  onAdd: () => void;
  renderRow: (item: Todo) => ReactNode;
  disabled: boolean;
}) {
  const id = useId();
  const label = t(`todos.${period}`);
  const add = t("todos.addPeriod", { period: label });
  const after = now ? rows.findIndex((row) => row.time! > now) : -1;
  const split = after < 0 ? rows.length : after;
  return <section className="todo-period" aria-labelledby={id} data-current={!!now}>
    <div className="flex min-h-9 items-center justify-between gap-2">
      <h2 id={id} className="flex items-center text-[15px] font-semibold">
        <TodoDayArt period={period} />
        {label}
      </h2>
      <button type="button" className="ui-icon-button" title={add} aria-label={add} disabled={disabled} onClick={onAdd}>
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
    <ul className="-mx-2">
      {rows.slice(0, split).map(renderRow)}
      {now && <li className="todo-now" aria-label={`${t("todos.now")} ${now}`}><span>{now}</span></li>}
      {rows.slice(split).map(renderRow)}
    </ul>
  </section>;
}

export function TodoCalendar({ items, day, today, onDayChange, onMove, onAdd, disabled, renderRow, filtered }: CalendarDateProps & {
  filtered: boolean;
  onMove: (id: string, day: string) => void;
  onAdd: (period: Period) => void;
  disabled: boolean;
  renderRow: (item: Todo) => ReactNode;
}) {
  const groups = timeline(items, day, "");
  const empty = periods.every((period) => !groups.get(period)!.length);
  return <>
    <Week items={items} day={day} today={today} onDayChange={onDayChange} onMove={onMove} />
    {empty && filtered && <p className="todo-empty" role="status">{t("todos.noEvents")}</p>}
    {empty && !filtered && <TodoRest key={day} label={t("todos.dayOff")} />}
    {!empty && <Timeline key={day} groups={groups} current={day === today} onAdd={onAdd} renderRow={renderRow} disabled={disabled} />}
  </>;
}

function Timeline({ groups, current, onAdd, disabled, renderRow }: {
  groups: Map<Period, Todo[]>;
  current: boolean;
  onAdd: (period: Period) => void;
  disabled: boolean;
  renderRow: (item: Todo) => ReactNode;
}) {
  const [time, setTime] = useState(() => toLocalTimeInput(Date.now()));
  useEffect(() => {
    if (!current) return;
    const tick = () => setTime(toLocalTimeInput(Date.now()));
    const timer = setInterval(tick, 10_000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick); };
  }, [current]);
  return <div className="todo-timeline animate-msg-in motion-reduce:animate-none">
    {periods.map((period) => <DaySection key={period} period={period} rows={groups.get(period)!} disabled={disabled}
      now={current && periodOf(time) === period ? time : undefined} onAdd={() => onAdd(period)} renderRow={renderRow} />)}
  </div>;
}
