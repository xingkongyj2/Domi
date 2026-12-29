import { ArrowLeft, X } from "lucide-react";
import { NavigationIcon } from "./NavigationIcon";
import { shortcutLabel } from "./ShortcutHint";
import type { CSSProperties, ReactNode, Ref } from "react";

import { brandStatus, productName } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { isMacPlatform } from "@/lib/keyboard-shortcuts";
import { t } from "@/lib/i18n";
import { ELEVATED_CONTROL, ELEVATED_HOVER, ELEVATED_TINT } from "./elevated";
import { SidebarModeIcon, type SidebarMode } from "./SidePanelIcon";

export function DomiMark({ className }: { className?: string }) {
  return (
    <span data-sidebar-brand-icon="" className={cn("inline-flex shrink-0 items-center justify-center", className)} aria-hidden="true">
      <img src="/app-icon.svg?v=plush" alt="" draggable={false} className="size-full" />
    </span>
  );
}

export function DomiWordmark({ label = "Domi", className }: { label?: string; className?: string }) {
  return (
    <svg
      data-sidebar-brand-title=""
      viewBox="0 0 141 50"
      role="img"
      aria-label={label}
      fill="currentColor"
      className={cn("w-auto shrink-0 text-ink", className)}
    >
      <path fillRule="evenodd" d="M2 4H19C34 4 41 12 41 25S33 46 19 46H2ZM14 14V36H19C26 36 29 32 29 25S26 14 19 14Z M57 14C68 14 74 21 74 30.5S68 47 57 47S40 40 40 30.5S46 14 57 14ZM57 22.5C53 22.5 51 25 51 30.5S53 38.5 57 38.5S63 36 63 30.5S61 22.5 57 22.5Z" />
      <path d="M75 15H85.5V19C90 12 102 12 105 19C112 10 126 13 126 25V46H115V28C115 21 106 21 106 28V46H95V28C95 21 86 21 86 28V46H75ZM128 15H139V46H128ZM128 3H139V12H128Z" />
    </svg>
  );
}

export function SidebarWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0 flex-col", className)}>
      <DomiWordmark className="w-full" />
      <svg aria-hidden="true" data-sidebar-brand-smile="" viewBox="0 0 141 17" className="w-full overflow-visible">
        <path d="M8 1Q65 27 135 -1" stroke="#ffc426" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      </svg>
    </span>
  );
}

export function SidebarBrandHeader({ compact = false, className }: { compact?: boolean; className?: string }) {
  const customBrand = brandStatus().source === "file";
  const name = productName();
  return (
    <div
      data-sidebar-brand=""
      className={cn(
        "flex w-full min-w-0 items-center justify-center",
        compact ? "px-1.5" : "px-3 py-1",
        className,
      )}
    >
      {customBrand ? (
        <span
          data-sidebar-brand-title=""
          className={cn(
            "min-w-0 truncate text-center font-semibold uppercase tracking-[0.08em] text-ink",
            compact ? "text-[15px] leading-5" : "text-[16px] leading-6",
          )}
        >
          {name}
        </span>
      ) : (
        <SidebarWordmark className={compact ? "w-14" : "w-16"} />
      )}
    </div>
  );
}

/** Keyboard focus on a Simple row or tile: the focus ring drawn inside its edge. */
export const SIMPLE_ROW_FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2! focus-visible:outline-focus";

const SIMPLE_TOP = "flex size-9 shrink-0 items-center justify-center rounded-full text-ink/90";
const SIMPLE_TOP_FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
export const SIMPLE_TOP_BUTTON = `${SIMPLE_TOP} ${ELEVATED_CONTROL} ${ELEVATED_HOVER} ${SIMPLE_TOP_FOCUS}`;
export const SIMPLE_TOP_TOGGLE = `${SIMPLE_TOP} ${ELEVATED_CONTROL} ${ELEVATED_TINT} ${SIMPLE_TOP_FOCUS}`;

/** Quiet borderless toolbar button used in Simple sidebar top row and rail. */
export const SIDEBAR_GHOST_BUTTON = `flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors duration-[120ms] hover:bg-ink/[0.06] hover:text-ink active:bg-ink/[0.08] ${SIMPLE_TOP_FOCUS}`;

export function shortcutPrefix(): string {
  return isMacPlatform() ? "⌘" : "Ctrl+";
}

export function SettingsCloseButton({ onClose, done = false }: { onClose: () => void; done?: boolean }) {
  const label = t("settings.close");
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={label}
      title={`${label} (${shortcutLabel("close-panel")})`}
      className={cn(
        SIDEBAR_GHOST_BUTTON, done ? "text-[13px] font-medium" : "rounded-full text-ink/90",
        SIMPLE_ROW_FOCUS, "size-9 touch:size-10 motion-reduce:transition-none",
      )}
    >
      {done ? t("common.done") : <ArrowLeft size={16} aria-hidden="true" className="rtl:-scale-x-100" />}
    </button>
  );
}

export function SidebarSimpleNavTop(props: { onCloseSettings: () => void } | {
  searchOpen?: boolean;
  createOpen?: boolean;
  onSearch: () => void;
  onCreate: () => void;
}) {
  const mod = shortcutPrefix();
  const buttonClass = cn(SIMPLE_CORNER_BUTTON, "size-9 touch:size-10");
  const settings = "onCloseSettings" in props;
  return (
    <div data-sidebar-nav-top="" className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center px-3 pb-1">
      <div className={cn("flex w-11", settings && "justify-center")}>
        {settings ? <SettingsCloseButton onClose={props.onCloseSettings} /> : (
          <button
            type="button"
            data-sidebar-search-item=""
            aria-haspopup="dialog"
            aria-expanded={props.searchOpen ?? false}
            onClick={props.onSearch}
            aria-label={t("sidebar.searchAria")}
            title={`${t("sidebar.search")} (${mod}K)`}
            className={buttonClass}
          >
            <NavigationIcon name="search" />
          </button>
        )}
      </div>
      <SidebarBrandHeader className="[&_[data-sidebar-brand-smile]]:absolute [&_[data-sidebar-brand-smile]]:top-full" />
      <div className="flex w-11 justify-end">
        {!settings && (
          <button
            type="button"
            data-sidebar-new-item=""
            aria-haspopup="dialog"
            aria-expanded={props.createOpen ?? false}
            onClick={props.onCreate}
            aria-label={t("sidebar.newAction")}
            title={`${t("sidebar.newAction")} (${mod}N)`}
            className={buttonClass}
          >
            <NavigationIcon name="create" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Search and New in the top corner of Simple's sidebar in a framed window: plain icons, each its own button. */
export const SIMPLE_CORNER_BUTTON = `flex size-[26px] shrink-0 items-center justify-center rounded-lg text-ink-secondary transition-colors hover:bg-ink/[0.06] hover:text-ink aria-expanded:bg-ink/[0.06] aria-expanded:text-ink ${SIMPLE_TOP_FOCUS}`;

/** The round control at either end of the phone bot list's top row. */
export const PHONE_TOP_BUTTON = "flex size-10 shrink-0 items-center justify-center rounded-full border border-hairline bg-card text-ink hover:bg-raised focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export const SIMPLE_RAIL_BUTTON = "flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-secondary hover:bg-raised/60 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export function SidebarSearchToggle({ open, onToggle, corner = false, ref }: { open: boolean; onToggle: () => void; corner?: boolean; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      data-sidebar-search-toggle
      onClick={onToggle}
      aria-label={t("sidebar.searchAria")}
      aria-expanded={open}
      title={t("sidebar.searchAria")}
      className={corner ? SIMPLE_CORNER_BUTTON : SIMPLE_TOP_BUTTON}
    >
      <NavigationIcon name="search" />
    </button>
  );
}

export function SidebarModeToggle({ split, mode, onToggle, rail = false }: { split: boolean; mode?: SidebarMode; onToggle: () => void; rail?: boolean }) {
  const resolved: SidebarMode = mode ?? (split ? "split" : "single");
  const label = t(resolved === "split" ? "sidebar.expandToList" : "sidebar.collapseToRail");
  return (
    <button
      type="button"
      data-sidebar-mode-toggle={resolved}
      onClick={onToggle}
      aria-label={label}
      title={label}
      aria-pressed={resolved === "split"}
      className={cn(
        rail ? "flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-secondary transition-colors duration-[120ms] hover:bg-ink/[0.06] hover:text-ink" : SIDEBAR_GHOST_BUTTON,
        "text-ink-tertiary hover:text-ink",
        SIMPLE_TOP_FOCUS,
      )}
    >
      <SidebarModeIcon size={17} mode={resolved} />
    </button>
  );
}

export function SidebarSimpleSearchBar({
  query,
  onQuery,
  inputRef,
  placeholder = t("sidebar.searchPlaceholder"),
  label = t("sidebar.searchAria"),
  clearLabel = t("sidebar.searchClose"),
  onKeyDown,
  inputData,
  className,
}: {
  query: string;
  onQuery: (query: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  placeholder?: string;
  label?: string;
  clearLabel?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  inputData?: { [attribute: `data-${string}`]: string };
  className?: string;
}) {
  return (
    <div
      data-sidebar-search-bar=""
      className={cn("flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full bg-ink/[0.045] pl-3 pr-2 text-ink-secondary transition-colors hover:bg-ink/[0.065] focus-within:bg-composer focus-within:shadow-(--shadow-float)", className)}
    >
      <NavigationIcon name="search" className="shrink-0 text-ink-tertiary" />
      <input
        {...inputData}
        ref={inputRef}
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={onKeyDown ?? ((event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          onQuery("");
        })}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink placeholder:text-ink-tertiary focus:outline-none"
      />
      {query && (
        <button
          type="button"
          onClick={(event) => {
            event.currentTarget.parentElement?.querySelector("input")?.focus();
            onQuery("");
          }}
          aria-label={clearLabel}
          title={clearLabel}
          className="flex size-5 shrink-0 items-center justify-center rounded-full text-ink-tertiary hover:bg-ink/[0.06] hover:text-ink"
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function SidebarSimpleTopBar({
  lights,
  query,
  onQuery,
  inputRef,
  plusControl,
  onToggleMode,
  windowDragStyle,
  windowNoDragStyle,
}: {
  lights: boolean;
  framed: boolean;
  query: string;
  onQuery: (query: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  plusControl: ReactNode;
  onToggleMode: () => void;
  windowDragStyle?: CSSProperties;
  windowNoDragStyle?: CSSProperties;
}) {
  return (
    <div data-sidebar-top-row="simple" className="flex flex-col" style={windowDragStyle}>
      {lights && (
        <div className="flex h-10 items-center justify-between px-3">
          <div aria-hidden="true" data-traffic-light-space className="w-[72px] shrink-0" />
        </div>
      )}
      <div className={cn("px-3", lights ? "pt-0.5" : "pt-3")} style={windowNoDragStyle}>
        <SidebarBrandHeader />
      </div>
      <div
        data-sidebar-top-buttons
        className="relative flex items-center gap-1 px-3 pb-2 pt-0.5"
        style={windowNoDragStyle}
      >
        <SidebarSimpleSearchBar query={query} onQuery={onQuery} inputRef={inputRef} />
        {plusControl}
        <SidebarModeToggle split={false} onToggle={onToggleMode} />
      </div>
    </div>
  );
}

export function SidebarSearchPill({ query, onQuery, onClose }: { query: string; onQuery: (query: string) => void; onClose: () => void }) {
  return (
    <div data-sidebar-search-pill className="px-3 pb-2 pt-0.5">
      <div className={cn("flex h-[34px] items-center gap-2 rounded-full pl-3 pr-1.5 text-ink-secondary focus-within:ring-focus", ELEVATED_CONTROL)}>
        <NavigationIcon name="search" className="shrink-0" />
        <input
          autoFocus
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            onClose();
          }}
          placeholder={t("sidebar.searchAria")}
          aria-label={t("sidebar.searchAria")}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink placeholder:text-ink-tertiary focus:outline-none"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label={t("sidebar.searchClose")}
          title={t("sidebar.searchClose")}
          className="flex size-6 shrink-0 items-center justify-center rounded-full text-ink-tertiary hover:bg-raised hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
