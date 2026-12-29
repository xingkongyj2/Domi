import { t } from "@/lib/i18n";
import { closeInbox, useInboxPanel } from "@/state/inbox";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { NavigationIcon } from "../NavigationIcon";
import { SidebarNavRow } from "../SidebarNavRow";

export function SidebarWebsitesRow({ iconsOnly, onOpened }: { iconsOnly: boolean; onOpened?: () => void }) {
  const dispatch = useStoreDispatch();
  const active = useStoreSelector((state) => state.activeView === "websites");
  const { open: homeOpen } = useInboxPanel();
  return <SidebarNavRow id="websites" label={t("sidebar.nav.publishedApps")} iconsOnly={iconsOnly} active={active && !homeOpen}
    icon={(selected) => <NavigationIcon name="website" className={selected ? "text-ink" : "text-ink-secondary"} />}
    onClick={() => {
      closeInbox();
      dispatch({ type: "showWebsites" });
      onOpened?.();
    }} />;
}
