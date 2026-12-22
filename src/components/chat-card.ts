import { cn } from "@/lib/cn";
import { FLOAT_SURFACE } from "./elevated";

/** Full-width AI reply slot aligned flush with bot text (excludes the bot avatar column inside .chat-column). */
export const CHAT_REPLY_BOX = "chat-reply-box";

/** Shrink-to-fit AI reply row aligned flush with bot text (excludes the bot avatar column inside .chat-column). */
export const CHAT_REPLY_FIT = "chat-reply-fit";

/** Matches the chat transcript text width (automatically aligns left & right text edges inside .chat-column). */
export const CHAT_CARD_WIDTH = "chat-card-box w-full max-w-[min(var(--chat-bubble-max),var(--chat-card-pct))]";

export const CHAT_CARD_SURFACE = `${CHAT_CARD_WIDTH} rounded-4xl text-start ${FLOAT_SURFACE}`;

export const CHAT_CARD_QUIET_SURFACE = `${CHAT_CARD_WIDTH} rounded-2xl bg-panel text-start`;

export const CHAT_CARD_TRAY = "flex flex-wrap items-center gap-2 border-t border-ink/[0.06] px-5 py-2.5";

const CARD_BTN_FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-45";

const CARD_BTN_BASE =
  `inline-flex h-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium leading-none transition-[background-color,color,box-shadow] duration-[120ms] motion-reduce:transition-none [&>svg]:shrink-0 pointer-coarse:h-10 ${CARD_BTN_FOCUS}`;

const CARD_BTN_COMPACT_BASE =
  `inline-flex h-7 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12px] font-medium leading-none transition-[background-color,color,box-shadow] duration-[120ms] motion-reduce:transition-none [&>svg]:shrink-0 pointer-coarse:h-9 ${CARD_BTN_FOCUS}`;

export const CHAT_CARD_BTN_PRIMARY = `${CARD_BTN_BASE} ui-button-primary bg-accent text-accent-ink hover:brightness-110`;

export const CHAT_CARD_BTN_SECONDARY =
  `${CARD_BTN_BASE} bg-ink/[0.06] text-ink ring-1 ring-inset ring-ink/[0.09] enabled:hover:bg-ink/[0.11] enabled:active:bg-ink/[0.15]`;

export const CHAT_CARD_BTN_ACCENT =
  `${CARD_BTN_BASE} bg-accent/10 text-accent-text ring-1 ring-inset ring-accent/20 enabled:hover:bg-accent/16 enabled:active:bg-accent/22`;

export const CHAT_CARD_BTN_WARNING =
  `${CARD_BTN_BASE} bg-warning/14 text-warning ring-1 ring-inset ring-warning/25 enabled:hover:bg-warning/22 enabled:active:bg-warning/28`;

export const CHAT_CARD_BTN_DANGER =
  `${CARD_BTN_BASE} bg-danger/10 text-danger ring-1 ring-inset ring-danger/22 enabled:hover:bg-danger/16 enabled:active:bg-danger/22`;

export const CHAT_CARD_BTN_COMPACT =
  `${CARD_BTN_COMPACT_BASE} bg-ink/[0.06] text-ink ring-1 ring-inset ring-ink/[0.09] enabled:hover:bg-ink/[0.11] enabled:active:bg-ink/[0.15]`;

export const CHAT_CARD_BTN_COMPACT_ACCENT =
  `${CARD_BTN_COMPACT_BASE} bg-accent/10 text-accent-text ring-1 ring-inset ring-accent/20 enabled:hover:bg-accent/16 enabled:active:bg-accent/22`;

export type ChatCardTone = "neutral" | "accent" | "success" | "warning" | "danger";

const STATUS_DOT_TONE: Record<ChatCardTone, string> = {
  neutral: "bg-ink/35",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

const STATUS_TEXT_TONE: Record<ChatCardTone, string> = {
  neutral: "text-ink-secondary",
  accent: "text-accent-text",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

/** Subtle status dot paired with crisp label text — restrained, no heavy filled badge boxes. */
export function chatCardStatusDot(tone: ChatCardTone, className?: string): string {
  return cn("inline-block size-1.5 shrink-0 rounded-full", STATUS_DOT_TONE[tone], className);
}

export function chatCardStatusText(tone: ChatCardTone, className?: string): string {
  return cn("inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium leading-4", STATUS_TEXT_TONE[tone], className);
}
