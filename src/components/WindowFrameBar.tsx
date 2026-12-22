import { X } from "lucide-react";
import { useEffect } from "react";

import { sayFrameDrawn } from "@/lib/chrome-rail";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { useStore } from "@/state/store";
import { captionChrome, useDesktopCapabilities, windowFrameable, windowFramed } from "./DesktopCapabilities";
import { FrameBarPinnedPages } from "./FrameBarPinnedPages";
import { NavHistoryButtons } from "./NavHistoryButtons";
import { NavigationIcon } from "./NavigationIcon";
import { NotificationBell } from "./NotificationsPanel";

export const FRAME_BAR_BUTTON = "flex size-[22px] shrink-0 items-center justify-center rounded-md text-ink-secondary transition-colors hover:bg-ink/[0.07] hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus";

export function WindowFrameBar({ notifications = false, force = false, settingsOpen = false }: { notifications?: boolean; force?: boolean; settingsOpen?: boolean }) {
  const { capabilities } = useDesktopCapabilities();
  const { dispatch } = useStore();
  const frameable = windowFrameable(capabilities), framed = windowFramed(capabilities);
  useEffect(() => { if (frameable) sayFrameDrawn(framed); }, [frameable, framed]);
  if (!framed && !force) return null;
  const mac = capabilities.windowChrome === "mac-inset";
  const { dragProps, noDragStyle } = captionChrome(capabilities.windowChrome);
  const settingsLabel = t(settingsOpen ? "settings.close" : "sidebar.menu.settings");
  return (
    <div
      data-window-frame-bar
      {...dragProps}
      className="grid h-7 shrink-0 grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] items-center bg-frame"
    >
      {/* macOS: the traffic lights span 12-72px of the window, so the first button starts at 80px. */}
      <div data-frame-bar-start className={cn("flex items-center gap-0.5", mac ? "pl-20" : "pl-2")}>
        {settingsOpen && <div className="relative start-1 flex items-center" style={noDragStyle}>
          <NavHistoryButtons buttonClassName={cn(FRAME_BAR_BUTTON, "disabled:pointer-events-none disabled:opacity-35")} />
        </div>}
        <FrameBarPinnedPages />
      </div>
      <div className={settingsOpen ? "truncate px-2 text-[13px] font-medium text-ink" : undefined}>{settingsOpen && t("settings.title")}</div>
      <div data-frame-bar-end className={cn("flex items-center justify-end gap-0.5", mac ? "pr-2" : "pr-[140px]")}>
        {notifications && <NotificationBell bar={FRAME_BAR_BUTTON} />}
        <button
          type="button"
          data-frame-settings
          aria-label={settingsLabel}
          title={settingsLabel}
          onClick={() => dispatch({ type: "toggleAppSettings", open: !settingsOpen })}
          className={FRAME_BAR_BUTTON}
          style={settingsOpen ? noDragStyle : undefined}
        >
          {settingsOpen ? <X size={16} aria-hidden="true" /> : <NavigationIcon name="settings" />}
        </button>
      </div>
    </div>
  );
}
