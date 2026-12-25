import { X } from "lucide-react";
import { t } from "@/lib/i18n";
import { ELEVATED_FLOAT, ELEVATED_HOVER } from "./elevated";

export function SuggestedReplyBubble({ id, text, onFocusInput, onDismiss }: {
  id: string;
  text: string;
  onFocusInput: () => void;
  onDismiss: () => void;
}) {
  return (
    <div data-suggested-reply="" className={`flex items-center rounded-2xl text-ink ${ELEVATED_FLOAT} ${ELEVATED_HOVER}`} onKeyDown={(event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onDismiss();
      onFocusInput();
    }}>
      <button type="button" onClick={onFocusInput} title={text} dir="auto" id={id}
        className="min-w-0 rounded-2xl py-1.5 ps-3 pe-1 wrap-anywhere text-start text-[13px] leading-5 text-ink focus-visible:outline-2 focus-visible:outline-focus">
        {text}
        <span className="sr-only">{t("composer.suggestion.hint")}</span>
      </button>
      <button type="button" aria-label={t("common.close")} onClick={onDismiss}
        className="me-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-ink-tertiary hover:bg-ink/[0.06] hover:text-ink focus-visible:outline-2 focus-visible:outline-focus touch:size-9">
        <X size={13} aria-hidden="true" />
      </button>
    </div>
  );
}
