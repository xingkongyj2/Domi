import type { KeyboardEventHandler, ReactNode, Ref } from "react";
import { NavigationIcon } from "./NavigationIcon";

import { captionChrome, useDesktopCapabilities, windowFramed } from "@/components/DesktopCapabilities";
import { cn } from "@/lib/cn";

export const TOOL_PAGE_TITLE = "min-w-0 truncate text-[20px] font-semibold tracking-[-0.01em] text-ink";
export const TOOL_PAGE_SECTION = "min-w-0 truncate text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink";
export const TOOL_PAGE_FILTER = "inline-flex min-h-8 items-center justify-center gap-2 rounded-full px-3 text-[13px] font-medium text-ink-secondary hover:bg-ink/[0.06] hover:text-ink aria-pressed:bg-ink/[0.09] aria-pressed:text-ink touch:min-h-10";

interface ToolPageProps {
  label: string;
  embedded?: boolean;
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
  children: ReactNode;
  [key: `data-${string}`]: string | undefined;
}

export function ToolPage({ label, embedded = false, children, ...attributes }: ToolPageProps) {
  const Page = embedded ? "section" : "main";
  return (
    <Page {...attributes} aria-label={label} className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-app text-ink animate-workspace-in motion-reduce:animate-none data-[workspace-layout=cards]:bg-transparent">
      {children}
    </Page>
  );
}

export function ToolPageHeading({ title, children, tourId, reserveCaption }: {
  title: string;
  children?: ReactNode;
  tourId?: string;
  reserveCaption?: boolean;
}) {
  return (
    <ToolPageHeaderFrame tourId={tourId} reserveCaption={reserveCaption} className="tool-page-column tool-page-heading">
      <h1 className={TOOL_PAGE_TITLE} title={title}>{title}</h1>
      {children}
    </ToolPageHeaderFrame>
  );
}

export function ToolPageContent({ children, scrollRef, className }: {
  children: ReactNode;
  scrollRef?: Ref<HTMLDivElement>;
  className?: string;
}) {
  return (
    <div className="@container min-h-0 min-w-0 flex-1">
      <div className="h-full overflow-y-auto" ref={scrollRef}>
        <div className={cn("tool-page-column tool-page-content pb-12", className)}>{children}</div>
      </div>
    </div>
  );
}

interface ToolPageHeaderFrameProps {
  besideSidebar?: boolean;
  reserveCaption?: boolean;
  tourId?: string;
  className?: string;
  children: ReactNode;
}

/** A full-width header clears the macOS traffic lights. A header beside a sidebar clears the phone's drawer button. */
export function ToolPageHeaderFrame({ besideSidebar = true, reserveCaption = false, tourId, className, children }: ToolPageHeaderFrameProps) {
  const { capabilities } = useDesktopCapabilities();
  const macInset = capabilities.windowChrome === "mac-inset";
  const { dragProps } = captionChrome(capabilities.windowChrome);
  const winInset = reserveCaption || (capabilities.windowChrome === "win-caption" && !windowFramed(capabilities) && !besideSidebar);
  return (
    <header
      data-tour={tourId}
      data-caption-inset={winInset || undefined}
      className={cn(
        "flex shrink-0 flex-wrap items-center gap-2 py-3",
        winInset ? "pr-[140px]" : "pr-4",
        macInset && !windowFramed(capabilities) && !besideSidebar ? "pl-[86px]" : besideSidebar ? "pl-12 md:pl-4" : "pl-4",
        className,
      )}
      {...dragProps}
    >
      {children}
    </header>
  );
}

export function ToolPageHeader({ backLabel, onBack, backRef, children, ...frame }: ToolPageHeaderFrameProps & {
  backLabel: string;
  onBack: () => void;
  backRef?: Ref<HTMLButtonElement>;
}) {
  const { capabilities } = useDesktopCapabilities();
  const { noDragStyle } = captionChrome(capabilities.windowChrome);
  return (
    <ToolPageHeaderFrame {...frame}>
      <button type="button" ref={backRef} onClick={onBack} aria-label={backLabel} title={backLabel} className="ui-icon-button shrink-0 touch:size-10" style={noDragStyle}>
        <NavigationIcon name="back" className="rtl:-scale-x-100" />
      </button>
      {children}
    </ToolPageHeaderFrame>
  );
}

export function ToolPageActions({ children, className }: { children: ReactNode; className?: string }) {
  const { capabilities } = useDesktopCapabilities();
  const { noDragStyle } = captionChrome(capabilities.windowChrome);
  return <div className={cn("ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2", className)} style={noDragStyle}>{children}</div>;
}

export function ToolPageSearch({ label, value, onChange, ...attributes }: {
  label: string;
  value: string;
  onChange(value: string): void;
  [key: `data-${string}`]: string;
}) {
  return (
    <label className="flex h-9 w-52 min-w-0 items-center gap-2 rounded-lg bg-ink/[0.045] px-3 text-ink-secondary focus-within:ring-2 focus-within:ring-focus touch:h-11">
      <NavigationIcon name="search" className="shrink-0" />
      <input {...attributes} type="search" dir="auto" aria-label={label} placeholder={label} value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-tertiary" />
    </label>
  );
}
