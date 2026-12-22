import { Bell, CalendarDays, Clock3, Folder, History, Repeat2, X, type LucideIcon } from "lucide-react";
import { useId, useRef, type ReactNode } from "react";
import { Switch } from "@/components/SettingsPrimitives";
import { TOOL_PAGE_FILTER } from "@/components/ToolPageShell";
import { cn } from "@/lib/cn";
import { intlLocale, t } from "@/lib/i18n";
import { TODO_LIMITS, TODO_REPEATS, type TodoDraft } from "../../../shared/todos";
import { localDay, type Days } from "./todo-list";

export type Property = "date" | "time" | "repeat" | "group" | "history";

function dayName(date: string, days: Days) {
  if (date === days.today) return t("todos.today");
  if (date === days.tomorrow) return t("todos.tomorrow");
  return localDay(date).toLocaleDateString(intlLocale(), {
    month: "short", day: "numeric", year: date.slice(0, 4) === days.today.slice(0, 4) ? undefined : "numeric",
  });
}

type PropertyProps = {
  draft: TodoDraft;
  days: Days;
  lists: string[];
  active?: Property;
  onOpen: (property?: Property) => void;
  update: (patch: Partial<TodoDraft>) => void;
};

export function TodoProperties({ draft, days, lists, active, onOpen, update }: PropertyProps) {
  const id = useId();
  const tools = useRef<HTMLDivElement>(null);
  const habit = !!draft.checkIns;
  const first = draft.checkIns?.[0];
  const dateLabel = t(habit ? "todos.start" : "todos.due");
  const timeLabel = t("todos.time");

  function choose(patch: Partial<TodoDraft>) {
    update(patch);
    tools.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus({ preventScroll: true });
    onOpen();
  }

  function control(key: Property, Icon: LucideIcon, label: string, value?: string) {
    return <button type="button" className={cn(TOOL_PAGE_FILTER, "todo-property", value && "text-ink")}
      aria-label={label} aria-expanded={active === key} aria-controls={id} title={value ? [label, value].join(" · ") : label}
      onClick={() => onOpen(active === key ? undefined : key)}>
      <Icon size={14} aria-hidden="true" /><bdi className="truncate">{value || label}</bdi>
    </button>;
  }

  function clear(label: string, onClick: () => void) {
    return <button type="button" className="ui-icon-button shrink-0" title={label} aria-label={label} onClick={onClick}>
      <X size={16} aria-hidden="true" />
    </button>;
  }

  function options(): ReactNode {
    switch (active) {
      case "date":
        return <>
          {(["today", "tomorrow"] as const).map((day) => (!first || first >= days[day]) &&
            <button type="button" key={day} className={TOOL_PAGE_FILTER} aria-pressed={draft.due === days[day]}
              onClick={() => choose({ due: days[day] })}>{t(`todos.${day}`)}</button>)}
          <input type="date" aria-label={dateLabel} value={draft.due ?? ""} min="0001-01-01" max={first ?? "9999-12-31"}
            className="todo-property-input min-w-32 flex-1" required={habit}
            onChange={(event) => {
              const due = event.target.value;
              if (due && event.target.validity.valid) update({ due });
              else if (!due && !habit) update({ due: null, time: undefined, repeat: undefined, remind: undefined });
            }} />
          {draft.due && !habit && clear(t("todos.clearDate"), () => choose({ due: null, time: undefined, repeat: undefined, remind: undefined }))}
        </>;
      case "time":
        return <>
          <input type="time" aria-label={timeLabel} value={draft.time ?? ""} className="todo-property-input"
            onChange={(event) => {
              const time = event.target.value;
              update(time ? { time, due: draft.due ?? days.today } : { time: undefined, remind: undefined });
            }} />
          {draft.time && <>
            {clear(t("todos.clearTime"), () => choose({ time: undefined, remind: undefined }))}
            <label className="ms-auto flex min-h-9 items-center gap-2 text-ink-secondary">
              {t("todos.remind")}
              <Switch checked={!!draft.remind} aria-label={t("todos.remind")} onClick={() => update({ remind: !draft.remind })} />
            </label>
          </>}
        </>;
      case "repeat":
        return <>
          <button type="button" className={TOOL_PAGE_FILTER} aria-pressed={!draft.repeat}
            onClick={() => choose({ repeat: undefined })}>{t("todos.never")}</button>
          {TODO_REPEATS.map((repeat) => <button type="button" key={repeat} className={TOOL_PAGE_FILTER}
            aria-pressed={draft.repeat === repeat} onClick={() => choose({ repeat, due: draft.due ?? days.today })}>
            {t(`todos.${repeat}`)}
          </button>)}
        </>;
      case "group":
        return <>
          <input type="text" dir="auto" className="todo-property-input w-full" maxLength={TODO_LIMITS.list}
            value={draft.list} aria-label={t("todos.groupName")} placeholder={t("todos.listHint")}
            onChange={(event) => update({ list: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              choose({ list: draft.list.trim() });
            }} />
          {["", ...lists].map((name) => <button key={name} type="button" title={name}
            className={cn(TOOL_PAGE_FILTER, "max-w-full")} aria-pressed={draft.list === name} onClick={() => choose({ list: name })}>
            <bdi className="truncate">{name || t("todos.ungrouped")}</bdi>
          </button>)}
        </>;
      case "history":
        return draft.checkIns?.slice().reverse().map((day) =>
          <time key={day} dateTime={day} className="px-2 py-1 text-xs tabular-nums text-ink-secondary">{day}</time>);
    }
  }

  return <div>
    <div ref={tools} className="todo-property-bar">
      {control("date", CalendarDays, habit ? dateLabel : t("todos.setDay"), draft.due ? dayName(draft.due, days) : undefined)}
      {control("time", draft.remind ? Bell : Clock3, timeLabel, draft.time)}
      {!habit && control("repeat", Repeat2, t("todos.repeat"), draft.repeat && t(`todos.${draft.repeat}`))}
      {!habit && control("group", Folder, t("todos.groups"), draft.list)}
      {!!draft.checkIns?.length && control("history", History, t("todos.history"), t("todos.total", { count: draft.checkIns.length }))}
    </div>
    <div id={id} hidden={!active}>
      {active && <div key={active} className="todo-picker animate-msg-in motion-reduce:animate-none">{options()}</div>}
    </div>
    {habit && <label className="mt-4 flex min-h-8 items-center justify-between gap-2 text-ink-secondary">
      {t("todos.showInList")}
      <Switch checked={draft.showInList !== false} aria-label={t("todos.showInList")}
        onClick={() => update({ showInList: draft.showInList === false })} />
    </label>}
  </div>;
}
