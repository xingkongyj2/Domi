import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import type { WindowDragProps } from "../DesktopCapabilities";
import type { SettingsPlace } from "./settings-context";
import type { SettingsContext, SettingsPage } from "./settings-index";
import type { SettingsSub } from "./settings-shell";
import { pageLabel } from "./SettingsNav";

export function SettingsPageHeader({ page, ctx, place, narrow, missing, sub = null, action = null, dragProps }: {
  page: SettingsPage; ctx: SettingsContext; place: SettingsPlace; narrow: boolean; missing?: string;
  dragProps?: WindowDragProps;
  /** A step inside the page: its title in the page's place, with the way back above it. */
  sub?: SettingsSub | null;
  /** The page's one action: on the title's line, or below the window's own narrow header. */
  action?: ReactNode;
}) {
  const title = sub?.title ?? pageLabel(page, ctx.desktop);
  const shownAction = action && !sub ? <span data-settings-header-action="" className="ms-auto flex shrink-0 items-center">{action}</span> : null;
  if (narrow && !shownAction && !missing) return null;
  return (
    <header data-settings-header="" {...(narrow ? undefined : dragProps)}
      className={cn("flex flex-col gap-1", narrow ? "pb-3 pt-1" : "sticky top-0 z-10 bg-app py-4")}>
      {!narrow && sub && (
        <button type="button" data-settings-sub-back="" onClick={sub.onBack}
          className="-ms-1.5 -mt-1 mb-0.5 inline-flex h-7 w-fit cursor-pointer items-center gap-0.5 rounded-full pe-2 ps-1 text-[13px] font-medium leading-5 text-ink-secondary hover:bg-ink/[0.05] hover:text-ink">
          <ChevronLeft size={16} aria-hidden="true" className="rtl:-scale-x-100" />{sub.back}
        </button>
      )}
      {!narrow && (
        <div className="flex min-h-6 min-w-0 flex-wrap items-center gap-2">
          <h2 id="settings-page-title" title={title} className="min-w-0 truncate text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">{title}</h2>
          {shownAction}
        </div>
      )}
      {narrow && shownAction && <div className="flex min-w-0 items-center gap-3">{shownAction}</div>}
      {missing && <p role="status" className="text-[13px] leading-[18px] text-ink-secondary">{t("settings.missingHere", { page: missing, place: place.name })}</p>}
    </header>
  );
}
