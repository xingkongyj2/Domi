import type { KeyboardEvent } from "react";
import { TUANZI_PRESETS, type TuanziVariantKey } from "../../../shared/tuanzi-bodies";
import { t } from "@/lib/i18n";
import { setHomeTab, useHomeTab, type HomeTab } from "@/state/inbox";
import { WorkspaceTab, WorkspaceTabs } from "../WorkspaceTabs";

const HOME_TABS: readonly { id: HomeTab; labelKey: "home.tab.workspace" | "home.tab.activity"; character: TuanziVariantKey }[] = [
  { id: "workspace", labelKey: "home.tab.workspace", character: TUANZI_PRESETS.sun },
  { id: "activity", labelKey: "home.tab.activity", character: "mix-purple-bell-plain-fur" },
];

export function HomeTopTabs({ className, pending }: { className?: string; pending: number }) {
  const activeTab = useHomeTab();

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
    <WorkspaceTabs
      role="tablist"
      aria-label={t("inbox.panel.title")}
      data-top-bar-title=""
      data-home-top-tabs=""
      onKeyDown={onKeyDown}
      className={className}
    >
      {HOME_TABS.map(({ id, labelKey, character }) => {
        const active = activeTab === id;
        const label = t(labelKey);
        return (
          <WorkspaceTab
            key={id}
            character={character}
            role="tab"
            aria-selected={active}
            aria-label={id === "activity" && pending > 0 ? `${label} (${pending})` : label}
            title={label}
            tabIndex={active ? 0 : -1}
            data-home-tab={id}
            onClick={() => setHomeTab(id)}
          >
            <span data-home-tab-label="" className="truncate">{label}</span>
            {id === "activity" && pending > 0 && (
              <span aria-hidden="true" data-home-tab-badge="" className="absolute end-1.5 top-1 size-1.5 rounded-full bg-warning touch:top-2" />
            )}
          </WorkspaceTab>
        );
      })}
    </WorkspaceTabs>
  );
}
