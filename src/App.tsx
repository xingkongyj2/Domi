import { marketWorkspaceAssistantId, workspaceAssistantFor } from "../shared/assistant-workspaces";
import { Activity, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { ChevronLeft, Menu } from "lucide-react";
import { openBot, StoreProvider, useStore, type AppState } from "@/state/store";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { useStoreRef } from "@/state/store-ref";
import { nextShortcutBot, shortcutBots, shownBotIds } from "@/lib/sidebar-shortcut-order";
import { useShowThreads } from "@/lib/thread-preferences";
import { useWelcomeViewer } from "@/lib/welcome-viewer";
import { NewBotCreateHost } from "@/components/NewBotCreateModal";
import { noEnginesDue, spotlightsQuiet, welcomeDue, type WelcomeViewer } from "@/lib/onboarding";
import { profileOnboardingDue } from "@/lib/profile-onboarding";
import { ThreadRefsProvider } from "@/components/ThreadRefs";
import { Sidebar, type SidebarNavigationSlot } from "@/components/Sidebar";
import { ChatView } from "@/components/ChatView";
import { HandoffExchangeHost } from "@/components/HandoffExchange";
import { useRoomFeed } from "@/components/room-feed/use-room-feed";
import { useFeedThreadFull } from "@/components/room-feed/feed-fit";
import { PHONE_LAYOUT, SIDEBAR_AND_BOT_PANEL_FIT, SIDEBAR_AND_PANEL_FIT, SIDEBAR_INLINE, TWO_SIDE_PANELS_FIT, useMediaQuery } from "@/lib/use-media-query";
import { anySidePanel, botPanelFloats, panelsMovingSidebar, type OpenSidePanels } from "@/lib/sidebar-fold";
import {
  ActivityPanel, AppPreviewPanel, AssistantWorkspacePage, BotSettingsDialog, ComputerPanel, EmptyChatShell, FilePreviewPanel, FirstConversationTour, ForkPanel,
  GroupView, GuidedTour, InboxPanel, KeyboardShortcutsModal, DomiWelcome, NoEngines, NotesPage, NotificationRail, TodosPage,
  NotificationsPanel, preloadScreens, ProfileOnboardingGate, RemoteAgentSettingsPanel, RoomFeedView,
  RoomPanel, SettingsModal, SkillBurgersPage, TriggersPage, WebPanelPage, WelcomeGate,
} from "@/components/lazy-screens";
import { useAdvancedMode } from "@/lib/interface-mode";
import { closeRoomPanel, useRoomPanelShown } from "@/lib/room-panel";
import { closeAppPreview, useAppPreview } from "@/lib/app-preview";
import { closeFilePreview, useFilePreview } from "@/lib/file-preview";
import { WorkspaceBackupRecovery } from "@/components/WorkspaceBackupRecovery";
import { AutoUpdateBanner } from "@/components/AutoUpdateBanner";
import { UpdateTransitionOverlay } from "@/components/UpdateTransitionOverlay";
import { useNotificationFeed } from "@/lib/notification-preferences";
import { CliLoginCard } from "@/components/CliLoginCard";
import { LiveConnectionStrip } from "@/components/LiveConnectionStrip";
import { SenderDetailsHost } from "@/components/SenderAvatar";
import { newChatBot } from "@/state/new-chat";
import { shownThread } from "@/state/shown-thread";
import { closeInbox, inboxVersion, useInboxLoader, useInboxPanel, useInboxReady, useInboxSupport, useInboxView } from "@/state/inbox";
import { waitingCount } from "@/components/inbox/inbox-view";
import { DesktopCapabilitiesProvider, useCaptionChrome, useDesktopCapabilities, WindowDragStrip, windowFramed } from "@/components/DesktopCapabilities";
import { WindowCaptionButtons } from "@/components/WindowCaptionButtons";
import { WindowFrameBar } from "@/components/WindowFrameBar";
import { AppTopBar } from "@/components/AppTopBar";
import { navigateBack, navigateForward, useNavigationHistoryTracker } from "@/lib/navigation-history";
import { useSettingsContext } from "@/components/settings/settings-context";
import { cn } from "@/lib/cn";
import { PublishTemplateHost } from "@/components/publish-template";
import { CommandPalette } from "@/components/CommandPalette";
import { openCreateHub } from "@/components/CreateHubModal";
import { t } from "@/lib/i18n";
import { brandStatus, productName } from "@/lib/brand";
import { useActiveLocale } from "@/lib/use-active-locale";
import { botCycleStep, isMacPlatform, shouldOpenKeyboardShortcuts } from "@/lib/keyboard-shortcuts";
import { useThreadCycleKeys } from "@/components/thread-cycle";
import { effectiveLanguage, useLanguageChoice, usePageLanguage } from "@/lib/language-preference";
import { botUnreadCount, showBrowserUnread } from "@/lib/bot-unread";
import { useConnectLink } from "@/lib/use-connect-link";
import { isSettingsPage, resolveSettingsTarget } from "@/components/settings/settings-index";
import { useBotListDrawer } from "@/hooks/use-bot-list-drawer";
import { useRememberedSidePanel } from "@/hooks/use-remembered-side-panel";
import { closeSidePanels } from "@/lib/page-open";
import { useDesktopNotificationOpens, useExternalChatLinks } from "@/hooks/use-external-chat-links";
import { useReadShownChatOnFocus } from "@/hooks/use-read-shown-chat";
import { usePresence } from "@/hooks/use-presence";
import { useFeature } from "@/lib/use-feature";
import { ChatNotice } from "@/components/ChatErrorBanner";
import { TuanziLoader } from "@/components/tuanzi";
import { loadingLine } from "@/lib/app-loading";
import { useAiSwitchKeeper } from "@/lib/ai-switch";
import { DEFAULT_BOT_NAME, myDefaultBot, useChiefStepOpen, useViewerEmail } from "@/lib/default-bot";

/** Side-effect-only host: renders null so streaming state deltas never re-render the visible Shell tree. */
const ShellEffects = memo(function ShellEffects({
  sidebarInline,
  remoteClient,
  advanced,
  chiefStep,
  viewerEmail,
  inboxFullPage,
  inboxReading,
}: {
  sidebarInline: boolean;
  remoteClient: boolean;
  advanced: boolean;
  chiefStep: boolean;
  viewerEmail: string | null | undefined;
  inboxFullPage: boolean;
  inboxReading: string | null;
}) {
  const { state, dispatch } = useStore();
  useAiSwitchKeeper({ bots: state.bots, dispatch });
  useRememberedSidePanel(state, dispatch, { enabled: sidebarInline, inspector: !remoteClient });
  const homeLandedRef = useRef(false);
  const legacyChiefRenamedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!state.hydrated || remoteClient) return;
    if (state.bots.some((candidate) => candidate.name.trim() === DEFAULT_BOT_NAME)) return;
    const legacy =
      myDefaultBot(state.bots, viewerEmail) ??
      state.bots.find((candidate) => !candidate.hidden && candidate.chiefOfStaff);
    if (!legacy || legacy.name !== "MausBot" || legacyChiefRenamedRef.current.has(legacy.id)) return;
    legacyChiefRenamedRef.current.add(legacy.id);
    dispatch({
      type: "updateBot",
      botId: legacy.id,
      patch: {
        name: DEFAULT_BOT_NAME,
        ...(legacy.sidebarHidden ? { sidebarHidden: true } : {}),
      },
    });
  }, [state.hydrated, state.bots, remoteClient, viewerEmail, dispatch]);
  useEffect(() => {
    if (homeLandedRef.current || !state.hydrated) return;
    homeLandedRef.current = true;
    if (advanced || remoteClient || chiefStep || state.activeView !== "chat" || state.newChat) return;
    const manager =
      myDefaultBot(state.bots, viewerEmail) ??
      state.bots.find((candidate) => !candidate.hidden && candidate.chiefOfStaff) ??
      state.bots.find((candidate) => !candidate.hidden);
    if (manager) dispatch({ type: "newTask", botId: manager.id });
  }, [state.hydrated, state.activeView, state.newChat, state.bots, advanced, remoteClient, chiefStep, viewerEmail, dispatch]);
  useConnectLink(dispatch);
  useExternalChatLinks(state, dispatch);
  useDesktopNotificationOpens(state, dispatch);
  usePresence(state, dispatch);
  const settingsContext = useSettingsContext();
  const settingsPage = state.appSettingsOpen ? resolveSettingsTarget(state.appSettingsSection, settingsContext) : undefined;
  useNavigationHistoryTracker({
    state,
    inboxFullPage,
    inboxReading,
    settings: settingsPage && { page: settingsPage.page, anchor: state.appSettingsAnchor ?? settingsPage.anchor },
    dispatch,
  });
  return null;
});

const ShellTopBar = memo(function ShellTopBar({
  botId,
  groupId,
  activeView,
  inboxOpen,
  roomPanelOpen,
  notifications,
  sidebarOnly,
  page,
}: {
  botId: string | undefined;
  groupId: string | undefined;
  activeView: AppState["activeView"];
  inboxOpen: boolean;
  roomPanelOpen: boolean;
  notifications: boolean;
  sidebarOnly: boolean;
  page?: ComponentProps<typeof AppTopBar>["page"];
}) {
  const { bot, newChat, group } = useStoreSelector((s) => ({
    bot: botId ? s.bots.find((b) => b.id === botId) : undefined,
    newChat: s.newChat,
    group: groupId ? s.groups.find((g) => g.id === groupId) : undefined,
  }), sameFields);
  const chatBot = useMemo(() => bot && newChatBot(bot, newChat), [bot, newChat]);
  const shownBot = useMemo(() => {
    const active = chatBot ?? bot;
    return active ? shownThread(active).bot : undefined;
  }, [chatBot, bot]);
  return (
    <AppTopBar
      bot={shownBot}
      group={group}
      activeView={activeView}
      inboxOpen={inboxOpen}
      roomPanelOpen={roomPanelOpen}
      notifications={notifications}
      sidebarOnly={sidebarOnly}
      page={page}
    />
  );
});

const SelectedBotView = memo(function SelectedBotView({ botId, topBar }: { botId: string; topBar: boolean }) {
  const { bot, newChat } = useStoreSelector((s) => ({
    bot: s.bots.find((b) => b.id === botId),
    newChat: s.newChat,
  }), sameFields);
  const chatBot = useMemo(() => bot && newChatBot(bot, newChat), [bot, newChat]);
  if (!bot) return null;
  const shown = shownThread(chatBot ?? bot);
  return <HandoffExchangeHost bot={shown.bot}><ChatView bot={shown.bot} switchPending={shown.pending} topBar={topBar} /></HandoffExchangeHost>;
});

const SelectedGroupView = memo(function SelectedGroupView({ groupId, roomFeed, feedThreadFull, topBar }: { groupId: string; roomFeed: boolean; feedThreadFull: boolean; topBar: boolean }) {
  const group = useStoreSelector((s) => s.groups.find((g) => g.id === groupId));
  if (!group) return null;
  if (roomFeed) return feedThreadFull ? <ForkPanel full /> : <RoomFeedView key={group.id} group={group} topBar={topBar} />;
  return <GroupView key={group.id} group={group} topBar={topBar} />;
});

const SelectedBotSettings = memo(function SelectedBotSettings({
  botId,
  remoteClient,
  remoteOverlay,
  dialogOverlay,
}: {
  botId: string;
  remoteClient: boolean;
  remoteOverlay: boolean;
  dialogOverlay: boolean;
}) {
  const bot = useStoreSelector((s) => s.bots.find((b) => b.id === botId));
  if (!bot) return null;
  return remoteClient
    ? <RemoteAgentSettingsPanel bot={bot} overlay={remoteOverlay} />
    : <BotSettingsDialog key={`settings:${bot.id}`} bot={bot} overlay={dialogOverlay} />;
});

const SelectedComputerView = memo(function SelectedComputerView({ botId }: { botId: string }) {
  const { bot, newChat } = useStoreSelector((s) => ({
    bot: s.bots.find((b) => b.id === botId),
    newChat: s.newChat,
  }), sameFields);
  const chatBot = useMemo(() => bot && newChatBot(bot, newChat), [bot, newChat]);
  if (!bot) return null;
  const active = chatBot ?? bot;
  return <ComputerPanel key={`computer:${bot.id}`} bot={active} />;
});

const SelectedRoomPanel = memo(function SelectedRoomPanel({ groupId, overlay }: { groupId: string; overlay: boolean }) {
  const group = useStoreSelector((s) => s.groups.find((g) => g.id === groupId));
  if (!group) return null;
  return <RoomPanel key={`room:${group.id}`} group={group} overlay={overlay} />;
});

const SelectedActivityView = memo(function SelectedActivityView({ botId }: { botId: string }) {
  const { bot, newChat } = useStoreSelector((s) => ({
    bot: s.bots.find((b) => b.id === botId),
    newChat: s.newChat,
  }), sameFields);
  const chatBot = useMemo(() => bot && newChatBot(bot, newChat), [bot, newChat]);
  if (!bot) return null;
  return <ActivityPanel key={`activity:${bot.id}`} bot={chatBot ?? bot} />;
});

function Shell() {
  const dispatch = useStoreDispatch();
  const storeRef = useStoreRef();
  const advanced = useAdvancedMode();
  const chiefStep = useChiefStepOpen();
  const viewerEmail = useViewerEmail();
  const remoteClient = false;

  const shell = useStoreSelector((s) => {
    const group = s.groups.find((g) => g.id === s.selectedId);
    const bot = group || chiefStep ? undefined : (s.bots.find((b) => b.id === s.selectedId) ?? s.bots[0]);
    const settingsBot = s.settingsBotId
      ? s.bots.find((b) => b.id === s.settingsBotId && !b.hidden)
      : bot;
    const activeBotThreadId = bot ? (s.newChat?.botId === bot.id ? `new:${bot.id}:${s.newChat.session}` : bot.threadId) : undefined;
    let unreadCount = 0;
    for (const b of s.bots) if (!b.hidden) unreadCount += botUnreadCount(b);
    for (const g of s.groups) if (g.unread) unreadCount += 1;
    return {
      connected: s.connected,
      hydrated: s.hydrated === true,
      configLoaded: Boolean(s.config),
      notice: s.notice,
      activeView: s.activeView,
      selectedId: s.selectedId,
      newChatBotId: s.newChat?.botId,
      webPanelId: s.webPanelId,
      routinesFocusView: s.routinesFocus.view,
      routinesFocusBotId: s.routinesFocus.botId,
      forkPanel: s.forkPanel,
      settingsOpen: s.settingsOpen,
      computerOpen: s.computerOpen,
      inspectorOpen: s.inspectorOpen,
      activityOpen: s.activityOpen,
      notificationsOpen: s.notificationsOpen,
      notificationsPinned: s.notificationsPinned,
      appSettingsOpen: s.appSettingsOpen,
      mcpServersOpen: s.mcpServersOpen,
      shortcutsOpen: s.shortcutsOpen,
      signInRequestId: s.signInFocus && !s.signInFocus.consumed ? s.signInFocus.requestId : null,
      configLanguage: s.config?.language,
      unreadCount,
      inboxVer: s.hydrated ? (inboxVersion(s.bots) ?? "") : null,
      noEngines: noEnginesDue(s),
      groupId: group?.id,
      groupDm: group?.dm,
      groupThreadId: group?.threadId,
      botId: bot?.id,
      assistantWorkspace: bot?.id === s.selectedId && bot ? workspaceAssistantFor(bot) : undefined,
      botThreadId: activeBotThreadId,
      settingsBotId: settingsBot?.id,
    };
  }, sameFields);

  useInboxLoader(shell.inboxVer);
  const inboxReady = useInboxReady();
  const inboxSupport = useInboxSupport();
  const inboxPanel = useInboxPanel();
  const inboxShown = inboxPanel.open && inboxReady;
  const showThreads = useShowThreads();
  const { capabilities } = useDesktopCapabilities();
  const captionChrome = useCaptionChrome();
  const twoSidePanelsFit = useMediaQuery(TWO_SIDE_PANELS_FIT, true);
  const sidebarAndPanelFit = useMediaQuery(SIDEBAR_AND_PANEL_FIT, true);
  const sidebarAndBotPanelFit = useMediaQuery(SIDEBAR_AND_BOT_PANEL_FIT, true);
  const sidebarInline = useMediaQuery(SIDEBAR_INLINE, false);
  useEffect(() => {
    if (!sidebarInline && shell.forkPanel) dispatch({ type: "closeForkPanel" });
  }, [sidebarInline, shell.forkPanel, dispatch]);
  usePageLanguage(effectiveLanguage(useLanguageChoice(), shell.configLanguage), true);
  const activeLocaleTag = useActiveLocale();
  useEffect(() => {
    if (brandStatus().source === "default") document.title = productName();
  }, [activeLocaleTag]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const previousViewRef = useRef(shell.activeView);
  const calendarOriginRef = useRef<"chat" | "web-panel" | "notes" | "todos" | "assistant-workspace">("chat");
  const loading = loadingLine({ connected: shell.connected, hydrated: shell.hydrated && shell.configLoaded, developer: import.meta.env.DEV });
  const { open: drawerOpen, show: openDrawer, hide: hideDrawer, noteAction: noteDrawerAction } = useBotListDrawer({
    selectedId: shell.selectedId,
    botThread: shell.botThreadId,
    groupThread: shell.groupThreadId,
    view: shell.activeView,
    mcpServersOpen: false,
    settingsOpen: shell.settingsOpen,
  });
  const closeDrawer = useCallback(() => { hideDrawer(); menuButtonRef.current?.focus(); }, [hideDrawer]);
  const notificationFeed = useNotificationFeed() && !remoteClient;
  const skillBurger = useFeature("skillBurger");
  const groupStub = useMemo(
    () => (shell.groupId ? { id: shell.groupId, dm: shell.groupDm } : undefined),
    [shell.groupId, shell.groupDm],
  );
  const roomFeed = useRoomFeed(groupStub);
  const feedThreadFull = useFeedThreadFull(
    shell.groupId && roomFeed && sidebarInline && shell.forkPanel?.kind === "group" && shell.forkPanel.ownerId === shell.groupId
      ? shell.forkPanel.threadId
      : null,
  );
  const roomPanelOpen = useRoomPanelShown({ group: groupStub, state: shell, simple: !remoteClient });
  const phoneLayout = useMediaQuery(PHONE_LAYOUT, false);
  const calendarFocus = shell.activeView === "routines" && shell.routinesFocusView === "calendar";
  const framed = windowFramed(capabilities);
  const settingsOpen = shell.appSettingsOpen;
  const workspaceTopBar = !phoneLayout && !calendarFocus && !remoteClient;
  const unifiedTopBar = workspaceTopBar || (settingsOpen && !phoneLayout && !remoteClient);
  const forceFrameBar = capabilities.windowChrome === "win-caption" && (!calendarFocus || settingsOpen);
  const [settingsNavigation, setSettingsNavigation] = useState<SidebarNavigationSlot | null>(null);
  const workspaceFocus = useRef<HTMLElement | null>(null);
  const wasSettingsOpen = useRef(false);
  const closeSettings = useCallback(() => dispatch({ type: "toggleAppSettings", open: false }), [dispatch]);
  useLayoutEffect(() => {
    if (!settingsOpen && wasSettingsOpen.current) workspaceFocus.current?.focus({ preventScroll: true });
    wasSettingsOpen.current = settingsOpen;
  }, [settingsOpen]);
  const inboxFullPage = unifiedTopBar && inboxPanel.open && inboxSupport !== "no";
  const notesPageOpen = shell.activeView === "notes";
  const todosPageOpen = shell.activeView === "todos";
  const assistantWorkspace = shell.activeView === "assistant-workspace" ? marketWorkspaceAssistantId(shell.assistantWorkspace) : undefined;
  const assistantWorkspaceOpen = Boolean(assistantWorkspace);
  const toolWorkspace = unifiedTopBar && !settingsOpen && !inboxFullPage && (notesPageOpen || todosPageOpen || assistantWorkspaceOpen || shell.activeView === "routines");
  const toolCaption = toolWorkspace && capabilities.windowChrome === "win-caption";
  const notesVisible = notesPageOpen && !inboxFullPage && !settingsOpen;
  const [notesOpened, setNotesOpened] = useState(false);
  useEffect(() => { if (notesVisible) setNotesOpened(true); }, [notesVisible]);
  const appPreview = useAppPreview();
  const filePreview = useFilePreview();
  const preview = shell.activeView === "chat" && (appPreview !== null || filePreview !== null);
  const sidePanels: OpenSidePanels = {
    simple: !advanced, remoteClient, bot: !inboxFullPage && Boolean(shell.settingsBotId) && shell.settingsOpen, room: !inboxFullPage && roomPanelOpen, inbox: inboxShown && !inboxFullPage, inboxWide: inboxPanel.wide === true,
    notifications: notificationFeed && shell.notificationsOpen,
    wide: (!inboxFullPage && Boolean(shell.botId) && (shell.computerOpen || shell.activityOpen)) || Boolean(shell.forkPanel) || (!inboxFullPage && preview),
  };
  const rightSidePanelOpen = Boolean(
    !inboxFullPage && (
      shell.settingsOpen ||
      shell.computerOpen ||
      shell.activityOpen ||
      shell.forkPanel ||
      roomPanelOpen ||
      (notificationFeed && shell.notificationsOpen && !shell.notificationsPinned)
    ),
  );
  const dockedInboxOpen = inboxShown && !inboxFullPage;
  const prevRightSidePanelRef = useRef(rightSidePanelOpen);
  const prevDockedInboxRef = useRef(dockedInboxOpen);
  useEffect(() => {
    const sideOpened = rightSidePanelOpen && !prevRightSidePanelRef.current;
    const inboxOpened = dockedInboxOpen && !prevDockedInboxRef.current;
    prevRightSidePanelRef.current = rightSidePanelOpen;
    prevDockedInboxRef.current = dockedInboxOpen;
    if (sideOpened && dockedInboxOpen) closeInbox();
    else if (inboxOpened && rightSidePanelOpen) {
      closeSidePanels(dispatch);
      dispatch({ type: "closeForkPanel" });
      closeRoomPanel();
      closeAppPreview();
      closeFilePreview();
    }
  }, [rightSidePanelOpen, dockedInboxOpen, dispatch]);
  const sidebarBesidePanel = anySidePanel(panelsMovingSidebar(sidePanels)) && !sidebarAndPanelFit;
  const notificationTray = notificationFeed && !calendarFocus;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const current = storeRef.state();
      if (e.defaultPrevented || e.isComposing || current.shortcutsOpen) return;
      if (shouldOpenKeyboardShortcuts(e)) {
        e.preventDefault();
        dispatch({ type: "toggleShortcuts", open: true });
        return;
      }

      const historyEnabled = (workspaceTopBar || current.appSettingsOpen)
        && !(current.appSettingsOpen && e.target instanceof HTMLElement && e.target.closest('[aria-modal="true"]'));
      if (
        historyEnabled && !isMacPlatform() && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.repeat
        && (e.key === "ArrowLeft" || e.key === "ArrowRight")
        && !(e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]"))
      ) {
        e.preventDefault();
        if (e.key === "ArrowLeft") navigateBack();
        else navigateForward();
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (historyEnabled && !e.shiftKey && !e.altKey && !e.repeat && (e.key === "[" || e.key === "]")) {
        e.preventDefault();
        if (e.key === "[") navigateBack();
        else navigateForward();
        return;
      }
      if (current.appSettingsOpen && e.key !== ",") return;
      const bots = shortcutBots(current.bots.filter((b) => !b.hidden), shownBotIds(document.querySelector("[data-sidebar-root]")));
      const step = e.shiftKey ? botCycleStep(e) : null;
      const newThreadKey = e.key.toLowerCase() === "t" && !e.shiftKey && !e.altKey;
      if ((e.key.toLowerCase() === "n" || newThreadKey) && !e.altKey) {
        e.preventDefault();
        if (e.shiftKey || newThreadKey) {
          const selected = current.bots.find((bot) => bot.id === current.selectedId && !bot.hidden);
          if (!e.repeat && selected) dispatch({ type: "newTask", botId: selected.id });
        } else if (workspaceTopBar) {
          openCreateHub();
        } else {
          dispatch({ type: "newBot" });
        }
      } else if (/^[1-9]$/.test(e.key)) {
        const target = bots[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          openBot(dispatch, target);
        }
      } else if (step !== null) {
        const next = nextShortcutBot(bots, current.selectedId, step);
        if (next) {
          e.preventDefault();
          openBot(dispatch, next);
        }
      } else if (e.key === "," && !e.shiftKey && !e.altKey && !e.repeat) {
        e.preventDefault();
        dispatch({ type: "toggleAppSettings", open: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [storeRef, showThreads, dispatch, workspaceTopBar]);

  useThreadCycleKeys();
  useReadShownChatOnFocus();
  const inboxView = useInboxView();
  const effectiveUnreadCount = Math.max(shell.unreadCount, waitingCount(inboxView));
  useEffect(() => {
    if (window.ogb?.setUnreadCount) window.ogb.setUnreadCount(effectiveUnreadCount);
    else showBrowserUnread(effectiveUnreadCount);
  }, [effectiveUnreadCount]);

  useEffect(() => preloadScreens(), []);

  useEffect(() => {
    if (shell.activeView === "routines" && previousViewRef.current !== "routines") {
      const origin = previousViewRef.current;
      calendarOriginRef.current = origin === "web-panel" || origin === "notes" || origin === "todos" || origin === "assistant-workspace" ? origin : "chat";
    }
    previousViewRef.current = shell.activeView;
  }, [shell.activeView]);

  const closeCalendar = useCallback(() => {
    if (calendarOriginRef.current === "assistant-workspace" && shell.assistantWorkspace) {
      dispatch({ type: "showAssistantWorkspace", botId: shell.selectedId });
      return;
    }
    if (calendarOriginRef.current === "todos") {
      dispatch({ type: "showTodos" });
      return;
    }
    if (calendarOriginRef.current === "notes") {
      dispatch({ type: "showNotes" });
      return;
    }
    if (calendarOriginRef.current === "web-panel" && shell.webPanelId) {
      dispatch({ type: "showWebPanel", id: shell.webPanelId });
      return;
    }
    dispatch({ type: "select", id: shell.selectedId });
  }, [dispatch, shell.selectedId, shell.webPanelId, shell.assistantWorkspace]);
  const openCalendarRoom = useCallback((id: string) => {
    dispatch({ type: "select", id });
  }, [dispatch]);

  useEffect(() => {
    return window.ogb?.onOpenAppSettings?.((section) => dispatch({
      type: "toggleAppSettings",
      open: true,
      ...(isSettingsPage(section) ? { section } : {}),
    }));
  }, [dispatch]);

  const navKey = `${shell.activeView}:${shell.selectedId ?? ""}:${shell.newChatBotId ?? ""}:${shell.botThreadId ?? ""}:${shell.groupThreadId ?? ""}`;
  const inboxNavKeyRef = useRef<string | null>(null);
  const handledSignInRef = useRef<number | null>(null);
  useEffect(() => {
    if (shell.signInRequestId !== null && handledSignInRef.current !== shell.signInRequestId) {
      handledSignInRef.current = shell.signInRequestId;
      if (inboxPanel.open) {
        inboxNavKeyRef.current = null;
        closeInbox();
        return;
      }
    }
    if (!inboxFullPage) {
      inboxNavKeyRef.current = null;
      return;
    }
    if (inboxNavKeyRef.current === null) {
      inboxNavKeyRef.current = navKey;
      return;
    }
    if (inboxNavKeyRef.current !== navKey) {
      inboxNavKeyRef.current = null;
      closeInbox();
    }
  }, [inboxFullPage, inboxPanel.open, navKey, shell.signInRequestId]);

  const activeThreadId = shell.groupThreadId ?? shell.botThreadId;

  const loadingMain = (
    <main data-app-loading={loading.text} className="relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-3 bg-app text-ink-secondary">
      {!unifiedTopBar && !framed && capabilities.windowChrome !== "win-caption" && <WindowDragStrip />}
      <div className="w-full max-w-md"><ChatNotice notice={shell.notice} /></div>
      {loading.busy && <TuanziLoader size="md" />}
      <div className="text-[14px]">{t(loading.text)}</div>
      {loading.command && (
        <div className="text-[12px]">
        {t("app.loading.startServer")} <code className="rounded bg-raised px-1.5 py-0.5">pnpm dev:server</code>
        </div>
      )}
    </main>
  );

  return (
    <div data-look="app" data-app-shell={unifiedTopBar ? "unified" : undefined}
      data-tool-workspace={toolWorkspace ? "" : undefined} data-tool-caption={toolCaption ? "" : undefined}
      className={cn("relative flex h-full flex-col", (framed || inboxFullPage) && "bg-frame")}
      onFocusCapture={settingsOpen ? undefined : (event) => { workspaceFocus.current = event.target; }}
      onClickCapture={drawerOpen && !settingsOpen ? noteDrawerAction : undefined} onKeyDownCapture={drawerOpen && !settingsOpen ? noteDrawerAction : undefined}>
      <ShellEffects
        sidebarInline={sidebarInline}
        remoteClient={remoteClient}
        advanced={advanced}
        chiefStep={chiefStep}
        viewerEmail={viewerEmail}
        inboxFullPage={inboxFullPage}
        inboxReading={inboxPanel.reading}
      />
      {unifiedTopBar ? (
        <ShellTopBar
          botId={shell.botId}
          groupId={shell.groupId}
          activeView={shell.activeView}
          inboxOpen={inboxFullPage}
          roomPanelOpen={roomPanelOpen}
          notifications={notificationTray}
          sidebarOnly={toolWorkspace}
          page={settingsOpen ? { title: t("settings.title"), closeLabel: t("settings.close"), onClose: closeSettings } : undefined}
        />
      ) : (
        <WindowFrameBar notifications={notificationTray} force={forceFrameBar} settingsOpen={settingsOpen} />
      )}
      <PublishTemplateHost />
      <CliLoginCard />
      <SenderDetailsHost />
      <div className="relative z-[1] flex min-h-0 flex-1 overflow-x-clip">
      {!calendarFocus && <button
        type="button"
        ref={menuButtonRef}
        aria-label={t("app.openBotList")}
        aria-expanded={drawerOpen}
        onClick={openDrawer}
        className={cn("absolute left-3 top-3 z-30 rounded-md p-1.5 text-ink-secondary hover:bg-raised hover:text-ink max-md:size-9 max-md:items-center max-md:justify-center max-md:rounded-full max-md:border max-md:border-hairline max-md:bg-card max-md:p-0 max-md:text-ink md:hidden", settingsOpen ? "hidden" : "max-md:flex")}
      >
        <Menu size={18} className="max-md:hidden" />
        <ChevronLeft size={20} aria-hidden="true" className="hidden max-md:block" />
      </button>}
      {drawerOpen && !calendarFocus && !settingsOpen && (
        <div
          aria-hidden
          onMouseDown={(e) => e.target === e.currentTarget && hideDrawer()}
          className="absolute inset-0 z-30 bg-black/50 md:hidden"
        />
      )}
      <div data-window-card={framed ? "" : undefined}
        data-look={framed ? "window" : undefined} className={framed ? "relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-t-[12px] rounded-bl-[12px] bg-app" : "contents"}>
      <div className={framed ? "relative flex min-h-0 flex-1 overflow-x-clip" : "contents"}>
      {(!calendarFocus || settingsOpen) && <Sidebar
        besidePanel={sidebarBesidePanel}
        open={drawerOpen}
        onClose={closeDrawer}
        topBar={unifiedTopBar}
        searchOpen={paletteOpen}
        inboxPage={inboxFullPage}
        covered={settingsOpen}
        onNavigationSlot={settingsOpen && !phoneLayout ? setSettingsNavigation : undefined}
      />}
      <LiveConnectionStrip connected={shell.connected} hydrated={shell.hydrated} />
      {settingsOpen && <SettingsModal navigation={settingsNavigation} topBar={unifiedTopBar || framed || forceFrameBar} />}
      <Activity mode={settingsOpen ? "hidden" : "visible"}>
      {(notesOpened || notesVisible) && <NotesPage visible={notesVisible && shell.configLoaded} />}
      {!shell.configLoaded ? loadingMain : inboxFullPage ? (
        <InboxPanel fullPage />
      ) : todosPageOpen ? (
        <TodosPage />
      ) : assistantWorkspace && shell.botId ? (
        <AssistantWorkspacePage botId={shell.botId} workspace={assistantWorkspace} reserveCaption={toolCaption} />
      ) : notesPageOpen ? null : shell.activeView === "web-panel" ? (
        <WebPanelPage />
      ) : shell.activeView === "skill-burgers" && skillBurger ? (
        <SkillBurgersPage />
      ) : shell.activeView === "routines" ? (
        <TriggersPage onBack={closeCalendar} onOpenRoom={openCalendarRoom} reserveCaption={toolCaption} />
      ) : chiefStep ? (
        <EmptyChatShell />
      ) : shell.groupId ? (
        <SelectedGroupView groupId={shell.groupId} roomFeed={roomFeed} feedThreadFull={feedThreadFull} topBar={unifiedTopBar} />
      ) : shell.botId ? (
        <SelectedBotView botId={shell.botId} topBar={unifiedTopBar} />
      ) : shell.noEngines ? (
        <NoEngines />
      ) : loadingMain}
      {!inboxFullPage && shell.settingsOpen && shell.settingsBotId && (
        <SelectedBotSettings
          botId={shell.settingsBotId}
          remoteClient={remoteClient}
          remoteOverlay={shell.computerOpen && !twoSidePanelsFit}
          dialogOverlay={((shell.inspectorOpen || shell.computerOpen || (notificationFeed && shell.notificationsOpen)) && !twoSidePanelsFit) || botPanelFloats(sidePanels, sidebarAndBotPanelFit)}
        />
      )}
      {!inboxFullPage && shell.computerOpen && shell.botId && (
        <SelectedComputerView botId={shell.botId} />
      )}
      {!inboxFullPage && !notesPageOpen && !todosPageOpen && !assistantWorkspaceOpen && appPreview !== null && <AppPreviewPanel />}
      {!inboxFullPage && !notesPageOpen && !todosPageOpen && !assistantWorkspaceOpen && filePreview !== null && <FilePreviewPanel threadId={activeThreadId} />}
      {!inboxFullPage && shell.forkPanel && sidebarInline && !feedThreadFull && <ForkPanel />}
      {!inboxFullPage && !shell.forkPanel && !shell.settingsOpen && roomPanelOpen && shell.groupId && (
        <SelectedRoomPanel groupId={shell.groupId} overlay={notificationFeed && shell.notificationsOpen && !twoSidePanelsFit} />
      )}
      {!inboxFullPage && !remoteClient && shell.activityOpen && shell.botId && (
        <SelectedActivityView botId={shell.botId} />
      )}
      {!inboxFullPage && inboxShown && <InboxPanel />}
      {notificationTray && shell.notificationsOpen && <NotificationsPanel />}
      {notificationTray && !framed && <NotificationRail />}
      </Activity>
      </div>
      </div>
      {shell.shortcutsOpen && (
        <KeyboardShortcutsModal
          open={shell.shortcutsOpen}
          onClose={() => dispatch({ type: "toggleShortcuts", open: false })}
        />
      )}
      <CommandPalette onOpenChange={setPaletteOpen} />
      {!calendarFocus && <span
        aria-hidden
        data-drawer-button-no-drag
        style={captionChrome.noDragStyle}
        className="pointer-events-none absolute left-3 top-3 size-[30px] md:hidden"
      />}
      </div>
      <WindowCaptionButtons
        visible={capabilities.windowChrome === "win-caption" && Boolean(window.ogb?.windowControls)}
        tall={unifiedTopBar}
      />
    </div>
  );
}

const OnboardingHosts = memo(function OnboardingHosts({ viewer }: { viewer: WelcomeViewer | null }) {
  const advanced = useAdvancedMode();
  const viewerEmail = useViewerEmail();
  const remoteClient = false;
  const flags = useStoreSelector((s) => {
    const profileDue = profileOnboardingDue(s.config, {
      viewer,
      remoteClient,
      welcomeOpen: s.welcomeOpen,
    });
    const welcomeNeeded = s.welcomeOpen || Boolean(
      viewer && !profileDue && welcomeDue(s.config, {
        remoteClient,
        legacyDone: false,
        hosted: viewer.hosted,
        canSave: viewer.canSave,
        cloudHome: viewer.cloudHome,
      }),
    );
    const defaultBot = myDefaultBot(s.bots, viewerEmail);
    const domiWelcomeNeeded = Boolean(defaultBot && !defaultBot.welcomed && !defaultBot.hidden);
    const tourNeeded = Boolean(s.tourOpen);
    const firstChatNeeded = Boolean(advanced && !remoteClient && s.config?.onboarding?.completedAt && !spotlightsQuiet(viewer));
    return { profileDue, welcomeNeeded, domiWelcomeNeeded, tourNeeded, firstChatNeeded };
  }, sameFields);

  return (
    <>
      {flags.welcomeNeeded && <WelcomeGate viewer={viewer} blocked={flags.profileDue} />}
      {flags.profileDue && <ProfileOnboardingGate viewer={viewer} />}
      {flags.domiWelcomeNeeded && <DomiWelcome viewer={viewer} />}
      {flags.tourNeeded && <GuidedTour />}
      {flags.firstChatNeeded && <FirstConversationTour quiet={spotlightsQuiet(viewer)} />}
    </>
  );
});

function Application() {
  const viewer: WelcomeViewer | null = useWelcomeViewer();
  return (
    <StoreProvider>
      <ThreadRefsProvider>
        <Shell />
      </ThreadRefsProvider>
      <OnboardingHosts viewer={viewer} />
      <NewBotCreateHost />
      <AutoUpdateBanner />
      <UpdateTransitionOverlay />
    </StoreProvider>
  );
}

export default function App() {
  return (
    <DesktopCapabilitiesProvider>
      <WorkspaceBackupRecovery><Application /></WorkspaceBackupRecovery>
    </DesktopCapabilitiesProvider>
  );
}
