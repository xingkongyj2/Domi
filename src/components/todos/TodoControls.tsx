import { Check, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";

type ToggleProps = { checked: boolean; disabled?: boolean; onChange: () => void };

export function TodoNotesPreview({ notes }: { notes: string }) {
  const text = notes.trim();
  if (!text) return null;
  return <span dir="auto" className="todo-notes-preview mt-1 line-clamp-2 text-xs font-normal leading-[18px] whitespace-pre-line text-ink-secondary [overflow-wrap:anywhere]">
    {text}
  </span>;
}

export function Importance({ checked, disabled, onChange }: ToggleProps) {
  const label = t(checked ? "todos.unstar" : "todos.star");
  return (
    <button type="button" className={cn("ui-icon-button shrink-0", checked && "text-accent-text")}
      aria-pressed={checked} aria-label={label} title={label} aria-disabled={disabled} onClick={disabled ? undefined : onChange}>
      <Star size={16} aria-hidden="true" className={checked ? "fill-current" : undefined} />
    </button>
  );
}

export function TodoCheck({ checked, disabled, onChange, title }: ToggleProps & { title: string }) {
  const label = t(checked ? "todos.reopen" : "todos.complete", { title });
  return (
    <button type="button" role="checkbox" className="ui-icon-button shrink-0 rounded-full"
      aria-checked={checked} aria-label={label} title={label} aria-disabled={disabled} onClick={disabled ? undefined : onChange}>
      <span className={cn("flex size-4 items-center justify-center rounded-full border transition-colors duration-[120ms] motion-reduce:transition-none",
        checked ? "border-ink bg-ink text-app" : "border-ink-tertiary")}>
        {checked && <Check size={12} strokeWidth={3} aria-hidden="true" className="animate-pop-in motion-reduce:animate-none" />}
      </span>
    </button>
  );
}
