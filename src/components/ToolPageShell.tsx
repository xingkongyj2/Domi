import type { ReactNode, Ref } from "react";
import { ArrowLeft, type LucideIcon } from "lucide-react";

import { captionChrome, useDesktopCapabilities, windowFramed } from "@/components/DesktopCapabilities";
import { cn } from "@/lib/cn";

export const TOOL_PAGE_TITLE = "mr-1 text-[18px] font-semibold tracking-tight text-ink";

export function ToolPage({ label, embedded = false, children }: { label?: string; embedded?: boolean; children: ReactNode }) {
  const Page = embedded ? "section" : "main";
  return <Page aria-label={label} className="flex h-full min-w-0 flex-1 flex-col bg-app animate-workspace-in">{children}</Page>;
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
      className={cn(
        "shrink-0 border-b border-ink/[0.06] bg-app py-3",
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

export function ToolPageHeader({ backLabel, onBack, backRef, backIcon: BackIcon = ArrowLeft, children, ...frame }: ToolPageHeaderFrameProps & {
  backLabel: string;
  onBack: () => void;
  backRef?: Ref<HTMLButtonElement>;
  backIcon?: LucideIcon;
}) {
  const { capabilities } = useDesktopCapabilities();
  const { noDragStyle } = captionChrome(capabilities.windowChrome);
  return (
    <ToolPageHeaderFrame {...frame}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" ref={backRef} onClick={onBack} aria-label={backLabel} title={backLabel} className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-ink/[0.06] hover:text-ink" style={noDragStyle}><BackIcon size={17} aria-hidden="true" /></button>
        {children}
      </div>
    </ToolPageHeaderFrame>
  );
}

export function ToolPageActions({ children }: { children: ReactNode }) {
  const { capabilities } = useDesktopCapabilities();
  const { noDragStyle } = captionChrome(capabilities.windowChrome);
  return <div className="ml-auto flex items-center gap-3" style={noDragStyle}>{children}</div>;
}
