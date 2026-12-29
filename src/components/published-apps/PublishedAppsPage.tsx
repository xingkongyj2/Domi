import { useCallback, useLayoutEffect, useState } from "react";
import { Plus } from "lucide-react";
import { startWebsiteDraft } from "@/lib/drafts";
import { t } from "@/lib/i18n";
import { useLocalApps } from "@/lib/local-apps";
import { openPublishedApp, publishedAppId } from "@/lib/published-app-navigation";
import { closeInbox } from "@/state/inbox";
import { newChatThreadId } from "@/state/new-chat";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { ToolPage, ToolPageActions, ToolPageContent, ToolPageSearch, ToolPageToolbar } from "../ToolPageShell";
import { useSettingsShell } from "../settings/settings-shell";
import { LocalAppsSection, openAppWindow, useWebsiteBuilder, useWebsiteChat } from "./LocalAppsSection";
import { LocalAppView } from "./LocalAppView";

export function PublishedAppsSettings() {
  const { anchor, go, setHeaderAction } = useSettingsShell();
  const dispatch = useStoreDispatch();
  const open = publishedAppId(anchor);
  const leave = useCallback(() => dispatch({ type: "toggleAppSettings", open: false }), [dispatch]);
  useLayoutEffect(() => {
    if (open || !setHeaderAction) return;
    setHeaderAction(<NewWebsite onLeave={leave} />);
    return () => setHeaderAction(null);
  }, [open, setHeaderAction, leave]);
  return <PublishedAppsPage
    open={open}
    onOpen={(id) => { if (id) dispatch(openPublishedApp(id)); else go("publishedApps"); }}
    onLeave={leave}
  />;
}

export function WebsitesPage({ reserveCaption }: { reserveCaption?: boolean }) {
  const open = useStoreSelector((state) => state.websiteId ?? null);
  const dispatch = useStoreDispatch();
  return <PublishedAppsPage open={open} onOpen={(id) => dispatch({ type: "showWebsites", id: id ?? undefined })} reserveCaption={reserveCaption} />;
}

function NewWebsite({ onLeave }: { onLeave?: () => void }) {
  const { primary: bot, available } = useWebsiteBuilder();
  const dispatch = useStoreDispatch();
  const create = () => {
    if (!bot) return;
    closeInbox();
    onLeave?.();
    if (!available) {
      dispatch({ type: "toggleAppSettings", open: true, section: "ai" });
      return;
    }
    startWebsiteDraft(`bot:${bot.id}:${newChatThreadId(bot.id)}`, { website: "new" });
    dispatch({ type: "newTask", botId: bot.id });
  };
  return (
    <button type="button" className="ui-button ui-button-primary shrink-0 whitespace-nowrap touch:min-h-10" data-new-website="" onClick={create} disabled={!bot}>
      <Plus size={16} aria-hidden="true" />
      {t(bot && !available ? "websites.chooseModel" : "websites.new")}
    </button>
  );
}

export function PublishedAppsPage({ open, onOpen, onLeave, reserveCaption }: {
  open: string | null;
  onOpen: (id: string | null) => void;
  onLeave?: () => void;
  reserveCaption?: boolean;
}) {
  const builder = useWebsiteBuilder();
  const chat = useWebsiteChat(builder, onLeave);
  const { bots, notice } = builder;
  const list = useLocalApps();
  const [query, setQuery] = useState("");

  if (!open) {
    const search = (query || (list.apps?.length ?? 0) > 1) && <ToolPageSearch label={t("websites.search")} value={query} onChange={setQuery} />;
    const content = <div data-published-apps="" className="flex flex-col gap-4">
      {notice && <p role="status" className="text-[13px] leading-5 text-ink-secondary">{notice}</p>}
      <LocalAppsSection list={list} onOpen={onOpen} chat={chat} query={query} searchField={onLeave && search} />
    </div>;
    if (onLeave) return content;
    return (
      <ToolPage label={t("publishedApps.title")} data-websites="">
        <ToolPageToolbar reserveCaption={reserveCaption}>
          <ToolPageActions className="flex-nowrap">{search}<NewWebsite /></ToolPageActions>
        </ToolPageToolbar>
        <ToolPageContent>{content}</ToolPageContent>
      </ToolPage>
    );
  }

  return <LocalAppView key={open} id={open} embedded={Boolean(onLeave)} reserveCaption={reserveCaption}
    botOf={(id) => bots.find((bot) => bot.id === id)} onBack={() => onOpen(null)}
    onGoToChat={chat} onOpenWindow={() => openAppWindow(open)} />;
}
