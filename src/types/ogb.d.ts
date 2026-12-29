// The narrow bridge the Electron preload exposes. Absent in the browser.

declare global {
  /** The package.json version, inlined by Vite's define at build time. */
  const __APP_VERSION__: string;

  type DesktopCapabilities = {
    host: {
      platform: "darwin" | "linux" | "win32" | "other";
      /** The user's home folder, for showing paths as ~/… */
      homeDir?: string;
      label: string;
      session: "x11" | "wayland" | "headless" | "unknown";
      packaged: boolean;
    };
    windowChrome: "mac-inset" | "win-caption" | "native";
    /** The page draws the window's frame: false once the person turned it off. */
    windowFrame?: boolean;
    /** True while the native host window is in OS full screen (macOS hides the traffic lights there). */
    windowFullScreen?: boolean;
  };

  /** Whether the desktop is holding this computer awake for routines. */
  interface DesktopRoutineWake {
    keepAwake: boolean;
    hold: boolean;
    reason: string;
    at: number | null;
    onBattery: boolean;
  }

  /** Use this computer as an always-on home, as main reads it now. */
  interface AlwaysOnHomeState {
    available: boolean;
    on: boolean;
    platform: string;
    openAtLogin: boolean;
    awake: "holding" | "battery" | "off";
    updates: "by-itself" | "restart" | "package" | "none";
  }

  interface Window {
    ogb?: {
      platform: NodeJS.Platform;
      softwareRendering?: boolean;
      app?: { version: string; ownPage: boolean };
      remoteClient?: { active: boolean };
      desktopNotifications?: import("../../electron/desktop-notifications.mjs").DesktopNotificationsBridge;
      desktopProfile?: { systemName(): Promise<string | null> };
      resetAllData?: () => Promise<{ ok: boolean }>;
      rail?: {
        drawsFrame?: (drawn?: boolean) => Promise<void>;
      };
      confirm(message: string): Promise<boolean>;
      getCapabilities(): Promise<DesktopCapabilities>;
      onCapabilitiesChanged(cb: (capabilities: DesktopCapabilities) => void): () => void;
      routines?: {
        wakeState(): Promise<DesktopRoutineWake>;
        keepAwake(enabled: boolean): Promise<DesktopRoutineWake>;
      };
      approvals?: {
        setMode(
          botId: string,
          mode: import("../../shared/approval-mode").ApprovalMode,
          options?: {
            acknowledgeLocalAuto?: boolean;
            threadId?: string;
            threadOnly?: boolean;
            allThreads?: boolean;
            refreshPermissions?: boolean;
            modelSelection?: import("../state/store").ModelSelection;
            updateBotDefault?: boolean;
          },
        ): Promise<import("../state/store").Bot>;
      };
      getPathForFile?(file: File): string;
      permStatus(): Promise<{ mic: string; pageMic?: "allowed" | "refused" }>;
      permRequestMic(): Promise<boolean>;
      permOpenSettings(pane: "mic" | "screen" | "speech" | "accessibility"): Promise<void>;
      relaunch?(): Promise<boolean>;
      openInstallTerminal?(command: string): Promise<boolean>;
      openCliTerminal?(cli: string): Promise<boolean>;
      copyText?(text: string): Promise<boolean>;
      openExternal?(url: string): Promise<boolean>;
      applySkin?(skin: string): Promise<boolean>;
      windowFrame?: {
        state(): Promise<import("../../electron/desktop-prefs.mjs").WindowFrameState>;
        set(on: boolean): Promise<import("../../electron/desktop-prefs.mjs").WindowFrameState>;
      };
      windowControls?: {
        minimize(): Promise<boolean>;
        toggleMaximize(): Promise<boolean>;
        close(): Promise<boolean>;
        state(): Promise<{ maximized: boolean }>;
        onMaximizedChanged(cb: (maximized: boolean) => void): () => void;
      };
      onPackageInstall?(cb: (url: string) => void): () => void;
      onChatLink?(cb: (link: string) => void): () => void;
      localApps?: {
        openWindow(id: string): Promise<boolean>;
        openChat(link: string): Promise<boolean>;
      };
      onOpenAppSettings?(cb: (section?: import("../state/store").SettingsPageId) => void): () => void;
      setUnreadCount?(count: number): void;
      pickFolder?(current?: string): Promise<string | null>;
      saveFile?(filePath: string): Promise<string | null>;
      openHtmlInBrowser?(source: string, name: string): Promise<unknown>;
      revealInFolder?(filePath: string): Promise<"shown" | "missing" | "invalid">;
      openFolder?(folderPath: string): Promise<"opened" | "not-folder" | "missing" | "invalid" | "failed">;
      openLogsFolder?(): Promise<{ folder: string; opened: boolean; error?: string }>;
      openAtLogin?: { state(): Promise<{ available: boolean; on: boolean }>; set(on: boolean): Promise<{ available: boolean; on: boolean }> };
      alwaysOnHome?: { state(): Promise<AlwaysOnHomeState>; set(on: boolean): Promise<AlwaysOnHomeState> };
      credentialStore?: { unreadable(): Promise<boolean>; reset(): Promise<"reset" | "cancelled" | "quitting" | "failed" | "readable"> };
      setCredential?(
        name: "anthropicApiKey" | "deepseekApiKey" | "qwenApiKey" | "openaiCompatApiKey" | "jevApiKey" | "customDeciderKey" | "aliyunImageApiKey" | "openaiImageApiKey" | "xaiImageApiKey" | "openrouterImageApiKey" | "customImageApiKey" | "geminiImageApiKey",
        value: string,
        options?: { everyClaudeBot?: false } & Record<string, unknown>,
      ): Promise<import("../state/config-status").ConfigStatus>;
      egoBrowser?: {
        state(): Promise<"installed" | "missing" | "installing" | "unsupported">;
        install(): Promise<void>;
      };
      appInstall?: {
        install(input: { id: string; name: string; iconPng?: Uint8Array; desktopShortcut?: boolean }): Promise<
          | { ok: true; app: { id: string; name: string; path: string | null; desktop?: boolean } }
          | { ok: false; reason: "unavailable" | "invalid-id" | "taken" | "failed" }>;
        uninstall(id: string): Promise<{ ok: true; removed: boolean; left?: string[] } | { ok: false; reason: "invalid-id" }>;
        addToDesktop?(id: string): Promise<
          | { ok: true; app: { id: string; name: string; path: string | null; desktop: boolean } }
          | { ok: false; reason: "unavailable" | "invalid-id" | "not-installed" | "no-desktop" | "taken" | "failed" }>;
        removeFromDesktop?(id: string): Promise<{ ok: true; removed: boolean; left?: string[] } | { ok: false; reason: "invalid-id" }>;
        list(): Promise<{ available: boolean; apps: Array<{ id: string; name: string; path: string | null; desktop?: boolean }> }>;
        cleanup?(ids: string[]): Promise<string[]>;
      };
    };
  }
}

export {};
