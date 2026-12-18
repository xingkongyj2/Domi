import { openPublishedApp, publishedAppId } from "@/lib/published-app-navigation";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { useSettingsShell } from "../settings/settings-shell";
import { chatOfApp, LocalAppsSection, openAppWindow } from "./LocalAppsSection";
import { LocalAppView } from "./LocalAppView";

export function PublishedAppsSettings() {
  const { anchor, go } = useSettingsShell();
  const dispatch = useStoreDispatch();
  return <PublishedAppsPage
    open={publishedAppId(anchor)}
    onOpen={(id) => { if (id) dispatch(openPublishedApp(id)); else go("publishedApps"); }}
    onLeave={() => dispatch({ type: "toggleAppSettings", open: false })}
  />;
}

export function PublishedAppsPage({ open, onOpen, onLeave }: {
  open: string | null;
  onOpen: (id: string | null) => void;
  onLeave?: () => void;
}) {
  const bots = useStoreSelector((state) => state.bots);
  const dispatch = useStoreDispatch();

  if (!open) {
    return <div data-published-apps=""><LocalAppsSection place="computer" alone onOpen={onOpen} onLeave={onLeave} /></div>;
  }

  return <LocalAppView key={open} id={open} embedded botOf={(id) => bots.find((bot) => bot.id === id)} onBack={() => onOpen(null)}
    onGoToChat={(app) => {
      const action = chatOfApp(app, { bots });
      return action ? () => { onLeave?.(); dispatch(action); } : undefined;
    }}
    onOpenWindow={openAppWindow(open)} />;
}
