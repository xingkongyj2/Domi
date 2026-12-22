import type { KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { setHomeTab, useHomeTab, useInboxView, type HomeTab } from "@/state/inbox";
import { NavigationIcon } from "../NavigationIcon";
import { forYouCount } from "./inbox-view";
import "./home-cards.css";

const HOME_TABS: readonly { id: HomeTab; labelKey: "home.tab.workspace" | "home.tab.activity" }[] = [
  { id: "workspace", labelKey: "home.tab.workspace" },
  { id: "activity", labelKey: "home.tab.activity" },
];

export function HomeTopTabs({ className }: { className?: string }) {
  const activeTab = useHomeTab();
  const view = useInboxView();
  const pending = forYouCount(view);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const idx = HOME_TABS.findIndex((item) => item.id === activeTab);
    let nextIdx = -1;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % HOME_TABS.length;
    else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + HOME_TABS.length) % HOME_TABS.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = HOME_TABS.length - 1;
    if (nextIdx < 0) return;
    event.preventDefault();
    const nextTab = HOME_TABS[nextIdx]!.id;
    setHomeTab(nextTab);
    event.currentTarget.querySelector<HTMLButtonElement>(`[data-home-tab="${nextTab}"]`)?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={t("inbox.panel.title")}
      data-top-bar-title=""
      data-home-top-tabs=""
      onKeyDown={onKeyDown}
      className={cn(
        "home-top-tabs relative inline-flex h-8 shrink-0 select-none touch:h-11 md:touch:top-1 md:touch:h-10",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "home-top-tabs-thumb pointer-events-none absolute inset-y-0 start-0 rounded-full bg-ink/[0.06]",
          activeTab === "activity" && "home-top-tabs-end",
        )}
      />
      {HOME_TABS.map(({ id, labelKey }) => {
        const active = activeTab === id;
        const label = t(labelKey);
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={id === "activity" && pending > 0 ? `${label} (${pending})` : label}
            title={label}
            tabIndex={active ? 0 : -1}
            data-home-tab={id}
            onClick={() => setHomeTab(id)}
            className={cn(
              "relative inline-flex cursor-pointer items-center rounded-full text-[13px] leading-[18px] font-medium active:bg-ink/[0.08] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
              active ? "text-ink" : "text-ink-secondary hover:bg-ink/[0.06] hover:text-ink",
            )}
          >
            <span className="home-tab-content pointer-events-none absolute flex items-center gap-1.5 whitespace-nowrap">
              <NavigationIcon name={id} className="shrink-0" />
              <span data-home-tab-label="" aria-hidden="true" className={active ? "opacity-100" : "opacity-0"}>{label}</span>
            </span>
            {id === "activity" && pending > 0 && (
              <span
                aria-hidden="true"
                data-home-tab-badge=""
                className={cn(
                  "absolute size-1.5 rounded-full bg-warning",
                  active ? "end-3 top-1.5 touch:top-3" : "end-1 top-1 touch:end-2 touch:top-2",
                )}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
