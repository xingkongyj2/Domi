import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Settings, X } from "lucide-react";
import { api, currentTaskBot, useStore, type Bot, type ConfigStatus } from "@/state/store";
import { isNewChatThread, newChatThreadId } from "@/state/new-chat";
import { useAdvancedMode } from "@/lib/interface-mode";
import { cn } from "@/lib/cn";
import { useCaptionChrome } from "@/components/DesktopCapabilities";
import { usePanelPage, type PanelPage } from "@/lib/page-open";
import { browserAvailable, browserUnavailableReason, builtInBrowserEnabled } from "@/lib/feature-flags";
import { releaseComputerPanelFocus, useComputerPanelEntry } from "@/lib/computer-panel-focus";
import { takePanelFrameShown } from "@/lib/computer-panel-frame";
import {
  computerPanelTabs,
  readComputerPanelView,
  resolveComputerPanelView,
  writeComputerPanelView,
  type ComputerPanelView,
} from "@/lib/computer-panel-view";
import { t } from "@/lib/i18n";
import { BrowserWindowIcon } from "./PlaceIcons";
import { Switch } from "./SettingsPrimitives";
import { ComputerFilesPane } from "./ComputerFilesPane";
import { RoutinesSection } from "./bot-settings/RoutinesSection";
import { BrowserPanel, type BrowserSignIn } from "./BrowserPanel";
import { SignInBanner } from "./SignInRequestCard";
import { moveBetweenTabs, PANEL_TABS, panelTabProps, scrollTabsWithWheel, TAB_PANEL_FOCUS, tabPanelProps } from "./computer-panel-tabs";
import { PANEL_MIN_WIDTH, useComputerPanelResize } from "./computer-panel-resize";

const DataPanel = lazy(() => import("./data/DataPanel").then((module) => ({ default: module.DataPanel })));

export function ComputerPanel({
  bot: profileBot,
}: {
  bot: Bot;
}) {
  const { dragProps } = useCaptionChrome();
  const { panelWidth, maxWidth, separatorRef, separatorWidth, onSeparatorKeyDown, onResizeStart, onResizeMove, onResizeEnd } = useComputerPanelResize();
  const frameShown = useRef<boolean | undefined>(undefined);
  if (frameShown.current === undefined) frameShown.current = takePanelFrameShown(profileBot.id);
  const { state, dispatch } = useStore();
  const isBlankChat = isNewChatThread(profileBot.threadId);
  const bot = currentTaskBot(profileBot);

  const [error, setError] = useState<string | null>(null);
  const [browserTurningOn, setBrowserTurningOn] = useState(false);
  const advanced = useAdvancedMode();
  const [storedPanelView, setPanelView] = useState<ComputerPanelView>(() => readComputerPanelView(bot.id));
  const requestedDataResult = state.dataResultFocus?.botId === bot.id ? state.dataResultFocus : undefined;
  const [dataRequest, setDataRequest] = useState<{ id: string; requestId: number }>();
  const panelTabs = computerPanelTabs({ advanced });
  const panelView = resolveComputerPanelView(storedPanelView, { advanced });
  const panelRef = useComputerPanelEntry(profileBot.id, panelView);

  const browserAvailableHere = browserAvailable(state.config);
  const browserCanTurnOn = browserAvailableHere || state.config?.browserEngine?.installable === true;
  const browserEnabled = builtInBrowserEnabled(state.config) && bot.browser !== false && browserCanTurnOn;

  const [browserTabSeen, setBrowserTabSeen] = useState(false);
  useEffect(() => {
    if (panelView === "browser" && browserEnabled) setBrowserTabSeen(true);
  }, [panelView, browserEnabled]);
  const browserTabKept = browserEnabled && (browserTabSeen || panelView === "browser");

  const pendingSignInView = useRef<{ threadId: string; view: ComputerPanelView } | null>(null);
  const preserveBlankView = useRef(false);
  const selectPanelView = (view: ComputerPanelView) => {
    pendingSignInView.current = null;
    setPanelView(view);
    writeComputerPanelView(bot.id, view);
  };

  const previousPanelTarget = useRef<string | null>(null);
  const panelTargetKey = `${profileBot.id}:${profileBot.threadId}`;
  useEffect(() => {
    const previous = previousPanelTarget.current;
    if (previous === panelTargetKey) return;
    previousPanelTarget.current = panelTargetKey;
    const preserved = pendingSignInView.current;
    if (preserved && preserved.threadId === profileBot.threadId) {
      pendingSignInView.current = null;
      setPanelView(preserved.view);
      writeComputerPanelView(bot.id, preserved.view);
      return;
    }
    const materializedFromBlank = previous === `${profileBot.id}:${newChatThreadId(profileBot.id)}`
      && !isBlankChat
      && (preserveBlankView.current || profileBot.busy === true);
    preserveBlankView.current = false;
    if (materializedFromBlank) return;
    setDataRequest(undefined);
    setSignInRequest(undefined);
    setPageRequest(undefined);
    setBrowserTabSeen(false);
    setPanelView(previous === null ? readComputerPanelView(bot.id) : "browser");
  }, [panelTargetKey, bot.id, profileBot.id, profileBot.threadId, profileBot.busy, isBlankChat]);

  useEffect(() => {
    if (!requestedDataResult || requestedDataResult.consumed) return;
    setDataRequest(requestedDataResult);
    setPanelView("data");
    writeComputerPanelView(bot.id, "data");
    dispatch({ type: "dataResultFocusConsumed", requestId: requestedDataResult.requestId });
  }, [bot.id, dispatch, requestedDataResult]);

  const requestedSignIn = state.signInFocus?.botId === bot.id ? state.signInFocus : undefined;
  const [signInRequest, setSignInRequest] = useState<BrowserSignIn>();
  const [pageRequest, setPageRequest] = useState<PanelPage>();
  usePanelPage(bot.id, (page) => { selectPanelView("browser"); setPageRequest(page); });
  useEffect(() => {
    if (!requestedSignIn || requestedSignIn.consumed) return;
    const view: ComputerPanelView = "browser";
    pendingSignInView.current = requestedSignIn.threadId && requestedSignIn.threadId !== profileBot.threadId
      ? { threadId: requestedSignIn.threadId, view }
      : null;
    setPanelView(view);
    writeComputerPanelView(bot.id, view);
    setSignInRequest({ url: requestedSignIn.url, site: requestedSignIn.site, nonce: requestedSignIn.requestId, ...(requestedSignIn.expand ? { expand: true } : {}) });
    dispatch({ type: "signInFocusConsumed", requestId: requestedSignIn.requestId });
  }, [bot.id, dispatch, profileBot.threadId, requestedSignIn]);

  const control = state.computerControl[bot.id] ?? { held: false, helpReason: null };
  const signInHelp = control.help ?? null;
  const signInAsker = bot.name;

  const botRoutines = state.routines.filter((routine) => routine.botId === bot.id);

  const turnOnBrowser = async () => {
    if (browserTurningOn) return;
    setBrowserTurningOn(true);
    setError(null);
    try {
      if (!builtInBrowserEnabled(state.config)) {
        const config: ConfigStatus = await api("/api/config", {
          method: "PATCH",
          body: JSON.stringify({ features: { browser: true } }),
        });
        dispatch({ type: "configStatus", config });
      }
      if (profileBot.browser === false) dispatch({ type: "updateBot", botId: profileBot.id, patch: { browser: true } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("settings.experimental.error"));
    } finally {
      setBrowserTurningOn(false);
    }
  };

  const turnOffBrowser = () => {
    setError(null);
    dispatch({ type: "updateBot", botId: profileBot.id, patch: { browser: false } });
  };

  const browserSwitchRow = (
    <div data-testid="browser-switch-row" className="computer-surface-card mb-3 flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5">
      <BrowserWindowIcon size={17} className="shrink-0 text-ink-secondary" />
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-ink">{t("computer.browserSwitch.title", { name: bot.name })}</div>
        {!browserCanTurnOn && <div className="text-[12px] text-ink-secondary">{browserUnavailableReason(state.config)}</div>}
      </div>
      <Switch
        checked={browserEnabled}
        disabled={browserTurningOn || (!browserEnabled && !browserCanTurnOn)}
        aria-label={t("computer.browserSwitch.title", { name: bot.name })}
        onClick={() => (browserEnabled ? turnOffBrowser() : void turnOnBrowser())}
      />
    </div>
  );

  const tabClass = (active: boolean) => cn(
    "computer-tab-item flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] transition-all duration-150 motion-reduce:transition-none @max-[28rem]/paneltabs:[&>svg]:hidden @max-[22rem]/paneltabs:px-2",
    active ? "computer-tab-active font-medium text-ink" : "text-ink-secondary hover:text-ink",
  );

  const chooseTab = (view: ComputerPanelView) => {
    if (view === "browser") setError(null);
    selectPanelView(view);
  };

  return (
    <aside
      className={cn(
        !frameShown.current && "animate-panel-in",
        "relative flex h-full shrink-0 flex-col border-l border-hairline/40 bg-panel",
        "max-md:absolute max-md:inset-0 max-md:z-40 max-md:w-full!",
      )}
      ref={panelRef}
      data-computer-panel
      style={{ width: panelWidth }}
    >
      <div
        ref={separatorRef}
        role="separator"
        aria-orientation="vertical"
        aria-label={t("computer.resizeAria")}
        aria-valuemin={PANEL_MIN_WIDTH}
        aria-valuemax={maxWidth}
        aria-valuenow={separatorWidth ?? undefined}
        tabIndex={0}
        onKeyDown={onSeparatorKeyDown}
        onPointerDown={onResizeStart}
        onPointerMove={onResizeMove}
        onPointerUp={onResizeEnd}
        onPointerCancel={onResizeEnd}
        className="absolute inset-y-0 left-0 z-10 w-1.5 cursor-col-resize hover:bg-accent/40 focus-visible:bg-accent/60 max-md:hidden"
      />
      <div {...dragProps} className="@container/paneltabs ml-1.5 py-3 pl-2.5 pr-4">
        <div className="relative flex min-h-7 items-center justify-center">
          {advanced && (
            <button
              onClick={() => {
                releaseComputerPanelFocus(panelRef.current, bot.id);
                dispatch({ type: "toggleComputer", open: false });
                dispatch({ type: "toggleSettings", open: true, section: "access" });
              }}
              className="absolute left-0 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-ink-tertiary transition-colors hover:bg-ink/[0.06] hover:text-ink"
              title={t("computer.botSettings")}
            >
              <Settings size={16} />
            </button>
          )}
          <div className="computer-tab-track mx-9 flex min-w-0 touch-pan-x gap-0.5 overflow-x-auto whitespace-nowrap rounded-full p-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-tour="computer-tabs" data-testid="computer-tabs" role="tablist" aria-label={t("computer.tabsAria")} onWheel={scrollTabsWithWheel} onKeyDown={(event) => moveBetweenTabs(event, panelTabs, chooseTab)}>
            {panelTabs.map((view) => {
              const { Icon, label, tour } = PANEL_TABS[view];
              return (
                <button key={view} type="button" data-tour={tour} {...panelTabProps(view, view === panelView)} title={t(label)} onClick={() => chooseTab(view)} className={tabClass(view === panelView)}>
                  <Icon size={13} /> {t(label)}
                </button>
              );
            })}
          </div>
          <button
            data-computer-panel-close
            onClick={() => {
              releaseComputerPanelFocus(panelRef.current, bot.id);
              dispatch({ type: "toggleComputer", open: false });
            }}
            className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-ink-tertiary transition-colors hover:bg-ink/[0.06] hover:text-ink"
            aria-label={t("computer.close")}
            title={t("computer.close")}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-1">
        {panelView === "routines" && (
          <div {...tabPanelProps("routines")} className={cn("col-start-1 row-start-1 min-w-0 min-h-0 overflow-y-auto px-4 pb-4", TAB_PANEL_FOCUS)}>
            <RoutinesSection key={bot.id} bot={bot} routines={botRoutines} runs={state.routineRuns} defaultRunOn="maus" />
          </div>
        )}
        {browserTabKept && (
          <div {...tabPanelProps("browser")} className={cn("col-start-1 row-start-1 min-w-0 flex min-h-0 flex-col overflow-y-auto px-4 pb-4 pt-2.5", TAB_PANEL_FOCUS, panelView !== "browser" && "invisible")}>
            {browserSwitchRow}
            {signInHelp?.place === "browser" && (
              <div className="-mt-1 mb-3">
                <SignInBanner help={signInHelp} askerName={signInAsker} onError={setError} />
              </div>
            )}
            <BrowserPanel bot={bot} signIn={signInRequest} page={pageRequest} active={panelView === "browser"} onMaterializeNewChat={() => { preserveBlankView.current = true; }} />
            {error && (
              <div role="alert" className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
                {error}
              </div>
            )}
          </div>
        )}
        {panelView === "browser" && !browserEnabled && (
          <div {...tabPanelProps("browser")} className={cn("col-start-1 row-start-1 min-w-0 overflow-y-auto px-4 pb-5 pt-2.5", TAB_PANEL_FOCUS)} data-testid="browser-off">
            {browserSwitchRow}
            <div className="computer-screen-frame mt-2 flex flex-col items-center gap-3 rounded-xl px-6 py-8 text-center" data-screen-empty="true">
              <BrowserWindowIcon size={24} className="text-ink-secondary" />
              <div className="text-[14px] font-medium text-ink">{t("computer.browserOff.title")}</div>
              <p className="text-[12px] leading-5 text-ink-secondary">
                {browserCanTurnOn ? t("computer.browserOff.body", { name: bot.name }) : browserUnavailableReason(state.config)}
              </p>
              {error && (
                <div role="alert" className="w-full rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] text-danger">
                  {error}
                </div>
              )}
            </div>
          </div>
        )}
        {panelView === "data" && (
          <div {...tabPanelProps("data")} className={cn("col-start-1 row-start-1 min-w-0 flex min-h-0 flex-col overflow-hidden", TAB_PANEL_FOCUS)}>
            <Suspense fallback={<div className="flex flex-1 items-center justify-center text-[13px] text-ink-secondary" role="status">{t("data.loading")}</div>}>
              <DataPanel key={bot.id} bot={bot} requestedCard={dataRequest} />
            </Suspense>
          </div>
        )}
        {panelView === "files" && (
          <div {...tabPanelProps("files")} className={cn("col-start-1 row-start-1 min-w-0 flex min-h-0 flex-col", TAB_PANEL_FOCUS)}>
            <ComputerFilesPane bot={bot} />
          </div>
        )}
      </div>
    </aside>
  );
}
