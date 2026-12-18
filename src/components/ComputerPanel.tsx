import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Settings, X } from "lucide-react";
import { currentTaskBot, useStore, type Bot } from "@/state/store";
import { isNewChatThread, newChatThreadId } from "@/state/new-chat";
import { useAdvancedMode } from "@/lib/interface-mode";
import { cn } from "@/lib/cn";
import { useCaptionChrome } from "@/components/DesktopCapabilities";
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
import { ComputerFilesPane } from "./ComputerFilesPane";
import { RoutinesSection } from "./bot-settings/RoutinesSection";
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

  const advanced = useAdvancedMode();
  const [storedPanelView, setPanelView] = useState<ComputerPanelView>(() => readComputerPanelView(bot.id));
  const requestedDataResult = state.dataResultFocus?.botId === bot.id ? state.dataResultFocus : undefined;
  const [dataRequest, setDataRequest] = useState<{ id: string; requestId: number }>();
  const panelTabs = computerPanelTabs({ advanced });
  const panelView = resolveComputerPanelView(storedPanelView, { advanced });
  const panelRef = useComputerPanelEntry(profileBot.id, panelView);

  const previousPanelTarget = useRef<string | null>(null);
  const panelTargetKey = `${profileBot.id}:${profileBot.threadId}`;
  useEffect(() => {
    const previous = previousPanelTarget.current;
    if (previous === panelTargetKey) return;
    previousPanelTarget.current = panelTargetKey;
    if (previous === `${profileBot.id}:${newChatThreadId(profileBot.id)}` && !isBlankChat) return;
    setDataRequest(undefined);
    setPanelView(previous === null ? readComputerPanelView(bot.id) : "files");
  }, [panelTargetKey, bot.id, profileBot.id, profileBot.threadId, profileBot.busy, isBlankChat]);

  useEffect(() => {
    if (!requestedDataResult || requestedDataResult.consumed) return;
    setDataRequest(requestedDataResult);
    setPanelView("data");
    writeComputerPanelView(bot.id, "data");
    dispatch({ type: "dataResultFocusConsumed", requestId: requestedDataResult.requestId });
  }, [bot.id, dispatch, requestedDataResult]);

  const botRoutines = state.routines.filter((routine) => routine.botId === bot.id);

  const tabClass = (active: boolean) => cn(
    "computer-tab-item flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] transition-all duration-150 motion-reduce:transition-none @max-[28rem]/paneltabs:[&>svg]:hidden @max-[22rem]/paneltabs:px-2",
    active ? "computer-tab-active font-medium text-ink" : "text-ink-secondary hover:text-ink",
  );

  const chooseTab = (view: ComputerPanelView) => {
    setPanelView(view);
    writeComputerPanelView(bot.id, view);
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
