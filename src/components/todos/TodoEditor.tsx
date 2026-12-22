import { Plus, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { TOOL_PAGE_FILTER, TOOL_PAGE_TITLE } from "@/components/ToolPageShell";
import { TuanziMascot } from "@/components/tuanzi/TuanziMascot";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { TODO_LIMITS, type TodoDraft } from "../../../shared/todos";
import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { Importance, TodoCheck } from "./TodoControls";
import { TodoProperties, type Property } from "./TodoProperties";
import type { Days } from "./todo-list";
import type { useTodos } from "./use-todos";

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
  const fields = useRef<HTMLDivElement>(null);
  const stepsId = useId();
  const [draft, setDraft] = useState(initial);
  const [property, setProperty] = useState<Property>();
  const habit = !!draft.checkIns;
  const character = habit ? TUANZI_PRESETS.habits : draft.due ? TUANZI_PRESETS.sun : TUANZI_PRESETS.travel;
  const label = habit ? t(editing ? "todos.editHabit" : "todos.newHabit") : t(editing ? "todos.edit" : "todos.new");
  const copy = editing && failure === "todos.conflict";
  const close = () => { if (!saving) onClose(); };
  useModalDialog(modal, () => {
    if (!property) return close();
    modal.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus({ preventScroll: true });
    setProperty(undefined);
  });
  useEffect(() => { title.current?.focus(); }, []);
  useLayoutEffect(() => {
    if (property) modal.current?.querySelector(".todo-picker")?.scrollIntoView?.({ block: "nearest" });
  }, [property]);

  function update(patch: Partial<TodoDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }
  function focusStep(index: number) {
    requestAnimationFrame(() => {
      const inputs = fields.current?.querySelectorAll("input");
      (inputs?.[index] ?? inputs?.[index - 1] ?? title.current)?.focus();
    });
  }
  function addStep() {
    const { steps } = draft;
    setProperty(undefined);
    const empty = steps.findIndex((step) => !step.title.trim());
    if (empty !== -1) return focusStep(empty);
    if (steps.length === TODO_LIMITS.steps) return;
    update({ steps: [...steps, { title: "", done: false }] });
    focusStep(steps.length);
  }
  function removeStep(index: number) {
    update({ steps: draft.steps.filter((_, i) => i !== index) });
    focusStep(index);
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
      <div ref={modal} role="dialog" tabIndex={-1} aria-modal="true" aria-label={label} aria-busy={saving}
        className="ui-modal todo-editor w-full max-w-lg animate-pop-in overflow-hidden text-[13px] text-ink motion-reduce:animate-none">
        <form onSubmit={submit} className="flex max-h-[90dvh] flex-col" onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.requestSubmit();
          }
        }}>
          <fieldset disabled={saving} className="todo-editor-body min-h-0 min-w-0 overflow-y-auto">
            <div className="todo-editor-heading">
              <TuanziMascot key={character} variant={character} size={44} animated={false} trackPointer={false}
                mood={draft.important ? "happy" : "idle"} className="animate-fade-in motion-reduce:animate-none" />
              <input ref={title} dir="auto" className={cn(TOOL_PAGE_TITLE, "todo-title-input")} aria-label={t("todos.name")}
                placeholder={t(habit ? "todos.habitName" : "todos.taskTitle")} maxLength={TODO_LIMITS.title} value={draft.title}
                onChange={(event) => update({ title: event.target.value })} />
              {!habit && <Importance checked={draft.important} onChange={() => update({ important: !draft.important })} />}
            </div>
            <textarea className="todo-notes-input" dir="auto" rows={1} maxLength={TODO_LIMITS.notes}
              aria-label={t("todos.notes")} placeholder={t("todos.addNotes")} value={draft.notes}
              onChange={(event) => update({ notes: event.target.value })} />
            {!habit && <div id={stepsId} ref={fields} className="todo-steps">
              {draft.steps.map((step, index) => {
                const change = (patch: Partial<typeof step>) => update({
                  steps: draft.steps.map((entry, i) => index === i ? { ...entry, ...patch } : entry),
                });
                return <div className="todo-step animate-msg-in motion-reduce:animate-none" key={index}>
                  <TodoCheck title={step.title} checked={step.done} onChange={() => change({ done: !step.done })} />
                  <input dir="auto" aria-label={t("todos.step", { number: index + 1 })} placeholder={t("todos.addStep")}
                    className={cn("min-w-0 flex-1 bg-transparent placeholder:text-ink-tertiary", step.done && "text-ink-secondary line-through")}
                    maxLength={TODO_LIMITS.title} value={step.title} onChange={(event) => change({ title: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.nativeEvent.isComposing || event.metaKey || event.ctrlKey) return;
                      if (event.key === "Enter") {
                        event.preventDefault();
                        if (step.title.trim()) {
                          if (index === draft.steps.length - 1) addStep();
                          else focusStep(index + 1);
                        }
                      }
                      if (event.key === "Backspace" && !step.title) {
                        event.preventDefault();
                        removeStep(index);
                      }
                    }} />
                  <button type="button" className="ui-icon-button shrink-0" aria-label={t("todos.removeStep", { title: step.title })}
                    title={t("common.delete")} onClick={() => removeStep(index)}><X size={16} aria-hidden="true" /></button>
                </div>;
              })}
            </div>}
            <TodoProperties draft={draft} days={days} lists={lists} active={property} onOpen={setProperty} update={update} />
          </fieldset>
          {failure && <p role="alert" className="px-5 pb-2 text-danger">{t(failure)}</p>}
          <div className="todo-editor-actions">
            {!habit && draft.steps.length < TODO_LIMITS.steps && <button type="button" className={cn(TOOL_PAGE_FILTER, "todo-add-step")}
              onClick={addStep} aria-controls={stepsId} disabled={saving}>
              <Plus size={16} aria-hidden="true" /><span>{t("todos.addStep")}</span>
            </button>}
            <button type="button" className="ui-button ms-auto" onClick={close} disabled={saving}>{t("common.cancel")}</button>
            <button type="submit" className="ui-button ui-button-primary" disabled={saving || !draft.title.trim()}>
              {t(copy ? "todos.copy" : editing ? "common.save" : "common.add")}
            </button>
          </div>
        </form>
      </div>
    </div>, document.body,
  );
}
