import { TOOL_PAGE_FILTER } from "@/components/ToolPageShell";
import { Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { TODO_LIMITS, type TodoDraft, type TodoStep } from "../../../shared/todos";
import { Importance, TodoCheck } from "./TodoControls";
import type { Days } from "./todo-list";
import type { useTodos } from "./use-todos";

const field = "min-w-0 w-full rounded-lg border border-hairline bg-inset px-3 text-[13px] text-ink placeholder:text-ink-tertiary focus:border-focus";

function Steps({ steps, onChange }: { steps: TodoStep[]; onChange: (steps: TodoStep[]) => void }) {
  const fields = useRef<HTMLDivElement>(null);
  const rows = steps.length < TODO_LIMITS.steps ? [...steps, { title: "", done: false }] : steps;
  function focus(index: number) {
    requestAnimationFrame(() => fields.current?.querySelectorAll("input")[index]?.focus());
  }

  return <div ref={fields}>
    {rows.map((step, index) => {
      const last = index === steps.length;
      const update = (patch: Partial<TodoStep>) => {
        const next = steps.slice();
        next[index] = { ...step, ...patch };
        onChange(next);
      };
      return (
        <div key={index} className="flex items-center gap-1">
          {last ? <span className="flex w-8 shrink-0 justify-center text-ink-secondary"><Plus size={16} aria-hidden="true" /></span>
            : <TodoCheck title={step.title} checked={step.done} onChange={() => update({ done: !step.done })} />}
          <input dir="auto" aria-label={t("todos.step", { number: index + 1 })} placeholder={t("todos.addStep")}
            className={cn("h-9 min-w-0 flex-1 rounded-lg px-1 placeholder:text-ink-tertiary", step.done && "text-ink-secondary line-through")}
            maxLength={TODO_LIMITS.title} value={step.title} onChange={(event) => update({ title: event.target.value })}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (step.title.trim()) focus(index + 1);
            }} />
          {!last && <button type="button" className="ui-icon-button shrink-0" aria-label={t("todos.removeStep", { title: step.title })}
            title={t("common.delete")} onClick={() => {
              onChange(steps.filter((_, i) => i !== index));
              focus(index);
            }}><X size={16} aria-hidden="true" /></button>}
        </div>
      );
    })}
  </div>;
}

export function TodoEditor({ initial, editing, days, lists, saving, failure, onSave, onClose }: {
  initial: TodoDraft;
  editing: boolean;
  days: Days;
  lists: string[];
  saving: boolean;
  failure: ReturnType<typeof useTodos>["failure"];
  onSave: (draft: TodoDraft, copy: boolean) => void;
  onClose: () => void;
}) {
  const modal = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLInputElement>(null);
  const heading = useId();
  const suggestions = useId();
  const [draft, setDraft] = useState(initial);
  const copy = editing && failure === "todos.conflict";
  const close = () => { if (!saving) onClose(); };
  useModalDialog(modal, close);
  useEffect(() => { title.current?.focus(); }, []);

  function update(patch: Partial<TodoDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim() || saving) return;
    const steps = draft.steps.filter((step) => step.title.trim());
    onSave({ ...draft, title: draft.title.trim(), list: draft.list.trim(), steps }, copy);
  }

  return createPortal(
    <div className="todo-modal ui-scrim fixed inset-0 z-[70] flex items-center justify-center p-4 animate-fade-in motion-reduce:animate-none"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div ref={modal} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby={heading} aria-busy={saving}
        className="ui-modal w-full max-w-lg animate-pop-in overflow-hidden text-[13px] text-ink motion-reduce:animate-none">
        <form onSubmit={submit} className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between gap-2 px-5 pt-4">
            <h2 id={heading} className="truncate text-[20px] font-semibold tracking-[-0.01em]">{t(editing ? "todos.edit" : "todos.new")}</h2>
            <button type="button" className="ui-icon-button" aria-label={t("common.close")} onClick={close} disabled={saving}>
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <fieldset disabled={saving} className="min-h-0 min-w-0 space-y-4 overflow-y-auto px-5 py-4">
            <div className="flex items-center gap-2">
              <input ref={title} dir="auto" className={cn(field, "h-9 font-medium")} aria-label={t("todos.name")}
                placeholder={t("todos.placeholder")} maxLength={TODO_LIMITS.title} value={draft.title}
                onChange={(event) => update({ title: event.target.value })} />
              <Importance checked={draft.important} onChange={() => update({ important: !draft.important })} />
            </div>
            <div className="space-y-2">
              <div className="text-ink-secondary">{t("todos.due")}</div>
              <div className="flex flex-wrap items-center gap-2">
                {(["today", "tomorrow"] as const).map((day) => (
                  <button key={day} className={TOOL_PAGE_FILTER} type="button" aria-pressed={draft.due === days[day]}
                    onClick={() => update({ due: days[day] })}>{t(`todos.${day}`)}</button>
                ))}
                <input type="date" aria-label={t("todos.due")} value={draft.due ?? ""} min="0001-01-01" max="9999-12-31"
                  className={cn(field, "h-8 w-auto min-w-32 flex-1 [color-scheme:var(--code-color-scheme)]")}
                  onChange={(event) => update({ due: event.target.value || null })} />
                {draft.due && <button type="button" className="ui-icon-button" title={t("todos.clearDate")} aria-label={t("todos.clearDate")}
                  onClick={() => update({ due: null })}><X size={16} aria-hidden="true" /></button>}
              </div>
            </div>
            <label className="flex flex-col gap-2 text-ink-secondary">
              <span>{t("todos.list")}</span>
              <input list={suggestions} dir="auto" value={draft.list} className={cn(field, "block h-9")} placeholder={t("todos.listHint")}
                maxLength={TODO_LIMITS.list} onChange={(event) => update({ list: event.target.value })} />
              <datalist id={suggestions}>{lists.map((list) => <option key={list} value={list} />)}</datalist>
            </label>
            <label className="flex flex-col gap-2 text-ink-secondary">
              <span>{t("todos.notes")}</span>
              <textarea className={cn(field, "block min-h-20 resize-y py-2")} dir="auto" maxLength={TODO_LIMITS.notes}
                value={draft.notes} onChange={(event) => update({ notes: event.target.value })} />
            </label>
            <div className="space-y-1">
              <div className="text-ink-secondary">{t("todos.steps")}</div>
              <Steps steps={draft.steps} onChange={(steps) => update({ steps })} />
            </div>
          </fieldset>
          {failure && <p role="alert" className="px-5 pb-2 text-danger">{t(failure)}</p>}
          <div className="flex justify-end gap-2 px-5 pb-5 pt-1">
            <button type="button" className="ui-button" onClick={close} disabled={saving}>{t("common.cancel")}</button>
            <button type="submit" className="ui-button ui-button-primary" disabled={saving || !draft.title.trim()}>
              {t(copy ? "todos.copy" : editing ? "common.save" : "common.add")}
            </button>
          </div>
        </form>
      </div>
    </div>, document.body,
  );
}
