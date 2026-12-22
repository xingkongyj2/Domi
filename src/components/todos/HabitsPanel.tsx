import { Bell, Check, Clock3, Ellipsis, Plus, Trash2 } from "lucide-react";
import { SidebarPopoverMenu } from "@/components/SidebarPopoverMenu";
import { TuanziMascot } from "@/components/tuanzi/TuanziMascot";
import { cn } from "@/lib/cn";
import { intlLocale, t } from "@/lib/i18n";
import type { Todo } from "../../../shared/todos";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { CONTENT_CARD } from "../elevated";
import { TodoNotesPreview } from "./TodoControls";
import { completeTodo, isChecked, localDay, matches, periodOf, shiftDay, streak } from "./todo-list";
import type { useTodos } from "./use-todos";

type Actions = {
  today: string;
  saving: boolean;
  commit: ReturnType<typeof useTodos>["commit"];
  edit: (item?: Todo) => void;
  remove: (item: Todo) => void;
};

const characters = {
  allDay: TUANZI_PRESETS.habits, morning: TUANZI_PRESETS.sun, noon: TUANZI_PRESETS.recipes,
  afternoon: TUANZI_PRESETS.bunny, evening: TUANZI_PRESETS.violet,
};

function HabitCard({ item, today, saving, commit, edit, remove }: Actions & { item: Todo }) {
  const records = item.checkIns!;
  const checked = isChecked(item, today);
  const archived = item.completedAt !== null;
  const pending = item.due! > today;
  const Clock = item.remind ? Bell : Clock3;
  function toggle(day: string) {
    void commit(completeTodo(item, day), isChecked(item, day) ? "todos.checkRemoved" : "todos.checkSaved");
  }
  function archive() {
    void commit([{ type: "save", item: { ...item, completedAt: archived ? null : Date.now() } }],
      archived ? "todos.resumed" : "todos.archived");
  }
  return <li data-todo-id={item.id} className={cn(CONTENT_CARD, "todo-habit animate-msg-in motion-reduce:animate-none")}>
    <div className="flex items-center gap-2">
      <button type="button" aria-label={t("todos.openItem", { title: item.title })} disabled={saving} title={item.title}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-start" onClick={() => edit(item)}>
        <TuanziMascot size={44} animated={false} trackPointer={false} className="shrink-0"
          variant={characters[periodOf(item.time)]} mood={checked ? "happy" : "idle"} />
        <span className="min-w-0">
          <bdi className="block truncate text-[17px] font-semibold tracking-[-0.01em]">{item.title}</bdi>
          <TodoNotesPreview notes={item.notes} />
          <span className="mt-1 flex items-center gap-1 text-xs tabular-nums text-ink-secondary">
            {pending ? t("todos.habitStarts", { date: item.due! }) : <>
              {item.time && <><Clock size={12} aria-hidden="true" />{item.time} · </>}
              {t("todos.daily")}{item.showInList === false && <> · {t("todos.habitOnly")}</>}
            </>}
          </span>
        </span>
      </button>
      <SidebarPopoverMenu ariaLabel={t("todos.options")} triggerTitle={t("todos.options")} align="end" width={216}
        triggerClassName="ui-icon-button" renderTrigger={() => <Ellipsis size={16} aria-hidden="true" />}
        items={[
          { key: "edit", label: t("todos.editHabit"), disabled: saving, onSelect: () => edit(item) },
          { key: "archive", label: t(archived ? "todos.restore" : "todos.archive"), disabled: saving, onSelect: archive },
          { key: "delete", label: t("common.delete"), icon: <Trash2 size={16} aria-hidden="true" />,
            disabled: saving, separatorBefore: true, onSelect: () => remove(item) },
        ]} />
    </div>
    {!archived && <div className="todo-trail" role="group" aria-label={t("todos.habitLog")}>
      {Array.from({ length: 7 }, (_, index) => {
        const day = shiftDay(today, index - 6);
        const date = localDay(day);
        const label = date.toLocaleDateString(intlLocale(), { month: "short", day: "numeric" });
        const done = records.includes(day);
        return <button type="button" key={day} aria-pressed={done} aria-current={day === today ? "date" : undefined}
          className="rounded-lg" disabled={day < item.due! || saving} title={label}
          aria-label={t("todos.checkDay", { date: label, title: item.title })} onClick={() => toggle(day)}>
          {date.getDate()}
          <span>{done && <Check size={16} strokeWidth={2.5} aria-hidden="true" className="animate-pop-in motion-reduce:animate-none" />}</span>
        </button>;
      })}
    </div>}
    <div className="todo-habit-actions">
      <div className="flex min-w-0 flex-wrap gap-x-3 text-xs tabular-nums text-ink-secondary">
        <span>{t("todos.streak", { count: streak(records, today) })}</span>
        <span>{t("todos.total", { count: records.length })}</span>
      </div>
      {archived ? <button type="button" className="ui-pill" disabled={saving} onClick={archive}>{t("todos.restore")}</button>
        : <button type="button" className="ui-pill todo-check-in" aria-pressed={checked} disabled={saving || pending}
          title={pending ? t("todos.startLater") : item.title} onClick={() => toggle(today)}>
          {checked && <Check size={14} aria-hidden="true" className="animate-pop-in motion-reduce:animate-none" />}
          {t(checked ? "todos.checked" : "todos.checkIn")}
        </button>}
    </div>
  </li>;
}

export function HabitViews({ items, archived, setArchived, today }: {
  items: Todo[];
  archived: boolean;
  setArchived: (value: boolean) => void;
  today: string;
}) {
  const started = items.filter((item) => item.checkIns && item.completedAt === null && item.due && item.due <= today);
  const left = started.filter((item) => !isChecked(item, today)).length;
  return <>
    <div className="todo-views">
      <button type="button" className="rounded-md" aria-pressed={!archived} onClick={() => setArchived(false)}>{t("todos.activeHabits")}</button>
      <button type="button" className="rounded-md" aria-pressed={archived} onClick={() => setArchived(true)}>{t("todos.archiveList")}</button>
    </div>
    <span role="status" className="todo-habit-status">
      {!archived && started.length > 0 && (left ?
        <span className="text-xs text-ink-secondary">{t("todos.habitsLeft", { count: left })}</span> :
        <span className="todo-stamp">
          <svg aria-hidden="true" viewBox="0 0 104 40" className="absolute inset-0 size-full" fill="none" stroke="currentColor">
            <path d="M4 22C4 12 20 4 52 4S100 11 100 20 80 36 52 36 4 31 4 22Z" strokeWidth="1.5" />
            <ellipse cx="52" cy="20" rx="45" ry="13.5" strokeDasharray="1.5 2.5" opacity=".55" />
          </svg>
          <TuanziMascot variant={TUANZI_PRESETS.habits} size={21} mood="happy" animated={false} />
          <span>{t("todos.allChecked")}</span>
        </span>)}
    </span>
  </>;
}

export function HabitsPanel({ items, query, archived, ...actions }: Actions & {
  items: Todo[];
  query: string;
  archived: boolean;
}) {
  const habits = items.filter((item) => item.checkIns && matches(item, query));
  const rows = habits.filter((item) => archived === (item.completedAt !== null));
  rows.sort((a, b) => (a.time ?? "24").localeCompare(b.time ?? "24") || a.createdAt - b.createdAt);
  return <section className="animate-msg-in motion-reduce:animate-none">
    {rows.length === 0 ? <div className="todo-empty" role="status">
      {t(query.trim() ? "todos.noHabits" : archived ? "todos.empty.archived" : "todos.empty.habits")}
      {!archived && !query.trim() && <button className="ui-pill" type="button" disabled={actions.saving} onClick={() => actions.edit()}>
        <Plus size={14} aria-hidden="true" />{t("todos.newHabit")}
      </button>}
    </div> : <ul className="todo-habit-grid" key={String(archived)}>
      {rows.map((item) => <HabitCard key={item.id} item={item} {...actions} />)}
    </ul>}
  </section>;
}
