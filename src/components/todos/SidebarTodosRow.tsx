import { NavigationIcon } from "@/components/NavigationIcon";
import { SidebarNavRow } from "@/components/SidebarNavRow";
import { t } from "@/lib/i18n";
import { isOwnerOrAdmin, peekInitialSession } from "@/lib/session";
import { closeInbox, useInboxPanel } from "@/state/inbox";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";

export function SidebarTodosRow({ iconsOnly = false, onOpened }: { iconsOnly?: boolean; onOpened?: () => void }) {
  const dispatch = useStoreDispatch();
  const active = useStoreSelector((state) => state.activeView === "todos");
  const { open: homeOpen } = useInboxPanel();
  const session = peekInitialSession();
  if (session && !isOwnerOrAdmin(session)) return null;

  return <SidebarNavRow id="todos" label={t("todos.title")} iconsOnly={iconsOnly} active={active && !homeOpen}
    icon={(selected) => <NavigationIcon name="todos" className={selected ? "text-ink" : "text-ink-secondary"} />}
    onClick={() => {
      closeInbox();
      dispatch({ type: "showTodos" });
      onOpened?.();
    }} />;
}
