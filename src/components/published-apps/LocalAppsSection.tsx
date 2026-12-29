import { useEffect, useRef, useState } from "react";
import { Grid2x2Plus } from "lucide-react";
import { TOOL_PAGE_SECTION, ToolPageSearch } from "../ToolPageShell";
import { CONTENT_CARD } from "../elevated";
import { cn } from "@/lib/cn";

import type { LocalApp } from "../../../shared/local-apps";
import { myDefaultBot, useViewerEmail } from "@/lib/default-bot";
import { startWebsiteDraft } from "@/lib/drafts";
import { closeInbox } from "@/state/inbox";
import { websiteUrl } from "./WebsiteLink";
import { canBuildWebsite } from "./WebsiteComposer";
import { t } from "@/lib/i18n";
import { changeLocalApp, hideLocalApp, loadLocalApps, removeLocalApp, useLocalApps } from "@/lib/local-apps";
import { addLocalAppToDesktop, installLocalApp, removeLocalAppFromDesktop, uninstallLocalApp, useAppInstall } from "@/lib/local-app-install";
import type { Action, AppState } from "@/state/store";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { desktopFailedText, LocalAppCard, type InstallActions } from "./LocalAppCard";

export const REMOVE_UNDO_MS = 6_000;
export const APP_GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(248px,100%),1fr))] gap-4";

export function AppsEmpty() {
  return (
    <div data-apps-empty="" className="px-6 py-10 text-center">
      <div aria-hidden="true" className={cn(CONTENT_CARD, "mx-auto mb-4 flex size-12 items-center justify-center text-ink-secondary")}><Grid2x2Plus size={22} /></div>
      <h3 className="text-[17px] font-semibold text-ink">{t("localApps.emptyAll.title")}</h3>
    </div>
  );
}

export function chatOfApp(app: LocalApp, state: Pick<AppState, "bots">): Action | null {
  const bot = state.bots.find((candidate) => candidate.id === app.botId);
  if (!bot || !app.chat || bot.hidden) return null;
  const holds = bot.threadId === app.threadId || (bot.tasks ?? []).some((task) => task.threadId === app.threadId);
  return holds ? { type: "switchTask", botId: bot.id, threadId: app.threadId } : null;
}

export function useWebsiteBuilder() {
  const bots = useStoreSelector((state) => state.bots);
  const instances = useStoreSelector((state) => state.instances);
  const viewer = useViewerEmail();
  const primary = myDefaultBot(bots, viewer);
  const available = !!primary && canBuildWebsite(primary, instances ?? []);
  const notice = viewer === undefined || available ? null : t(primary ? "websites.unavailable" : "websites.noBot");
  return { bots, primary, available, notice };
}

export function useWebsiteChat({ bots, primary, available }: ReturnType<typeof useWebsiteBuilder>, onLeave?: () => void) {
  const dispatch = useStoreDispatch();
  return (app: LocalApp) => {
    const action = chatOfApp(app, { bots });
    const bot = bots.find((one) => one.id === app.botId);
    if (!action || !bot) return undefined;
    const edit = bot.id === primary?.id && available;
    return {
      edit,
      run: () => {
        if (edit) startWebsiteDraft(`bot:${app.botId}:${app.threadId}`, { website: app.id, name: app.name });
        closeInbox();
        onLeave?.();
        dispatch(action);
      },
    };
  };
}

export async function openAppWindow(id: string): Promise<boolean> {
  const bridge = window.ogb?.localApps;
  if (bridge) return bridge.openWindow(id).catch(() => false);
  window.open(websiteUrl(id), "_blank", "noopener,noreferrer");
  return true;
}

type Line = { kind: "removed"; app: LocalApp; undo(): void } | { kind: "failed"; text: string };

export function LocalAppsSection({ onOpen, chat }: { onOpen: (id: string) => void; chat: ReturnType<typeof useWebsiteChat> }) {
  const bots = useStoreSelector((state) => state.bots);
  const [query, setQuery] = useState("");
  const { apps, status } = useLocalApps();
  const [line, setLine] = useState<Line | null>(null);
  const pending = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => { void loadLocalApps(); }, []);
  useEffect(() => {
    const timers = pending.current;
    return () => {
      // Leaving the page settles every removal still waiting for its Undo.
      for (const [id, timer] of timers) { clearTimeout(timer); void removeLocalApp(id).catch(() => undefined); }
      timers.clear();
    };
  }, []);

  const remove = (app: LocalApp) => {
    const hidden = hideLocalApp(app.id);
    const timer = setTimeout(() => {
      pending.current.delete(app.id);
      setLine((now) => (now?.kind === "removed" && now.app.id === app.id ? null : now));
      void removeLocalApp(app.id).catch(() => {
        hidden.restore();
        setLine({ kind: "failed", text: t("localApps.removeFailed", { name: app.name }) });
      });
    }, REMOVE_UNDO_MS);
    pending.current.set(app.id, timer);
    setLine({ kind: "removed", app, undo: () => {
      clearTimeout(timer);
      pending.current.delete(app.id);
      hidden.restore();
      setLine(null);
    } });
  };
  const rename = (app: LocalApp, name: string) => {
    void changeLocalApp(app.id, { name }).catch(() => setLine({ kind: "failed", text: t("localApps.renameFailed") }));
  };
  const install = useAppInstall();
  const installOf = (app: LocalApp): InstallActions | undefined => {
    if (!install?.available) return undefined;
    const installed = install.ids.has(app.id);
    const onDesktop = Boolean(install.desktop?.has(app.id));
    return {
      installed,
      run: () => void (installed ? uninstallLocalApp(app.id) : installLocalApp(app)).catch(() =>
        setLine({ kind: "failed", text: t(installed ? "localApps.install.uninstallFailed" : "localApps.install.failed", { name: app.name }) })),
      ...(install.canDesktop ? { desktop: { on: onDesktop, run: () => void (onDesktop ? removeLocalAppFromDesktop(app.id) : addLocalAppToDesktop(app))
        .catch((error: unknown) => setLine({ kind: "failed", text: desktopFailedText(error, onDesktop, app.name) })) } } : {}),
    };
  };
  const search = query.trim().toLocaleLowerCase();
  const matches = apps?.filter((app) => !search || [app.name, app.bot?.name].some((name) => name?.toLocaleLowerCase().includes(search)));
  const sites = matches?.filter((app) => !app.sample).sort((a, b) => b.updatedAt - a.updatedAt) ?? [];
  const examples = matches?.filter((app) => app.sample) ?? [];
  const grid = (items: LocalApp[], title: string) => (
    <ul aria-label={title} className={cn("mt-3", APP_GRID)}>
      {items.map((app) => (
        <LocalAppCard key={app.id} app={app} bot={bots.find((bot) => bot.id === app.botId)}
          onOpen={() => onOpen(app.id)} onOpenWindow={() => void openAppWindow(app.id).then((opened) => {
            if (!opened) setLine({ kind: "failed", text: t("websites.windowFailed") });
          })} onRename={(name) => rename(app, name)}
          chat={chat(app)} onRemove={() => remove(app)} install={installOf(app)} />
      ))}
    </ul>
  );
  const heading = sites.length || !examples.length ? t("websites.recent") : t("websites.examples");
  return (
    <section aria-labelledby="local-apps-title" data-local-apps={apps ? apps.length : status}>
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h2 id="local-apps-title" className={cn(TOOL_PAGE_SECTION, "shrink-0")}>{heading}</h2>
        {(query || (apps && apps.length > 1)) && <ToolPageSearch label={t("websites.search")} value={query} onChange={setQuery} />}
      </div>
      <div role="status" aria-live="polite" className="empty:hidden mt-3">
        {line?.kind === "removed" && (
          <p className={cn(CONTENT_CARD, "flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-[13px] text-ink-secondary")}>
            <span dir="auto" className="min-w-0 truncate">{t("localApps.removed", { name: line.app.name })}</span>
            <button type="button" onClick={line.undo} className="ms-auto rounded-md px-1.5 py-0.5 font-medium text-ink transition-colors hover:bg-ink/[0.06]">{t("common.undo")}</button>
          </p>
        )}
        {line?.kind === "failed" && <p role="alert" className={cn(CONTENT_CARD, "px-4 py-3 text-[13px] text-danger")}>{line.text}</p>}
      </div>
      {status === "failed" && (
        <p role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-[13px] text-ink-secondary">
          {t("localApps.loadFailed")}
          <button type="button" className="ui-button ui-button-md" onClick={() => void loadLocalApps()}>{t("common.tryAgain")}</button>
        </p>
      )}
      {!apps ? <div aria-hidden="true" className="mt-3 h-24" /> : !matches?.length ? (
        search ? <p role="status" className="py-8 text-center text-[13px] text-ink-secondary">{t("websites.noResults")}</p>
          : <AppsEmpty />
      ) : <>
        {sites.length > 0 && grid(sites, t("websites.recent"))}
        {examples.length > 0 && <>
          {sites.length > 0 && <h2 className={cn(TOOL_PAGE_SECTION, "mt-6")}>{t("websites.examples")}</h2>}
          {grid(examples, t("websites.examples"))}
        </>}
      </>}
    </section>
  );
}
