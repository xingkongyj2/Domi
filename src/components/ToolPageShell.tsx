import type { ReactNode, Ref } from "react";
import { NavigationIcon } from "./NavigationIcon";

import { captionChrome, useCaptionChrome, useDesktopCapabilities, windowFramed } from "@/components/DesktopCapabilities";
import { cn } from "@/lib/cn";

export const TOOL_PAGE_TITLE = "min-w-0 truncate text-[20px] font-semibold tracking-[-0.01em] text-ink";
export const TOOL_PAGE_FILTER = "inline-flex min-h-8 items-center justify-center gap-2 rounded-full px-3 text-[13px] font-medium text-ink-secondary hover:bg-ink/[0.06] hover:text-ink aria-pressed:bg-ink/[0.09] aria-pressed:text-ink touch:min-h-10";

interface ToolPageProps {
  label: string;
  embedded?: boolean;
  children: ReactNode;
  [key: `data-${string}`]: string | undefined;
}

export function ToolPage({ label, embedded = false, children, ...attributes }: ToolPageProps) {
  const Page = embedded ? "section" : "main";
  return (
    <Page {...attributes} aria-label={label} className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-app text-ink animate-workspace-in motion-reduce:animate-none">
      {children}
    </Page>
  );
}

export function WorkspaceTabRow({ children, className }: { children: ReactNode; className?: string }) {
  const { dragProps } = useCaptionChrome();
  return (
    <div className={cn("flex h-16 shrink-0 items-center justify-center self-stretch md:h-14", className)} {...dragProps}>
      {children}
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

export function ToolPageActions({ children }: { children: ReactNode }) {
  const { capabilities } = useDesktopCapabilities();
  const { noDragStyle } = captionChrome(capabilities.windowChrome);
  return <div className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-2" style={noDragStyle}>{children}</div>;
}
