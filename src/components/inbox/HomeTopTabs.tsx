import { Activity, LayoutGrid } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { setHomeTab, useHomeTab, useInboxView, type HomeTab } from "@/state/inbox";
import { forYouCount } from "./inbox-view";
import "./home-cards.css";

const HOME_TABS: readonly { id: HomeTab; labelKey: "home.tab.workspace" | "home.tab.activity"; Icon: typeof LayoutGrid }[] = [
  { id: "workspace", labelKey: "home.tab.workspace", Icon: LayoutGrid },
  { id: "activity", labelKey: "home.tab.activity", Icon: Activity },
];

export function HomeTopTabs({ className }: { className?: string }) {
  const activeTab = useHomeTab();
  const view = useInboxView();
  const pending = forYouCount(view);
  const trackRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ left: number; width: number } | null>(null);

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const activeButton = track.querySelector<HTMLButtonElement>(`[data-home-tab="${activeTab}"]`);
    if (!activeButton) return;
    setThumb({ left: activeButton.offsetLeft, width: activeButton.offsetWidth });
  }, [activeTab]);

  useLayoutEffect(measure, [measure]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [measure]);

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
    trackRef.current?.querySelector<HTMLButtonElement>(`[data-home-tab="${nextTab}"]`)?.focus();
  };

  return (
    <div
      ref={trackRef}
      role="tablist"
      aria-label={t("inbox.panel.title")}
      data-top-bar-title=""
      data-home-top-tabs=""
      onKeyDown={onKeyDown}
      className={cn(
        "home-top-tabs relative inline-flex h-7 items-center rounded-full p-[2px] select-none",
        className,
      )}
    >
      {thumb && thumb.width > 0 && (
        <span
          aria-hidden="true"
          className="home-top-tabs-thumb pointer-events-none absolute top-[2px] bottom-[2px] start-0 rounded-full"
          style={{
            width: `${thumb.width}px`,
            transform: `translateX(${thumb.left}px)`,
          }}
        />
      )}
      {HOME_TABS.map(({ id, labelKey, Icon }) => {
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
              "relative z-[1] inline-flex h-6 w-10 cursor-pointer items-center justify-center rounded-full transition-colors duration-[140ms] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus motion-reduce:transition-none",
              active ? "text-ink" : "text-ink-tertiary hover:text-ink",
            )}
          >
            <Icon size={16} aria-hidden="true" className="shrink-0" />
            {id === "activity" && pending > 0 && (
              <span
                aria-hidden="true"
                data-home-tab-badge=""
                className="absolute end-2 top-1 size-1.5 rounded-full bg-warning"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
