import { launchRecord } from "./launch-record-main.mjs";
import { app, BrowserWindow, Tray, WebContentsView, clipboard, dialog, ipcMain, Menu, nativeImage, Notification, net, powerMonitor, powerSaveBlocker, safeStorage, screen, session, shell, systemPreferences, utilityProcess, nativeTheme } from "electron";
import { createBrowserPanes, fromAppWindow } from "./browser-pane-main.mjs";
import { BROWSER_OVERLAY_PATH, createBrowserPaneOverlay } from "./browser-pane-overlay.mjs";
import { createRequire } from "node:module";
import { randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildErrorPage, showBootFailure } from "./error-pages.mjs";
import { openBlankTerminal, openCliTerminal } from "./terminal-launch.mjs";
import { disableWaylandColorManager, linuxDisablesGpu, SOFTWARE_RENDERING_ARG } from "./linux-gpu.mjs";
import { contextMenuTemplate, createMediaDownloads } from "./context-menu.mjs";
import { installAlwaysOnHome } from "./always-on-home.mjs";
import { migrateWorkspaceConfigFile, workspaceCredentialEnv } from "./workspace-credentials.mjs";
import { evictStartupCacheOnce } from "./startup-cache-eviction.mjs";
import { activateExistingWindow, releaseSingleInstanceLock } from "./single-instance.mjs";
import { createAutoUpdater, DEFAULT_UPDATE_FEED_URL } from "./auto-updater.mjs";
import { bootFailureMessage, listeningSignal, pollServerIdentity, SERVER_BOOT_TIMEOUT_MS, SERVER_LISTENING_GRACE_MS } from "./server-boot-probe.mjs";
import { createServerSupervisor } from "./server-supervisor.mjs";
import { serverChildLaunch } from "./server-child-launch.mjs";
import { packageUrlFromCommandLine, packageUrlFromDeepLink } from "./package-link.mjs";
import { chatLinkFrom, chatLinkFromCommandLine } from "./chat-link.mjs";
import { installDesktopNotifications } from "./desktop-notifications.mjs";
import { TRAFFIC_LIGHTS, windowBackground, windowChromeOptions } from "./window-chrome.mjs";
import { createAllWindowsClosedQuit, installMainWindowClose } from "./window-all-closed.mjs";
import { createStartupScreen } from "./startup-screen.mjs";
import { createSystemTray } from "./system-tray.mjs";
import { applyWindowIcon, loadDesktopIcon, resolveUnpackedResource } from "./win-icon.mjs";
import { collisionFreeDownloadPath, defaultSaveName, openFolder, openHtmlCopy, openLogsFolder, revealDownloadWhenDone, revealInFolder, withSavableFile } from "./save-file.mjs";
import { appPermissionHandlers, externalLinkUrl } from "./app-permissions.mjs";
import { appFrameNavigationAllowed } from "./app-frame-guard.mjs";
import { writeClipboardText } from "./clipboard-write.mjs";
import { createSecureCredentialState } from "./secure-credential-state.mjs";
import { DEFAULT_SKIN, isKnownSkin, skinIsLight } from "./skin-overlay.cjs";
import { installCredentialStoreIpc, readSecureCredentials } from "./secure-credentials.mjs";
import capabilitiesModule from "./capabilities.cjs";
import environmentsModule from "./environments.cjs";
import { pairingPageUrl, vouchForPlainHttpServers } from "./server-address.mjs";
import { createServerConnect } from "./server-probe.mjs";
import { checkServer, createServerStatus, installServerStatus } from "./server-status.mjs";
import { createAppWindowSizes, installLocalAppWindows, isLocalAppWindow } from "./local-app-windows.mjs";
import { createDesktopAppInstaller, installAppInstall } from "./app-install/ipc.mjs";
import { createAppLaunches } from "./app-launches.mjs";
import localOriginModule from "./local-origin.cjs";
import { buildApplicationMenu } from "./menu.mjs";
import { acquireDataDirLease, warmHostIdentity } from "./data-dir-lease.mjs";
import { reviveAfterFailedSwitch, switchLocalEnvironment } from "./environment-switch.mjs";
import { unreadBadgeIcon } from "./color-dot.mjs";
import { createDesktopText, DESKTOP_PORTS, registerDesktopPrefs, relabelDesktop } from "./desktop-prefs.mjs";
import { createOpenAtLogin, installOpenAtLogin } from "./open-at-login.mjs";
import { serverOpens } from "./saved-server.mjs";
import { askForMicrophone, openPrivacySettings } from "./privacy-settings.mjs";
import { createWindowStateFile } from "./window-state-file.mjs";
import { createSystemProxyCache } from "./system-proxy.mjs";
import { createBootHeadStart } from "./boot-head-start.mjs";
import { createEnvironmentsFile, ENVIRONMENTS_SAVE_FAILED } from "./environments-file.mjs";
import { clearDesktopSessions, resetAllDesktopData, waitForResetServerReady } from "./data-reset.mjs";
import { installServerSessions, reportOwnListeners } from "./server-session.mjs";
import { createRoutineWakeHold, rememberRoutineWake, routineWakeSettings } from "./routine-wake.mjs";
import { CREDENTIAL_PATCH, credentialSaveError, serveCredentialSaves } from "./credential-patch.mjs";

const { desktopCapabilities, nativeDesktopActions } = capabilitiesModule;
const nativeActions = nativeDesktopActions(process.platform);
const require = createRequire(import.meta.url);
const { createDesktopWorkspaceManager } = require("./desktop-workspace.cjs");
const { createTrustedApprovalModeCoordinator } = require("./approval-trusted-mode.cjs");
const { DESKTOP_MUTATION_HEADER, desktopServerHeaders } = require("./desktop-server-auth.cjs");
const { MIN_BOUNDS, normalizeUnreadCount, resolveWindowState } = require("./window-state.cjs");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// vite binds IPv4; a bare "localhost" can resolve to ::1.
const DEV_URL = process.env.ELECTRON_START_URL || `http://127.0.0.1:${process.env.OMB_UI_PORT || 5299}`;
let SERVER_PORT = app.isPackaged ? DESKTOP_PORTS[0] : Number(process.env.OMB_PORT || process.env.OGB_PORT || DESKTOP_PORTS[0]);
function unpackedResource(relPath) {
  return resolveUnpackedResource(__dirname, relPath);
}
const APP_ICON_PNG = path.join(__dirname, "resources/app-icon.png");
const APP_ICON = process.platform === "win32"
  ? (fs.existsSync(unpackedResource("resources/app-icon.ico")) ? unpackedResource("resources/app-icon.ico") : APP_ICON_PNG)
  : APP_ICON_PNG;
const TRAY_ICON = process.platform === "win32"
  ? (fs.existsSync(unpackedResource("resources/tray-icon.ico")) ? unpackedResource("resources/tray-icon.ico") : APP_ICON)
  : APP_ICON;
const TRAY_BADGE_ICON = process.platform === "win32" && fs.existsSync(unpackedResource("resources/tray-icon-badge.ico"))
  ? unpackedResource("resources/tray-icon-badge.ico")
  : null;

let cachedWindowIcon = null;
function resolvedWindowIcon() {
  if (cachedWindowIcon) return cachedWindowIcon;
  const loaded = loadDesktopIcon({
    nativeImage,
    primaryPath: APP_ICON,
    fallbackPath: APP_ICON_PNG,
    log: slog,
  });
  if (loaded && typeof loaded !== "string") cachedWindowIcon = loaded;
  return loaded ?? APP_ICON;
}

let startupScreen = null;
let desktopTray = null;
let linuxTray = null;
let desktopWorkspaceManager = null;
let desktopWorkspaceOwner = null;

function appWindows() {
  return BrowserWindow.getAllWindows().filter((win) => !win.isDestroyed() && !isLocalAppWindow(win) && !browserPanes.ownsWindow(win));
}

let pendingPackageInstallUrl = packageUrlFromCommandLine(process.argv);
let pendingChatLink = chatLinkFromCommandLine(process.argv);
const appLaunches = createAppLaunches();
appLaunches.fromArgs(process.argv);
let mainWindow = null;
let mainWindowCloseControl = null;
let pendingSkinSyncShow = null;

function savedSkinPrefersDark() {
  return !skinIsLight((desktopPrefs ?? nativeText.prefs).skin() ?? DEFAULT_SKIN);
}

function syncNativeTheme(skin) {
  try {
    nativeTheme.themeSource = skinIsLight(skin) ? "light" : "dark";
  } catch {}
}

let devPaneBridge = null;
const browserPaneOverlay = createBrowserPaneOverlay({
  createView: (options) => new WebContentsView(options),
  preload: path.join(__dirname, "browser-overlay-preload.cjs"),
  url: () => (serverReady ? `${rendererOrigin()}${BROWSER_OVERLAY_PATH}` : null),
  log: (line) => slog(line),
});

const browserPanes = createBrowserPanes({
  createView: (options) => new WebContentsView(options),
  createPopup: (options) => new BrowserWindow({ icon: resolvedWindowIcon(), backgroundColor: windowBackground(savedSkinPrefersDark()), ...options }),
  createParking: () => new BrowserWindow({ show: false, width: 1280, height: 800, skipTaskbar: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } }),
  keepsRunning: () => process.platform === "darwin" || hiddenStart || alwaysOnHome.on(),
  quitting: () => desktopShutdownStarted,
  fromPartition: (name) => session.fromPartition(name),
  cookieDir: path.join(desktopDataDir(), "browser", "pane-cookies"),
  owner: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow : null),
  chromeVersion: process.versions.chrome,
  overlay: browserPaneOverlay,
  backgroundColor: () => (skinIsLight((desktopPrefs ?? nativeText.prefs).skin() ?? DEFAULT_SKIN) ? "#faf9f7" : "#18181b"),
  log: (line) => slog(line),
});

const serverUnavailableWindows = new WeakSet();
let unreadCount = 0;
let unreadOverlayIcon;

const windowStateFile = createWindowStateFile({
  file: () => path.join(app.getPath("userData"), "window-state.json"),
  log: (message) => slog(message),
});

function applyUnreadBadge(win = mainWindow, { notify = false } = {}) {
  const count = normalizeUnreadCount(unreadCount);
  const label = count > 0
    ? nativeT(count === 1 ? "native.badge.one" : "native.badge.many", { count })
    : nativeT("native.badge.none");
  desktopTray?.setUnread?.(count, label);
  if (process.platform === "win32") {
    if (!win || win.isDestroyed()) return;
    if (unreadOverlayIcon === undefined) unreadOverlayIcon = unreadBadgeIcon(nativeImage);
    win.setOverlayIcon(count > 0 ? unreadOverlayIcon : null, label);
    if (count === 0) {
      try { win.flashFrame(false); } catch {}
    } else if (notify && !win.isFocused()) {
      try { win.flashFrame(true); } catch {}
    }
    return;
  }
  if (process.platform === "darwin" || process.platform === "linux") app.setBadgeCount(count);
  if (process.platform === "darwin" && notify && count > 0 && (!win || win.isDestroyed() || !win.isFocused())) {
    try { app.dock?.bounce("informational"); } catch {}
  }
}

// GNOME groups the window with its desktop entry only when both identities match; set before ready.
const linuxSoftwareRendering = process.platform === "linux" && (linuxDisablesGpu() || app.commandLine.hasSwitch("disable-gpu"));
if (linuxSoftwareRendering) app.disableHardwareAcceleration();
if (process.platform === "linux") {
  app.setDesktopName("com.domi.app.desktop");
  disableWaylandColorManager(app.commandLine);
}

if (!app.requestSingleInstanceLock()) {
  console.log("[desktop] Domi is already running — focusing that window");
  process.exit(0);
}

function sendToPage(win, channel, value) {
  if (!win || win.isDestroyed() || win.webContents.isLoadingMainFrame()) return false;
  let shown = null;
  try { shown = new URL(win.webContents.getURL()).origin; } catch {}
  if (shown !== rendererOrigin()) {
    if (activeRemote(environmentsState)) void workspaceMenuAction(() => switchEnvironment(LOCAL_ID));
    return false;
  }
  win.webContents.send(channel, value);
  return true;
}

function deliverPackageInstall(win = mainWindow) {
  if (pendingPackageInstallUrl && sendToPage(win, "package:install", pendingPackageInstallUrl)) pendingPackageInstallUrl = null;
}

function deliverChatLink(win = mainWindow) {
  if (pendingChatLink && sendToPage(win, "chat:open", pendingChatLink)) pendingChatLink = null;
}

let openWindowForLink = null;

/** macOS open-url does not fire activate, so a link that finds no window opens one. */
function revealForLink() {
  if (desktopTray?.show()) return;
  const appWindow = !startupScreen && mainWindow && !mainWindow.isDestroyed() ? [mainWindow] : appWindows();
  if (activateExistingWindow(appWindow)) return;
  openWindowForLink?.();
}

function queuePackageInstall(rawLink) {
  const packageUrl = packageUrlFromDeepLink(rawLink);
  if (!packageUrl) return false;
  pendingPackageInstallUrl = packageUrl;
  revealForLink();
  deliverPackageInstall();
  return true;
}

function queueChatLink(rawLink) {
  const link = chatLinkFrom(rawLink);
  if (!link) return false;
  pendingChatLink = link;
  revealForLink();
  deliverChatLink();
  return true;
}

app.on("open-url", (event, url) => {
  if (!queuePackageInstall(url) && !appLaunches.fromUrl(url) && !queueChatLink(url)) return;
  event.preventDefault();
});

app.on("second-instance", (_event, commandLine) => {
  if (appLaunches.fromArgs(commandLine)) return;
  const packageUrl = packageUrlFromCommandLine(commandLine);
  if (packageUrl) pendingPackageInstallUrl = packageUrl;
  const chatLink = chatLinkFromCommandLine(commandLine);
  if (chatLink) pendingChatLink = chatLink;
  revealForLink();
  deliverPackageInstall();
  deliverChatLink();
});

let serverProc = null;
let serverReady = !app.isPackaged;
let secureCredentials = {};
let secureCredentialState = null;
let desktopDataDirLease = null;
let runningDataDir = null;
let localSwitchInFlight = false;
let desktopPrefs = null;
let windowFrameMade = null;

const utilityServerExits = new WeakMap();
const systemProxy = createSystemProxyCache();
const bootHeadStart = createBootHeadStart({
  credentials: () => launchRecord.span("keychain", () => loadSecureCredentials()),
  proxy: () => systemProxy.refresh(),
  hostIdentity: () => warmHostIdentity(),
});
launchRecord.mark("mainImported");

const UTILITY_SERVER_STOP_TIMEOUT_MS = 9_500;
const trustedApprovalMode = createTrustedApprovalModeCoordinator({ randomId: randomUUID, t: (...args) => nativeT(...args) });
const desktopMutationToken = randomBytes(32).toString("base64url");
const desktopLaunchId = randomUUID();
launchRecord.setLaunchId(desktopLaunchId);

const serverSupervisor = createServerSupervisor({
  restart: () => startServerOn(SERVER_PORT),
  stop: stopUtilityServer,
  keepTrying: () => alwaysOnHome.on(),
  onReady(proc) {
    serverProc = proc;
    serverReady = true;
    serverStartConflictOnly = false;
    slog(`server ready pid=${proc.pid} port=${SERVER_PORT}`);
    launchRecord.serverReady();
    browserPaneOverlay.warm();
    void systemProxy.refresh();
    reportOwnListeners(proc);
    routineWake.start();
    for (const win of appWindows()) {
      if (!serverUnavailableWindows.has(win) || activeRemote(environmentsState)) continue;
      void win.loadURL(`http://127.0.0.1:${SERVER_PORT}`).then(() => {
        serverUnavailableWindows.delete(win);
      }).catch((error) => {
        slog(`recovered server window failed to load: ${error?.message ?? error}`);
      });
    }
  },
  onUnavailable() {
    serverReady = false;
    serverProc = null;
    routineWake.stop();
  },
  onExhausted() {
    slog("server recovery paused after repeated failures; quit and reopen to retry");
    dialog.showErrorBox(
      nativeT("native.dialog.serverStopped.title"),
      nativeT("native.dialog.serverStopped.body", { log: path.join(LOG_DIR, "server.log") }),
    );
  },
  log: slog,
});

function desktopDataDir() {
  return process.env.DOMI_DATA_DIR || process.env.OMB_DATA_DIR || path.join(app.getPath("home"), ".domi");
}

function legacyDesktopDataDirs() {
  const home = app.getPath("home");
  return [path.join(home, ".opengrokbot")];
}

async function stopUtilityServer(proc, timeoutMs = UTILITY_SERVER_STOP_TIMEOUT_MS) {
  if (!proc) return true;
  const exited = utilityServerExits.get(proc);
  if (!exited) return false;
  try {
    proc.kill();
  } catch {
  }
  let timer;
  return Promise.race([
    exited.then(() => true),
    new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
      timer.unref?.();
    }),
  ]).finally(() => clearTimeout(timer));
}

const CREDENTIALS_FILE = path.join(app.getPath("userData"), "credentials.bin");
const nativeText = createDesktopText(app);
const nativeT = nativeText.t;
let credentialStoreUnavailable = false;

async function loadSecureCredentials() {
  const result = await readSecureCredentials({
    exists: () => fs.existsSync(CREDENTIALS_FILE),
    isAvailable: () => safeStorage.isAsyncEncryptionAvailable(),
    readFile: () => fs.readFileSync(CREDENTIALS_FILE),
    decrypt: (buffer) => safeStorage.decryptStringAsync(buffer),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  });
  credentialStoreUnavailable = result.status === "unavailable";
  if (credentialStoreUnavailable) {
    slog(`credential store unreadable after retries (${result.error}); saved keys are not loaded this launch`);
  }
  return result.credentials;
}

async function saveSecureCredentials(credentials) {
  if (credentialStoreUnavailable) {
    throw new Error("The operating-system credential store could not be read this launch");
  }
  if (!(await safeStorage.isAsyncEncryptionAvailable())) {
    throw new Error("The operating-system credential store is unavailable");
  }
  fs.mkdirSync(path.dirname(CREDENTIALS_FILE), { recursive: true });
  const encrypted = await safeStorage.encryptStringAsync(JSON.stringify(credentials));
  const temporary = `${CREDENTIALS_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, encrypted, { mode: 0o600 });
  fs.renameSync(temporary, CREDENTIALS_FILE);
}

async function secureWorkspaceConfig() {
  secureCredentials = await migrateWorkspaceConfigFile({
    configPath: path.join(desktopDataDir(), "config.json"),
    credentials: secureCredentials,
    save: saveSecureCredentials,
    log: slog,
  });
}

const LOG_DIR = app.getPath("logs");
let logStream = null;
let desktopShutdownStarted = false;

/** Second wall after preload's reduced bridge: computer-controlling IPC answers only the local server's UI.
 * Declared before any handler registration (temporal dead zone). */
const { isLocalSender: senderIsLocal, localOnly, setLocalOrigin } = localOriginModule;

const routineWake = createRoutineWakeHold({
  fetchStatus: () => (serverReady
    ? fetch(`http://127.0.0.1:${SERVER_PORT}/api/routines/wake`, { signal: AbortSignal.timeout(5_000), redirect: "error", credentials: "omit" })
      .then((response) => (response.ok ? response.json() : null))
    : Promise.resolve(null)),
  isOnBattery: () => {
    try {
      return powerMonitor.isOnBatteryPower();
    } catch {
      return false;
    }
  },
  blocker: powerSaveBlocker,
  settings: () => routineWakeSettings(app.getPath("userData")),
  log: (line) => slog(line),
});

function slog(line) {
  try {
    if (!logStream) {
      fs.mkdirSync(LOG_DIR, { recursive: true });
      logStream = fs.createWriteStream(path.join(LOG_DIR, "server.log"), { flags: "a" });
    }
    logStream.write(`[${new Date().toISOString()}] ${line}\n`);
  } catch {
  }
}

/** Every credential writer goes through this one serialized hook, so concurrent saves never overwrite each other. */
export async function updateSecureCredentialDocument(derive, afterPersist) {
  if (!secureCredentialState) throw new Error("Secure credentials are not ready");
  try {
    return await secureCredentialState.update(derive, afterPersist);
  } finally {
    secureCredentials = secureCredentialState.read();
  }
}

let serverStartConflictOnly = false;

function syncDesktopMutationToken(proc) {
  try {
    proc.postMessage({
      type: "domi:desktop-mutation-token",
      token: desktopMutationToken,
    });
  } catch (error) {
    slog(`desktop mutation capability sync failed: ${error?.message ?? error}`);
  }
}

async function startServerOn(port, dataDir = runningDataDir ?? startupEnvironmentDir(environmentsState, desktopDataDir())) {
  if (desktopShutdownStarted) return { proc: null, abort: true };
  const { entry, compileCacheDir } = serverChildLaunch({
    resourcesPath: process.resourcesPath,
    userData: app.getPath("userData"),
  });
  const childEnv = {
    // The parent owns the data-dir lease; a child only validates it, so fallback-port children never replace it.
    ...process.env,
    ...systemProxy.latest(),
    ...desktopDataDirLease.utilityServerLeaseEnvironment(),
    OMB_DATA_DIR: dataDir,
    // Fail-closed until this process sends the private connection; never a descriptor inherited from the shell.
    OMB_DESKTOP_PARENT: "1",
    OMB_DESKTOP_LAUNCH_ID: desktopLaunchId,
    OMB_STATIC_DIR: path.join(process.resourcesPath, "ui"),
    OMB_RESOURCES_PATH: process.resourcesPath,
    // The server runs engine installs on this executable as Node: the app's own runtime, not the person's.
    OMB_ELECTRON_PATH: process.execPath,
    OMB_SKILLS_DIR: path.join(process.resourcesPath, "skills"),
    OMB_PORT: String(port),
    OMB_APP_VERSION: app.getVersion(),
    OMB_USER_DATA: app.getPath("userData"),
    OMB_CREDENTIAL_STORE: credentialStoreUnavailable ? "unavailable" : "ok",
    ...workspaceCredentialEnv(secureCredentials),
  };
  delete childEnv.OMB_BROWSER_CONNECTION;
  if (app.isPackaged) delete childEnv.OMB_TEST_COOKIE_KEY;
  delete childEnv.OMB_SERVER_COMPILE_CACHE;
  if (compileCacheDir) childEnv.OMB_SERVER_COMPILE_CACHE = compileCacheDir;
  slog(`fork ${entry} port=${port}`);
  launchRecord.mark("serverForked");
  const proc = utilityProcess.fork(entry, [], {
    env: childEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let resolveServerExit;
  utilityServerExits.set(proc, new Promise((resolve) => {
    resolveServerExit = resolve;
  }));
  const listening = listeningSignal();
  proc.stdout?.on("data", (d) => {
    listening.hear(String(d));
    if (listening.heard()) launchRecord.mark("serverListening");
    slog(`[out] ${String(d).trimEnd()}`);
  });
  proc.stderr?.on("data", (d) => slog(`[err] ${String(d).trimEnd()}`));
  proc.on("message", (message) => {
    if (!serverSupervisor.isCurrent(proc)) return;
    try {
      if (browserPanes.receive(proc, message) || trustedApprovalMode.receive(proc, message)) return;
    } catch (error) {
      slog(`desktop private sync rejected: ${error?.message ?? error}`);
    }
  });
  proc.once("spawn", () => {
    slog(`spawned pid=${proc.pid}`);
    launchRecord.mark("serverSpawned");
    if (!serverSupervisor.isCurrent(proc)) return;
    syncDesktopMutationToken(proc);
    browserPanes.attach(proc);
  });
  let exited = false;
  proc.once("exit", (code) => {
    exited = true;
    trustedApprovalMode.rejectProcess(proc);
    resolveServerExit();
    slog(`exited code=${code}`);
  });
  serverSupervisor.watch(proc);
  const identity = await pollServerIdentity({
    port,
    pid: () => proc.pid,
    bootTimeoutMs: SERVER_BOOT_TIMEOUT_MS,
    isExited: () => exited || desktopShutdownStarted,
    isListening: listening.heard,
    listened: listening.announced,
    listeningGraceMs: SERVER_LISTENING_GRACE_MS,
  });
  if (identity.outcome === "ready" && serverSupervisor.isCurrent(proc)) return { proc };
  slog(bootFailureMessage(port, identity));
  const stopped = await stopUtilityServer(proc);
  if (!stopped) {
    slog(`child on port ${port} did not exit after termination; refusing to start a sibling server`);
  }
  return { proc: null, reason: stopped ? identity.outcome : "stuck-child", abort: !stopped };
}

async function startServerPackaged() {
  let everyPortForeignOwned = true;
  await bootHeadStart.take("proxy");
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const port of DESKTOP_PORTS) {
      if (desktopShutdownStarted) return false;
      const started = await startServerOn(port);
      if (started.proc) {
        SERVER_PORT = port;
        if (serverSupervisor.ready(started.proc)) return true;
      }
      if (started.abort) return false;
      if (started.reason !== "foreign-owner") everyPortForeignOwned = false;
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  serverStartConflictOnly = everyPortForeignOwned;
  return false;
}

function rendererOrigin() {
  return new URL(app.isPackaged ? `http://127.0.0.1:${SERVER_PORT}` : DEV_URL).origin;
}

function ensureDesktopWorkspace(owner) {
  if (!owner || owner.isDestroyed()) throw new Error("The Domi window is unavailable");
  if (desktopWorkspaceManager) {
    if (desktopWorkspaceOwner !== owner) {
      throw new Error("The two-desktop view belongs to another app window");
    }
    return desktopWorkspaceManager;
  }

  desktopWorkspaceOwner = owner;
  const manager = createDesktopWorkspaceManager({
    owner,
    createView: (options) => new WebContentsView(options),
    partitionPrefix: `domi-desktop-workspace-${randomUUID()}`,
    notify: (state) => {
      if (!owner.isDestroyed() && !owner.webContents.isDestroyed()) {
        owner.webContents.send("desktop-workspace:state", state);
      }
    },
  });
  desktopWorkspaceManager = manager;

  owner.webContents.on("did-start-navigation", (_event, _url, isInPlace, isMainFrame) => {
    if (isMainFrame && !isInPlace) manager.closeAll();
  });
  owner.webContents.on("render-process-gone", () => manager.closeAll());
  owner.once("closed", () => {
    manager.closeAll();
    if (desktopWorkspaceManager === manager) {
      desktopWorkspaceManager = null;
      desktopWorkspaceOwner = null;
    }
  });
  return manager;
}

function desktopWorkspaceForEvent(event, create = false) {
  const owner = mainWindow;
  if (!owner || owner.isDestroyed() || event.sender !== owner.webContents) {
    throw new Error("The two-desktop view is available only to the main app window");
  }
  if (desktopWorkspaceManager && desktopWorkspaceOwner !== owner) {
    throw new Error("The two-desktop view belongs to another app window");
  }
  return create ? ensureDesktopWorkspace(owner) : desktopWorkspaceManager;
}

ipcMain.on("desktop:unread-count", (event, value) => {
  const sender = BrowserWindow.fromWebContents(event.sender);
  if (!sender || sender !== mainWindow || sender.isDestroyed()) return;
  const next = normalizeUnreadCount(value);
  const increased = next > unreadCount;
  unreadCount = next;
  applyUnreadBadge(sender, { notify: increased });
});

ipcMain.handle("rail:draws-frame", (event, drawn) => {
  if (process.platform !== "darwin") return true;
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win !== mainWindow || win.isDestroyed()) return false;
  try {
    win.setWindowButtonPosition(drawn ? TRAFFIC_LIGHTS.framed : TRAFFIC_LIGHTS.unframed);
  } catch {}
  return true;
});

const {
  LOCAL_ID,
  activeEnvironment,
  activeRemote,
  allowedOrigins,
  bootEnvironmentDir,
  startupEnvironmentDir,
  withActive,
  withEnvironment,
  withLocalEnvironment,
  withMicrophone,
  withoutEnvironment,
  workspaceNavigationAllowed,
  workspaceSenderAllowed,
  workspaceWindowTitle,
} = environmentsModule;

let environmentsState = { environments: [], activeId: LOCAL_ID };

const loginItem = createOpenAtLogin({ app, file: path.join(app.getPath("userData"), "open-at-login.json"), home: os.homedir() });
installOpenAtLogin({ ipcMain, guard: localOnly, loginItem, changed: refreshApplicationMenu });

function readDefaultUpdateFeedUrl() {
  try {
    const pkgPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const configured = typeof pkg?.domiUpdate?.feedUrl === "string" ? pkg.domiUpdate.feedUrl.trim() : "";
    return configured || DEFAULT_UPDATE_FEED_URL;
  } catch {
    return DEFAULT_UPDATE_FEED_URL;
  }
}

const autoUpdater = createAutoUpdater({
  currentVersion: app.getVersion(),
  packaged: app.isPackaged,
  userDataDir: app.getPath("userData"),
  logsDir: LOG_DIR,
  execPath: process.execPath,
  defaultFeedUrl: readDefaultUpdateFeedUrl(),
  envFeedUrl: process.env.DOMI_UPDATE_URL ?? "",
  forceEnable: process.env.DOMI_UPDATE_FORCE_ENABLE === "1",
  ...(Number(process.env.DOMI_UPDATE_CHECK_INTERVAL_MS) > 0
    ? { checkIntervalMs: Number(process.env.DOMI_UPDATE_CHECK_INTERVAL_MS) }
    : {}),
  fetchFn: (...args) => net.fetch(...args),
  prepareForInstall: async () => {
    await performDesktopShutdownCleanup();
    desktopTray?.destroy();
    linuxTray?.destroy();
    releaseDesktopDataDirLease();
    releaseSingleInstanceLock(app);
  },
  quitApp: () => {
    app.quit();
    const force = setTimeout(() => app.exit(0), 2_000);
    force.unref?.();
  },
  onState: (state) => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    try {
      if (mainWindow.webContents.getURL().startsWith(rendererOrigin())) {
        mainWindow.webContents.send("updater:state", state);
      }
    } catch {}
  },
  log: slog,
});

const alwaysOnHome = installAlwaysOnHome({
  ipcMain,
  guard: localOnly,
  loginItem,
  changed: refreshApplicationMenu,
  file: path.join(app.getPath("userData"), "always-on-home.json"),
  blocker: powerSaveBlocker,
  isOnBattery: () => powerMonitor.isOnBatteryPower(),
  updates: () => autoUpdater.unattendedMode(),
  log: slog,
});
let hiddenStart = false;

function environmentsFile() {
  return path.join(app.getPath("userData"), "environments.json");
}

const environmentsStore = createEnvironmentsFile({ file: environmentsFile, fs, path, log: slog });
vouchForPlainHttpServers(app.commandLine, environmentsStore.read().environments);

function activeOrigin() {
  return activeEnvironment(environmentsState)?.origin ?? rendererOrigin();
}

function refreshApplicationMenu() {
  Menu.setApplicationMenu(
    buildApplicationMenu({
      environments: environmentsState.environments,
      activeId: environmentsState.activeId,
      onSwitch: (id) => void workspaceMenuAction(() => switchEnvironment(id)),
      onAddFromClipboard: () => void addServerFromClipboard(),
      onConnect: () => void workspaceMenuAction(openWorkspaceSettings),
      onForget: (id) => void workspaceMenuAction(() => forgetEnvironment(id)),
      onOpenSettings: () => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("app:open-settings"); },
      onCheckForUpdates: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          activateExistingWindow([mainWindow]);
          mainWindow.webContents.send("app:open-settings", "app");
        }
        void autoUpdater.checkNow({ manual: true });
      },
      openAtLogin: loginItem.available() ? { checked: loginItem.chosen(), onToggle: (on) => { loginItem.choose(on); refreshApplicationMenu(); } } : null,
      t: nativeT,
    }),
  );
}

function mainWindowTitle() {
  return workspaceWindowTitle(environmentsState, null, nativeT);
}

function persistEnvironments(next) {
  environmentsStore.write(next);
  environmentsState = next;
  refreshApplicationMenu();
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setTitle(mainWindowTitle());
}

function applyNativeLanguage() {
  relabelDesktop({ menu: refreshApplicationMenu, trays: [desktopTray, linuxTray], window: mainWindow, title: mainWindowTitle, badge: applyUnreadBadge });
}

async function workspaceMenuAction(action) {
  try {
    await action();
  } catch (error) {
    await dialog.showMessageBox({
      type: "error",
      message: nativeT("native.dialog.updateServers.title"),
      detail: error?.code === ENVIRONMENTS_SAVE_FAILED ? nativeT("native.dialog.updateServers.saveFailed") : error.message,
    });
  }
}

function navigateMainWindow(url) {
  if (!mainWindow || mainWindow.isDestroyed()) return Promise.resolve(false);
  return mainWindow.loadURL(url).then(() => true, () => false);
}

function acquireDataDirLeaseFor(dir) {
  return dir === desktopDataDir()
    ? acquireDataDirLease(dir, { t: nativeT, legacyDataDir: legacyDesktopDataDirs() })
    : acquireDataDirLease(dir, { t: nativeT });
}

/** Pause the supervisor first, or its recovery forks on the wrong data dir; resume() stays in the finally. */
async function switchLocalEnvironmentTo(targetDir, targetId, quiet = false, background = false) {
  if (!app.isPackaged) return { ok: false, error: "dev" };
  if (localSwitchInFlight) return { ok: false, error: "busy" };
  const previousDir = runningDataDir ?? startupEnvironmentDir(environmentsState, desktopDataDir());
  const windowFollows = () => !background;
  let startedProc = null;
  let switchSucceeded = false;
  const failedSwitch = () => {
    if (!quiet) dialog.showErrorBox(nativeT("native.dialog.switchEnv.title"), nativeT("native.dialog.switchEnv.body"));
    return { ok: false, error: "switch-failed" };
  };
  localSwitchInFlight = true;
  serverSupervisor.pause();
  try {
    const result = await switchLocalEnvironment({
      targetDir,
      targetId,
      port: SERVER_PORT,
      deps: {
        stopChild: async () => {
          const proc = serverProc;
          if (proc && !(await stopUtilityServer(proc))) throw new Error("the server child did not stop");
        },
        releaseLease: async () => {
          desktopDataDirLease?.release();
          desktopDataDirLease = null;
        },
        acquireLease: async (dir) => {
          desktopDataDirLease = acquireDataDirLeaseFor(dir);
          runningDataDir = dir;
        },
        createDir: async (dir) => {
          await fs.promises.mkdir(dir, { recursive: true });
        },
        startChild: async (port) => {
          const started = await startServerOn(port, targetDir);
          if (!started.proc) return null;
          startedProc = started.proc;
          serverSupervisor.ready(started.proc);
          return started.proc;
        },
        probeReady: async () => "ready",
        rollback: async () => {
          if (startedProc) await stopUtilityServer(startedProc);
          try {
            desktopDataDirLease?.release();
          } catch (error) {
            slog(`switch rollback lease release failed: ${error?.message ?? error}`);
          }
          desktopDataDirLease = null;
          desktopDataDirLease = acquireDataDirLeaseFor(previousDir);
          runningDataDir = previousDir;
          const restored = await startServerOn(SERVER_PORT, previousDir);
          if (restored.proc) serverSupervisor.ready(restored.proc);
          else {
            const error = new Error(`could not restart the server on ${previousDir}`);
            slog(`switch rollback ${error.message}`);
            throw error;
          }
        },
        persistActive: (id) => { if (windowFollows()) persistEnvironments(withActive(environmentsState, id)); },
        log: slog,
      },
    });
    if (!result.ok) {
      slog(`environment switch to ${targetDir} failed (${result.error})`);
      return failedSwitch();
    }
    switchSucceeded = true;
    if (windowFollows() && mainWindow && !mainWindow.isDestroyed()) navigateMainWindow(rendererOrigin());
    return { ok: true };
  } catch (error) {
    slog(`environment switch to ${targetDir} failed (${error?.message ?? error})`);
    return failedSwitch();
  } finally {
    serverSupervisor.resume();
    if (!switchSucceeded && (!serverProc || !serverSupervisor.isCurrent(serverProc))) {
      slog(`environment switch to ${targetDir} left no server child; restarting the active environment`);
      await reviveAfterFailedSwitch({
        previousDir,
        hasLease: () => Boolean(desktopDataDirLease),
        log: slog,
        acquireLease: async (dir) => { desktopDataDirLease = acquireDataDirLeaseFor(dir); runningDataDir = dir; },
        startChild: async (dir) => { const revived = await startServerOn(SERVER_PORT, dir); if (revived.proc) serverSupervisor.ready(revived.proc); return revived.proc; },
      });
    }
    localSwitchInFlight = false;
  }
}

async function switchEnvironment(id, stale = () => false) {
  if (id !== LOCAL_ID && !environmentsState.environments.some((entry) => entry.id === id)) return;
  if (id === environmentsState.activeId) return;
  const entry = environmentsState.environments.find((candidate) => candidate.id === id);
  if (entry?.kind === "local") return await switchLocalEnvironmentTo(entry.dataDir, entry.id);
  if (id === LOCAL_ID && (runningDataDir ?? desktopDataDir()) !== desktopDataDir()) {
    return await switchLocalEnvironmentTo(desktopDataDir(), LOCAL_ID);
  }
  if ((entry && !(await serverOpens(entry, { t: nativeT, fetch: (...args) => session.defaultSession.fetch(...args), dialog, forget: (gone) => forgetEnvironment(gone, false, true) }))) || stale()) return;
  persistEnvironments(withActive(environmentsState, id));
  await navigateMainWindow(activeOrigin());
}

function createLocalEnvironment(name, dataDir) {
  if (!app.isPackaged) return { ok: false, error: "dev", state: environmentsState };
  const state = environmentsState;
  let candidateDir;
  if (dataDir === undefined || dataDir === null || dataDir === "") {
    const slug = typeof name === "string"
      ? name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      : "";
    if (typeof name !== "string" || !name.trim()) return { ok: false, error: "name", state };
    candidateDir = path.join(os.homedir(), `.domi-${slug && slug !== "clean" && slug !== "profiles" ? slug : randomUUID().slice(0, 8)}`);
  } else {
    candidateDir = typeof dataDir === "string" ? dataDir.trim() : "";
    if (
      !candidateDir
      || candidateDir.split(/[\\/]/).some((segment) => segment === "." || segment === "..")
      || candidateDir !== path.normalize(candidateDir)
    ) {
      return { ok: false, error: "path", state };
    }
  }
  const result = withLocalEnvironment(state, { name, dataDir: candidateDir }, randomUUID, desktopDataDir());
  if (!result.ok) return { ok: false, error: result.error, state };
  persistEnvironments(result.state);
  return { ok: true, state: environmentsState };
}

function openWorkspaceSettings(computerId) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const id = typeof computerId === "string" ? computerId : null;
  if (senderIsLocal({ sender: mainWindow.webContents })) {
    mainWindow.webContents.send("workspaces:open-settings", id);
  } else {
    persistEnvironments(withActive(environmentsState, LOCAL_ID));
    navigateMainWindow(`${rendererOrigin()}/?desktop-settings=workspaces${id ? `&share-computer=${encodeURIComponent(id)}` : ""}`);
  }
}

async function addServerFromClipboard() {
  try {
    return await connectHostedWorkspace(clipboard.readText());
  } catch (error) {
    await dialog.showMessageBox({
      type: "info",
      message: nativeT("native.dialog.connectFailed.title"),
      detail: `${error.message}\n${nativeT("native.dialog.connectFailed.detailOther")}`,
    });
    return false;
  }
}

const serverConnect = createServerConnect({
  fetch: (...args) => session.defaultSession.fetch(...args),
  t: nativeT,
  ownEnvironmentId: async () => (await (await localServerRequest("/.well-known/domi/environment")).json())?.environmentId ?? null,
  ask: async (found) => (await dialog.showMessageBox({
    type: "question",
    buttons: [nativeT("native.dialog.connect.button"), nativeT("native.common.cancel")],
    defaultId: 0,
    cancelId: 1,
    message: nativeT("native.dialog.connect.title", { host: found.label }),
    detail: nativeT(found.code || found.credential ? "native.dialog.connect.withCode" : "native.dialog.connect.noCode"),
  })).response === 0,
  open: (found, name) => {
    const next = withEnvironment(
      environmentsState,
      { origin: found.origin, name: name ?? environmentsState.environments.find((e) => e.origin === found.origin)?.name ?? found.label },
      () => randomUUID(),
    );
    persistEnvironments(withActive(next, next.environments.find((e) => e.origin === found.origin).id));
    navigateMainWindow(pairingPageUrl(found.origin, found.code ?? found.credential));
  },
});
const connectHostedWorkspace = (input, name) => serverConnect.connectAsking(input, name);

// Per-server microphone consent; "Don't Allow" holds until quit or forget, so a page cannot keep re-asking.
const remoteMicrophoneAsks = new Map();
const remoteMicrophoneRefused = new Set();
function askRemoteMicrophone(origin) {
  const env = activeEnvironment(environmentsState);
  if (!env || env.origin !== origin || env.microphone === true || remoteMicrophoneRefused.has(origin)) return null;
  if (!remoteMicrophoneAsks.has(origin)) {
    const ask = (async () => {
      const options = {
        type: "question",
        buttons: [nativeT("native.dialog.mic.allow"), nativeT("native.dialog.mic.deny")],
        defaultId: 1,
        cancelId: 1,
        message: nativeT("native.dialog.mic.title", { name: env.name }),
        detail: nativeT("native.dialog.mic.detail", { host: new URL(origin).host }),
      };
      const parent = mainWindow && !mainWindow.isDestroyed() ? mainWindow : null;
      const { response } = parent ? await dialog.showMessageBox(parent, options) : await dialog.showMessageBox(options);
      if (response !== 0) return void remoteMicrophoneRefused.add(origin);
      if (environmentsState.environments.some((e) => e.id === env.id && e.origin === origin)) persistEnvironments(withMicrophone(environmentsState, env.id));
    })().finally(() => remoteMicrophoneAsks.delete(origin));
    remoteMicrophoneAsks.set(origin, ask);
  }
  return remoteMicrophoneAsks.get(origin);
}

async function forgetEnvironment(id, purge = false, confirmed = false) {
  const env = environmentsState.environments.find((e) => e.id === id);
  if (!env) return;
  if (env.kind === "local" && environmentsState.activeId === id) return { ok: false, error: "active" };
  if (env.kind !== "local" && !confirmed) {
    const { response } = await dialog.showMessageBox({
      type: "warning",
      buttons: [nativeT("native.dialog.removeServer.button"), nativeT("native.common.cancel")],
      defaultId: 1,
      cancelId: 1,
      message: nativeT("native.dialog.removeServer.title", { name: env.name }),
      detail: nativeT("native.dialog.removeServer.detail"),
    });
    if (response !== 0) return;
  }
  remoteMicrophoneRefused.delete(env.origin);
  const wasActive = environmentsState.activeId === id;
  if (purge === true && env.kind === "local") {
    if (localSwitchInFlight) return { ok: false, error: "busy" };
    const resolved = path.resolve(env.dataDir);
    const root = path.resolve(desktopDataDir());
    const canonical = (dir) => { try { return fs.realpathSync(dir); } catch { return dir; } };
    const resolvedCanon = canonical(resolved);
    const rootCanon = canonical(root);
    if (runningDataDir && canonical(runningDataDir) === resolvedCanon) return { ok: false, error: "active" };
    if (path.basename(resolved).startsWith(".domi") && resolvedCanon !== rootCanon && !resolvedCanon.startsWith(rootCanon + path.sep)) {
      try {
        await fs.promises.rm(resolved, { recursive: true, force: true });
      } catch (error) {
        slog(`forget environment: purge failed (${error?.message ?? error})`);
        return { ok: false, error: "purge" };
      }
    } else {
      slog(`forget environment: purge skipped for ${env.dataDir}`);
    }
  }
  persistEnvironments(withoutEnvironment(environmentsState, id));
  if (wasActive) navigateMainWindow(activeOrigin());
  if (!env.origin) return { ok: true };
  try {
    const response = await session.defaultSession.fetch(`${env.origin}/api/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: { origin: env.origin },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
  } catch (error) {
    slog(`forget server: logout skipped (${error?.message ?? error})`);
    await dialog.showMessageBox({ type: "warning", message: nativeT("native.dialog.forgotten.title"), detail: nativeT("native.dialog.forgotten.detail") });
  }
  try {
    await session.defaultSession.clearStorageData({ origin: env.origin, storages: ["localstorage", "indexdb", "serviceworkers", "cachestorage"] });
  } catch (error) {
    slog(`forget server: storage clear failed: ${error?.message ?? error}`);
  }
  return { ok: true };
}

function showContextMenu(win, params) {
  Menu.buildFromTemplate(contextMenuTemplate(params, { webContents: win.webContents, clipboard, downloads: mediaDownloads, t: nativeT })).popup({ window: win, frame: params.frame });
}
const mediaDownloads = createMediaDownloads({
  dialog,
  shell,
  t: (...args) => nativeT(...args),
  log: slog,
  openDir: () => path.join(app.getPath("temp"), "domi-open-media"),
  downloadsDir: () => app.getPath("downloads"),
});

function createWindow({ deferNavigation = false } = {}) {
  const waitsForSkinSync = process.platform === "win32";
  const primary = screen.getPrimaryDisplay();
  const displays = [primary, ...screen.getAllDisplays().filter((display) => display.id !== primary.id)];
  const restored = resolveWindowState(windowStateFile.read(), displays.map((display) => display.workArea));
  const isWin = process.platform === "win32";
  const winIcon = resolvedWindowIcon();
  const win = new BrowserWindow({
    ...restored.bounds,
    minWidth: MIN_BOUNDS.width,
    minHeight: MIN_BOUNDS.height,
    show: !waitsForSkinSync && !startupScreen,
    icon: winIcon,
    backgroundColor: windowBackground(savedSkinPrefersDark()),
    autoHideMenuBar: process.platform !== "darwin" && !isWin,
    ...windowChromeOptions(process.platform, windowFrameMade = desktopPrefs?.windowFrame() === true),
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.cjs"),
      additionalArguments: [
        `--omb-local-origin=${rendererOrigin()}`,
        `--omb-app-version=${app.getVersion()}`,
        ...(linuxSoftwareRendering ? [SOFTWARE_RENDERING_ARG] : []),
      ],
    },
  });
  if (isWin) {
    try { win.setMenuBarVisibility(false); } catch {}
    applyWindowIcon(win, winIcon, { platform: process.platform, log: slog });
  }
  mainWindow = win;
  browserPanes.windowOpened(win);
  hiddenStart = false;
  win.on("show", () => desktopTray?.windowShown(win));
  win.on("focus", () => { if (isWin) try { win.flashFrame(false); } catch {} });
  win.on("enter-full-screen", () => { void broadcastDesktopCapabilities().catch(() => undefined); });
  win.on("leave-full-screen", () => { void broadcastDesktopCapabilities().catch(() => undefined); });
  mainWindowCloseControl = installMainWindowClose(win, {
    isQuitting: () => desktopShutdownStarted,
    isSmokeTest: process.env.OMB_SMOKE_TEST === "1",
    hideToTray: desktopTray ? (target) => desktopTray.hide(target) : null,
  });
  win.setTitle(mainWindowTitle());
  win.webContents.on("page-title-updated", (event) => {
    if (!activeEnvironment(environmentsState)) return;
    event.preventDefault();
    win.setTitle(mainWindowTitle());
  });
  if (startupScreen) {
    pendingSkinSyncShow = null;
    startupScreen.attach(win, { maximized: restored.maximized });
  } else if (waitsForSkinSync) {
    const reveal = () => {
      if (pendingSkinSyncShow === reveal) pendingSkinSyncShow = null;
      if (win.isDestroyed()) return;
      if (!win.isVisible()) win.show();
      if (restored.maximized && !win.isMaximized()) win.maximize();
    };
    pendingSkinSyncShow = reveal;
    const skinSyncFallback = setTimeout(reveal, 5_000);
    skinSyncFallback.unref?.();
    const clearSkinSyncFallback = () => {
      clearTimeout(skinSyncFallback);
      if (pendingSkinSyncShow === reveal) pendingSkinSyncShow = null;
    };
    win.once("show", clearSkinSyncFallback);
    win.once("closed", clearSkinSyncFallback);
  }
  windowStateFile.install(win);
  applyUnreadBadge(win);
  if (restored.maximized && !startupScreen && !waitsForSkinSync) win.maximize();
  win.once("closed", () => {
    if (mainWindow === win) {
      mainWindow = null;
      mainWindowCloseControl = null;
      browserPanes.windowClosed(win);
    }
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      void shell.openExternal(externalLinkUrl(url)).catch(() => {
        console.warn("The external web link could not be opened");
      });
    } catch {
    }
    return { action: "deny" };
  });
  const guardNavigation = (event, url) => {
    let origin = null;
    try {
      origin = new URL(url).origin;
    } catch {}
    if (workspaceNavigationAllowed(url, environmentsState, rendererOrigin())) return;
    event.preventDefault();
    slog(`blocked navigation to ${origin ?? "an invalid address"}`);
  };
  win.webContents.on("will-navigate", guardNavigation);
  win.webContents.on("will-redirect", guardNavigation);
  // No page may embed the local server, or any saved server, in this preload-bearing window.
  win.webContents.on("will-frame-navigate", (details) => {
    if (details.isMainFrame) return;
    if (!appFrameNavigationAllowed(details)) return void details.preventDefault();
    let target = null;
    let page = null;
    try {
      target = new URL(details.url).origin;
      page = new URL(win.webContents.getURL()).origin;
    } catch {}
    if (!target || !page || target === page) return;
    if (target === rendererOrigin() || allowedOrigins(environmentsState, rendererOrigin()).has(target)) {
      details.preventDefault();
      slog(`blocked subframe navigation to ${details.url}`);
    }
  });
  win.webContents.on("did-fail-load", (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    const remote = activeRemote(environmentsState);
    if (!remote) return;
    let origin = null;
    try {
      origin = new URL(validatedURL).origin;
    } catch {}
    if (origin !== remote.origin) return;
    slog(`remote server unreachable (${errorDescription}); back to Local`);
    void dialog.showMessageBox({
      type: "warning",
      message: nativeT("native.dialog.unreachable.title", { name: remote.name }),
      detail: nativeT("native.dialog.unreachable.detail", { reason: `${errorDescription}.` }),
    });
    void workspaceMenuAction(() => switchEnvironment(LOCAL_ID));
  });
  // Not did-finish-load: Electron still reports the main frame as loading then.
  win.webContents.on("did-stop-loading", () => {
    deliverPackageInstall(win);
    deliverChatLink(win);
    desktopNotifications.arrived();
  });

  win.webContents.on("context-menu", (_event, params) => {
    showContextMenu(win, params);
  });

  if (process.env.OMB_SMOKE_TEST === "1") {
    win.webContents.once("did-finish-load", async () => {
      try {
        const result = await win.webContents.executeJavaScript(`
          (async () => {
            if (!window.ogb?.getCapabilities) throw new Error("desktop preload bridge is unavailable");
            const [capabilities, healthResponse, ownerMutationResponse] = await Promise.all([
              window.ogb.getCapabilities(),
              fetch("/api/health"),
              fetch("/api/auth/stream-ticket", { method: "POST" }),
            ]);
            if (!healthResponse.ok) {
              throw new Error(\`health request failed: \${healthResponse.status} \${healthResponse.statusText}\`);
            }
            const health = await healthResponse.json();
            if (!ownerMutationResponse.ok) {
              throw new Error(
                \`desktop mutation capability failed: \${ownerMutationResponse.status} \${ownerMutationResponse.statusText}\`,
              );
            }
            return {
              capabilities,
              health,
              location: window.location.href,
              title: document.title,
            };
          })()
        `);
        const expectedLocation = `http://127.0.0.1:${SERVER_PORT}/`;
        if (result.location !== expectedLocation) {
          throw new Error(`unexpected packaged renderer URL: ${result.location} (expected ${expectedLocation})`);
        }
        result.hardwareAccelerationEnabled = app.isHardwareAccelerationEnabled();
        console.log(`[smoke] renderer-ready ${JSON.stringify(result)}`);
      } catch (error) {
        console.error(`[smoke] renderer-failed ${error?.stack ?? error}`);
      } finally {
        if (process.env.OMB_SMOKE_KEEP_OPEN !== "1") win.close();
      }
    });
  }

  const remote = activeRemote(environmentsState);
  if (!serverReady && app.isPackaged && !remote) serverUnavailableWindows.add(win);
  if (deferNavigation) return win;
  if (remote) {
    void win.loadURL(remote.origin).catch(() => {});
  } else if (app.isPackaged) {
    win.loadURL(serverReady ? `http://127.0.0.1:${SERVER_PORT}` : buildErrorPage({ allPortsOccupied: serverStartConflictOnly, logDir: LOG_DIR, keepTrying: alwaysOnHome.on() }, nativeText));
  } else {
    win.loadURL(DEV_URL);
  }
  return win;
}

// Renderer-controlled text must never become a process argument: the user reviews and pastes it.
ipcMain.handle("engine:open-terminal", localOnly("engine:open-terminal", async (_event, command) => {
  if (typeof command !== "string" || !command.trim()) return false;
  clipboard.writeText(command);
  return openBlankTerminal();
}));
ipcMain.handle("engine:open-cli-terminal", localOnly("engine:open-cli-terminal", async (_event, cli) => {
  const dataDir = runningDataDir ?? desktopDataDir();
  return openCliTerminal(cli, { dataDir, scriptDir: path.join(app.getPath("userData"), "terminal-launch") });
}));

ipcMain.handle("clipboard:write-text", localOnly("clipboard:write-text", (_event, text) => writeClipboardText(clipboard, text)));

ipcMain.handle("desktop:pick-folder", localOnly("desktop:pick-folder", async (event, current) => {
  const win = BrowserWindow.fromWebContents(event.sender) ?? undefined;
  const result = await dialog.showOpenDialog(win, {
    title: nativeT("native.picker.workingFolder"),
    properties: ["openDirectory", "createDirectory"],
    ...(typeof current === "string" && current ? { defaultPath: current } : {}),
  });
  return result.canceled ? null : (result.filePaths[0] ?? null);
}));

ipcMain.handle("desktop:save-file", localOnly("desktop:save-file", async (event, rawPath) => {
  return withSavableFile(rawPath, { home: os.homedir() }, async ({ defaultName, copyTo }) => {
    const parent = BrowserWindow.fromWebContents(event.sender);
    const defaultPath = await defaultSaveName(app.getPath("downloads"), defaultName);
    const choice = await dialog.showSaveDialog(parent ?? undefined, {
      title: nativeT("native.picker.saveWhere"),
      message: nativeT("native.picker.saveWhere"),
      defaultPath,
      buttonLabel: nativeT("native.picker.save"),
      properties: ["createDirectory", "showOverwriteConfirmation"],
    });
    if (choice.canceled || !choice.filePath) return null;
    await copyTo(choice.filePath);
    shell.showItemInFolder(choice.filePath);
    return choice.filePath;
  });
}));

ipcMain.handle("desktop:reveal-file", localOnly("desktop:reveal-file", async (_event, rawPath) => {
  return revealInFolder(rawPath, { reveal: (target) => shell.showItemInFolder(target) });
}));
ipcMain.handle("desktop:open-folder", localOnly("desktop:open-folder", async (_event, rawPath) => {
  return openFolder(rawPath, { open: (target) => shell.openPath(target) });
}));
ipcMain.handle("desktop:open-html", localOnly("desktop:open-html", (_event, source, name) =>
  openHtmlCopy(source, name, { dir: path.join(app.getPath("userData"), "open-html"), t: nativeT, open: (file) => shell.openPath(file) }),
));
ipcMain.handle("desktop:open-logs", localOnly("desktop:open-logs", () => openLogsFolder(LOG_DIR, { open: (folder) => shell.openPath(folder) })));
ipcMain.handle("desktop:skin", (event, skin) => {
  if (!isKnownSkin(skin)) return false;
  try {
    (desktopPrefs ?? nativeText.prefs).setSkin(skin);
    syncNativeTheme(skin);
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    if (win && !win.isDestroyed()) {
      try { win.setBackgroundColor(windowBackground(!skinIsLight(skin))); } catch {}
      if (win === mainWindow && pendingSkinSyncShow) pendingSkinSyncShow();
    }
  } catch {}
  return true;
});

for (const [channel, act] of [
  ["window:minimize", (win) => win.minimize()],
  ["window:toggle-maximize", (win) => (win.isFullScreen() ? win.setFullScreen(false) : win.isMaximized() ? win.unmaximize() : win.maximize())],
  ["window:close", (win) => win.close()],
]) {
  ipcMain.handle(channel, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
    if (!win || win.isDestroyed()) return false;
    act(win);
    return true;
  });
}
ipcMain.handle("window:state", (event) => {
  const win = BrowserWindow.fromWebContents(event.sender) ?? mainWindow;
  return { maximized: Boolean(win && !win.isDestroyed() && (win.isMaximized() || win.isFullScreen())) };
});

ipcMain.handle("desktop:open-external", localOnly("desktop:open-external", async (_event, rawUrl) => {
  await shell.openExternal(externalLinkUrl(rawUrl));
  return true;
}));

ipcMain.handle("desktop-workspace:open", localOnly("desktop-workspace:open", (event, input) =>
  desktopWorkspaceForEvent(event, true).open(input),
));
ipcMain.handle("desktop-workspace:layout", localOnly("desktop-workspace:layout", (event, items) => {
  const manager = desktopWorkspaceForEvent(event);
  if (!manager) return false;
  return manager.layout(items);
}));
ipcMain.handle("browser-pane:show", localOnly("browser-pane:show", (event, input) => {
  if (!mainWindow || event.sender !== mainWindow.webContents) throw new Error("The browser pane belongs to the main app window");
  return browserPanes.show(input);
}));
ipcMain.handle("browser-pane:hold", localOnly("browser-pane:hold", (event, input) => {
  fromAppWindow(event, mainWindow);
  return browserPanes.hold(input);
}));
ipcMain.handle("browser-pane-overlay:stop", (event) => {
  if (!browserPaneOverlay.owns(event)) throw new Error("Only the browser overlay can stop AI control");
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("browser-pane:overlay-stop");
  }
  return true;
});
ipcMain.handle("browser-cookies:sources", localOnly("browser-cookies:sources", (event) => {
  fromAppWindow(event, mainWindow);
  return browserPanes.cookieSources();
}));
ipcMain.handle("browser-cookies:offer", localOnly("browser-cookies:offer", (event, input) => {
  fromAppWindow(event, mainWindow);
  return browserPanes.cookieOffer(input);
}));
ipcMain.handle("browser-cookies:import", localOnly("browser-cookies:import", (event, input) => {
  fromAppWindow(event, mainWindow);
  return browserPanes.importCookies(input);
}));
ipcMain.handle("desktop-workspace:set-interactive", localOnly("desktop-workspace:set-interactive", (event, contextId) => {
  const manager = desktopWorkspaceForEvent(event);
  if (!manager) return contextId == null;
  return manager.setInteractive(contextId);
}));
ipcMain.handle("desktop-workspace:close", localOnly("desktop-workspace:close", (event, contextId) => {
  const manager = desktopWorkspaceForEvent(event);
  if (!manager) return true;
  return manager.close(contextId);
}));

let appPermissions = null;
ipcMain.handle("perm:status", (event) => ({
  mic:
    nativeActions.appleMediaPermissions
      ? systemPreferences.getMediaAccessStatus?.("microphone") ?? "unknown"
      : "unsupported",
  pageMic: appPermissions?.pageMicrophone(event) ?? "refused",
}));
ipcMain.handle("perm:request-mic", localOnly("perm:request-mic", () => askForMicrophone({ available: nativeActions.appleMediaPermissions, systemPreferences })));
const privacySettings = (pane) => openPrivacySettings(pane, { available: nativeActions.applePrivacySettings, openExternal: (url) => shell.openExternal(url) });
ipcMain.handle("perm:open-settings", localOnly("perm:open-settings", (_event, pane) => privacySettings(pane)));

let dataResetInFlight = false;
ipcMain.handle("desktop:reset-all-data", localOnly("desktop:reset-all-data", async (event) => {
  requireMainWindowSender(event);
  if (desktopShutdownStarted || localSwitchInFlight || dataResetInFlight) {
    throw new Error("Another workspace operation is in progress.");
  }
  dataResetInFlight = true;
  try {
    return await resetAllDesktopData({
      packaged: app.isPackaged,
      defaultDataDir: desktopDataDir(),
      runningDataDir,
      userDataDir: app.getPath("userData"),
      environments: environmentsState.environments,
      stopHelpers: async () => {
        for (const win of BrowserWindow.getAllWindows()) {
          if (win !== mainWindow && !win.isDestroyed()) win.close();
        }
        desktopWorkspaceManager?.closeAll();
        browserPanes.closeAll();
        routineWake.stop();
        try { alwaysOnHome.set(false); } catch {}
        if (loginItem.available()) try { loginItem.choose(false); } catch {}
      },
      pauseSupervisor: () => serverSupervisor.pause(),
      resumeSupervisor: () => serverSupervisor.resume(),
      stopChild: async () => {
        const proc = serverProc;
        if (proc && !(await stopUtilityServer(proc))) throw new Error("The server child did not stop");
      },
      releaseLease: async () => releaseDesktopDataDirLease(),
      ensureDir: (dir) => fs.promises.mkdir(dir, { recursive: true }),
      acquireLease: async (dir) => {
        desktopDataDirLease = acquireDataDirLeaseFor(dir);
        runningDataDir = dir;
      },
      startChild: async (_dir) => {
        const started = await startServerOn(SERVER_PORT, desktopDataDir());
        if (!started.proc || !serverSupervisor.ready(started.proc)) {
          throw new Error("Could not restart the local server after clearing data.");
        }
      },
      resetRemoteServer: async () => {
        const response = await fetch(`http://127.0.0.1:${SERVER_PORT}/api/data/reset`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: rendererOrigin() },
          body: JSON.stringify({ confirmation: "CLEAR" }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(typeof payload?.error === "string" ? payload.error : `Reset failed (${response.status})`);
        }
      },
      waitForServer: async () => {
        const ready = await waitForResetServerReady({ url: `http://127.0.0.1:${SERVER_PORT}/api/config` });
        if (!ready) throw new Error("Timed out waiting for the local server to restart.");
      },
      clearSessions: () => clearDesktopSessions({ session, userDataDir: app.getPath("userData"), log: slog }),
      resetInMemoryState: async () => {
        desktopPrefs?.reset?.();
        environmentsState = { environments: [], activeId: LOCAL_ID };
        secureCredentials = {};
        secureCredentialState = createSecureCredentialState({}, saveSecureCredentials, { writable: !credentialStoreUnavailable });
        runningDataDir = desktopDataDir();
        applyNativeLanguage();
        if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setTitle(mainWindowTitle());
      },
      reloadWindow: async () => {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        const target = `${rendererOrigin()}/`;
        let current = "";
        try { current = mainWindow.webContents.getURL(); } catch {}
        if (current === target) mainWindow.webContents.reloadIgnoringCache();
        else await navigateMainWindow(target);
      },
    });
  } finally {
    dataResetInFlight = false;
  }
}));

ipcMain.handle("desktop:relaunch", localOnly("desktop:relaunch", (event) => {
  requireMainWindowSender(event);
  relaunchAfterDesktopRemoteChange();
  return true;
}));

ipcMain.handle("updater:state", localOnly("updater:state", (event) => {
  requireMainWindowSender(event);
  return autoUpdater.state();
}));
ipcMain.handle("updater:check", localOnly("updater:check", (event) => {
  requireMainWindowSender(event);
  return autoUpdater.checkNow({ manual: true });
}));
ipcMain.handle("updater:install", localOnly("updater:install", (event) => {
  requireMainWindowSender(event);
  return autoUpdater.installNow();
}));
ipcMain.handle("updater:cancel-restart", localOnly("updater:cancel-restart", (event) => {
  requireMainWindowSender(event);
  return autoUpdater.cancelAutoRestart();
}));
ipcMain.handle("updater:dismiss-just-updated", localOnly("updater:dismiss-just-updated", (event) => {
  requireMainWindowSender(event);
  return autoUpdater.dismissJustUpdated();
}));
ipcMain.handle("updater:configure", localOnly("updater:configure", (event, patch) => {
  requireMainWindowSender(event);
  const next = autoUpdater.configure(patch);
  return next;
}));

ipcMain.handle("routines:wake-state", localOnly("routines:wake-state", () => routineWake.poll()));
ipcMain.handle("routines:keep-awake", localOnly("routines:keep-awake", async (_event, enabled) => {
  rememberRoutineWake(app.getPath("userData"), Boolean(enabled));
  return routineWake.poll();
}));

function requireMainWindowSender(event) {
  const sender = BrowserWindow.fromWebContents(event.sender);
  if (!sender || sender !== mainWindow || sender.isDestroyed() ||
      !event.senderFrame || event.senderFrame !== event.sender.mainFrame) {
    throw new Error("The desktop client window is unavailable");
  }
}

function relaunchAfterDesktopRemoteChange() {
  if (desktopShutdownStarted) return;
  desktopShutdownStarted = true;
  const timer = setTimeout(() => {
    app.relaunch({ args: process.argv.slice(1) });
    app.quit();
  }, 250);
  timer.unref?.();
}

ipcMain.handle("desktop-remote:state", () => ({ active: false }));

const workspaceOnly = (handler) => (event, ...args) => {
  if (!workspaceSenderAllowed(event, mainWindow?.webContents, environmentsState, rendererOrigin())) throw new Error("These controls are only available in the main desktop window");
  return handler(event, ...args);
};
const localWorkspaceOnly = (channel, handler) => localOnly(channel, workspaceOnly(handler));

const localServerRequest = (route, init = {}) => (
  serverProc && serverReady
    ? fetch(`http://127.0.0.1:${SERVER_PORT}${route}`, {
        ...init,
        redirect: "error",
        credentials: "omit",
        headers: { ...init.headers, [DESKTOP_MUTATION_HEADER]: desktopMutationToken },
      })
    : Promise.reject(new Error("not running"))
);
launchRecord.deliverWith((part) => localServerRequest("/api/diagnostics/launch", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(part),
  signal: AbortSignal.timeout(5_000),
}).then((res) => res.json()));

const desktopNotifications = installDesktopNotifications({
  ipcMain,
  Notification,
  nativeImage,
  fetch: (...args) => session.defaultSession.fetch(...args),
  window: () => mainWindow,
  mayNotify: (contents, url) => appPermissions?.check(contents, "notifications", url, { isMainFrame: true }) === true,
  reveal: revealForLink,
  openPlace: (origin) => workspaceMenuAction(() => switchEnvironment(
    origin === rendererOrigin() ? LOCAL_ID : environmentsState.environments.find((entry) => entry.origin === origin)?.id,
  )),
});

// window.confirm() has no parent window, so (tiling) window managers cannot center it over the app.
ipcMain.handle("dialog:confirm", localWorkspaceOnly("dialog:confirm", async (_event, message) => {
  if (typeof message !== "string" || !message.trim() || message.length > 4096 || !mainWindow || mainWindow.isDestroyed()) return false;
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: "warning",
    message,
    buttons: [nativeT("native.common.ok"), nativeT("native.common.cancel")],
    defaultId: 1,
    cancelId: 1,
  });
  return response === 0;
}));

ipcMain.handle("environments:state", localWorkspaceOnly("environments:state", (event) => ({
  localOrigin: rendererOrigin(),
  remote: !senderIsLocal(event),
  packaged: app.isPackaged,
  activeId: environmentsState.activeId,
  environments: environmentsState.environments,
})));
ipcMain.handle("environments:switch", localWorkspaceOnly("environments:switch", (_event, id) => switchEnvironment(typeof id === "string" ? id : LOCAL_ID)));
ipcMain.handle("environments:create", localWorkspaceOnly("environments:create", (_event, name, dataDir) => createLocalEnvironment(
  typeof name === "string" ? name : "",
  typeof dataDir === "string" ? dataDir : undefined,
)));
ipcMain.handle("environments:pick-dir", localWorkspaceOnly("environments:pick-dir", async () => {
  if (!mainWindow || mainWindow.isDestroyed()) return { ok: false };
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, { properties: ["openDirectory", "createDirectory"] });
  const chosen = canceled ? null : filePaths[0];
  return chosen ? { ok: true, path: chosen } : { ok: false };
}));
ipcMain.handle("environments:add-from-link", localWorkspaceOnly("environments:add-from-link", (_event, link, name) =>
  connectHostedWorkspace(link, typeof name === "string" ? name : undefined),
));
ipcMain.handle("environments:forget", localWorkspaceOnly("environments:forget", (_event, id, purge) =>
  forgetEnvironment(typeof id === "string" ? id : "", purge === true),
));

const savedServerStatus = createServerStatus({
  entries: () => environmentsState.environments.filter((e) => e.kind === "remote"),
  check: (origin) => checkServer(origin, (...args) => session.defaultSession.fetch(...args)),
  appVersion: app.getVersion(),
  onChange: () => {
    if (mainWindow && !mainWindow.isDestroyed() && senderIsLocal({ sender: mainWindow.webContents })) {
      mainWindow.webContents.send("environments:status-changed");
    }
  },
});
installServerStatus({ ipcMain, guard: localWorkspaceOnly, status: savedServerStatus, app, powerMonitor, online: () => net.isOnline() });

const appInstaller = createDesktopAppInstaller({ app, shell, nativeImage, env: process.env, platform: process.platform, log: slog });
installAppInstall({ ipcMain, guard: localWorkspaceOnly, installer: appInstaller });
installLocalAppWindows({
  ipcMain,
  guard: localOnly,
  BrowserWindow,
  senderOrigin: (event) => { try { return new URL(event.senderFrame.url).origin; } catch { return null; } },
  webPreferences: () => ({
    contextIsolation: true,
    preload: path.join(__dirname, "preload.cjs"),
    additionalArguments: [
      `--omb-local-origin=${rendererOrigin()}`,
      `--omb-app-version=${app.getVersion()}`,
      ...(linuxSoftwareRendering ? [SOFTWARE_RENDERING_ARG] : []),
    ],
  }),
  openChat: queueChatLink,
  openExternal: (url) => shell.openExternal(externalLinkUrl(url)),
  sizes: createAppWindowSizes({ file: () => path.join(app.getPath("userData"), "app-windows.json"), log: slog }),
  workAreas: () => screen.getAllDisplays().map((display) => display.workArea),
  icon: APP_ICON,
  background: () => windowBackground(savedSkinPrefersDark()),
  log: slog,
  launches: appLaunches,
  ready: () => app.isReady() && serverReady,
  launchOrigin: () => rendererOrigin(),
  windowDetails: (id) => appInstaller.windowDetails(id),
});

ipcMain.handle("desktop:capabilities", (event) =>
  desktopCapabilities({
    remote: !senderIsLocal(event),
    platform: process.platform,
    env: process.env,
    packaged: app.isPackaged,
    frame: windowFrameNow(),
    fullScreen: BrowserWindow.fromWebContents(event.sender)?.isFullScreen() === true,
  }),
);

async function saveWorkspaceCredential(name, value, options) {
  const patchFor = CREDENTIAL_PATCH[name];
  if (!patchFor || typeof value !== "string") {
    throw new Error("Unsupported credential");
  }
  if (app.isPackaged && !(await safeStorage.isAsyncEncryptionAvailable())) {
    throw new Error("The operating-system credential store is unavailable");
  }
  const secret = value.trim();
  const applyToHarness = async () => {
    if (app.isPackaged && !serverReady) throw new Error("The embedded bot server is unavailable");
    const secretStorage = app.isPackaged ? "?secretStorage=external" : "";
    const response = await fetch(`http://127.0.0.1:${SERVER_PORT}/api/config${secretStorage}`, {
      method: "PUT",
      headers: desktopServerHeaders(
        { "content-type": "application/json" },
        { packaged: app.isPackaged, token: desktopMutationToken },
      ),
      body: JSON.stringify(patchFor(secret, options)),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw credentialSaveError(response.status, body, nativeT);
    return body;
  };
  if (!app.isPackaged) return applyToHarness();

  return updateSecureCredentialDocument(
    (credentials) => {
      if (secret) credentials[name] = secret;
      else delete credentials[name];
      return credentials;
    },
    applyToHarness,
  );
}

installCredentialStoreIpc({
  ipcMain,
  localOnly,
  dialog,
  windowFor: (sender) => BrowserWindow.fromWebContents(sender),
  t: nativeT,
  appName: () => app.name,
  unreadable: () => credentialStoreUnavailable,
  quitting: () => desktopShutdownStarted,
  moveAside: () => fs.renameSync(CREDENTIALS_FILE, `${CREDENTIALS_FILE}.unreadable-${Date.now()}`),
  log: slog,
  relaunch: relaunchAfterDesktopRemoteChange,
});
serveCredentialSaves({ ipcMain, localOnly, save: saveWorkspaceCredential });

ipcMain.handle("approvals:set-trusted-mode", localOnly("approvals:set-trusted-mode", (_event, botId, mode, options) => {
  if (!app.isPackaged || !serverProc) {
    throw new Error("Full and Custom approval modes require the embedded desktop server");
  }
  return trustedApprovalMode.request(serverProc, botId, mode, options);
}));

// Both macOS (hiddenInset) and Windows (hidden) apply the frame layout live without a restart.
const windowFrameNow = () => desktopPrefs?.windowFrame() === true;
async function broadcastDesktopCapabilities() {
  const build = (remote, fullScreen) =>
    desktopCapabilities({ remote, platform: process.platform, env: process.env, packaged: app.isPackaged, frame: windowFrameNow(), fullScreen });
  for (const window of appWindows()) {
    if (window.isDestroyed()) continue;
    let isLocal = false;
    try {
      isLocal = new URL(window.webContents.getURL()).origin === rendererOrigin();
    } catch {}
    window.webContents.send("desktop:capabilities-changed", build(!isLocal, window.isFullScreen()));
  }
}

app.whenReady().then(async () => {
  launchRecord.mark("ready");
  // Keep dev electron.exe on a separate AppUserModelId so Windows taskbar does not cache Electron's icon under com.domi.app.
  if (process.platform === "win32") {
    app.setAppUserModelId(app.isPackaged ? "com.domi.app" : "com.domi.app.dev");
  }
  syncNativeTheme((desktopPrefs ?? nativeText.prefs).skin() ?? DEFAULT_SKIN);
  await evictStartupCacheOnce({
    userData: app.getPath("userData"),
    currentVersion: app.getVersion(),
    clearCache: () => session.defaultSession.clearCache(),
    log: slog,
  });
  if (process.platform === "win32" || process.platform === "linux") {
    try {
      const tray = createSystemTray({
        Tray,
        Menu,
        nativeImage,
        iconPath: TRAY_ICON,
        badgeIconPath: TRAY_BADGE_ICON,
        fallbackIconPath: APP_ICON_PNG,
        log: slog,
        t: nativeT,
        getWindow: () => startupScreen?.window ?? mainWindow ?? (openWindowForLink?.(), mainWindow),
        onQuit: () => app.quit(),
      });
      if (process.platform === "win32") desktopTray = tray; else linuxTray = tray;
    } catch (error) {
      slog(`system tray unavailable: ${error?.message ?? error}`);
    }
  }
  hiddenStart = loginItem.startedHidden();
  launchRecord.setHidden(hiddenStart);
  startupScreen = hiddenStart ? null : createStartupScreen({
    BrowserWindow,
    iconPath: resolvedWindowIcon(),
    log: slog,
    isQuitting: () => desktopShutdownStarted,
    t: nativeT,
    lang: nativeText.intlTag(),
    skin: nativeText.prefs.skin() ?? DEFAULT_SKIN,
    updatedTo: autoUpdater.state().justUpdatedFrom ? app.getVersion() : null,
    onQuit: () => app.quit(),
    onHide: desktopTray ? (win) => desktopTray.hide(win) : undefined,
    isHidden: () => desktopTray?.isHidden() ?? false,
    onShow: (win) => desktopTray?.windowShown(win),
    onFinished: () => { startupScreen = null; },
  });
  bootHeadStart.start();
  // Let the splash window finish its own renderer boot in parallel with lease acquisition and server fork.
  if (desktopShutdownStarted) return;
  session.defaultSession.on("will-download", (_event, item) => {
    if (mediaDownloads.claim(item)) return;
    item.setSavePath(collisionFreeDownloadPath(app.getPath("downloads"), item.getFilename()));
    revealDownloadWhenDone(item, (filePath) => shell.showItemInFolder(filePath));
  });

  environmentsState = environmentsStore.read();
  let bootDataDir = desktopDataDir();
  if (app.isPackaged) {
    const boot = bootEnvironmentDir(environmentsState, desktopDataDir());
    if (boot.fellBack) {
      slog(`boot environment ${boot.missingDir} is missing; falling back to the default data dir`);
      persistEnvironments({ ...environmentsState, activeId: LOCAL_ID });
      dialog.showErrorBox(nativeT("native.boot.folderMissing.title"), nativeT("native.boot.folderMissing.body", { folder: boot.missingDir }));
    }
    bootDataDir = boot.dataDir;
  }
  if (app.isPackaged) {
    try {
      launchRecord.begin("lease");
      await bootHeadStart.take("hostIdentity");
      desktopDataDirLease = acquireDataDirLease(bootDataDir, {
        t: nativeT,
        legacyDataDir: legacyDesktopDataDirs(),
      });
      runningDataDir = bootDataDir;
      launchRecord.end("lease");
      launchRecord.mark("leaseTaken");
    } catch (error) {
      dialog.showErrorBox(
        nativeT("native.boot.unsafe.title"),
        error?.message ?? nativeT("native.boot.unsafe.fallback"),
      );
      app.quit();
      return;
    }
  }

  installServerSessions({
    app,
    defaultSession: session.defaultSession,
    serverPort: () => SERVER_PORT,
    ownerToken: () => (app.isPackaged && serverReady ? desktopMutationToken : null),
  });
  if (app.isPackaged) app.setAsDefaultProtocolClient("domi");
  if (process.platform === "darwin" && !app.isPackaged) app.dock.setIcon(APP_ICON);

  secureCredentials = await bootHeadStart.take("credentials");
  launchRecord.mark("keysRead");
  if (secureCredentials && Object.hasOwn(secureCredentials, "assemblyAiApiKey") && !credentialStoreUnavailable) {
    try {
      const { assemblyAiApiKey: _removed, ...rest } = secureCredentials;
      await saveSecureCredentials(rest);
      secureCredentials = rest;
    } catch (error) {
      slog(`orphaned AssemblyAI key not removed: ${error?.message ?? error}`);
    }
  }
  if (app.isPackaged) {
    await secureWorkspaceConfig();
  }
  secureCredentialState = createSecureCredentialState(secureCredentials, saveSecureCredentials, {
    writable: !credentialStoreUnavailable,
  });
  secureCredentials = secureCredentialState.read();

  desktopPrefs = nativeText.prefs;
  registerDesktopPrefs({
    ipcMain,
    prefs: desktopPrefs,
    frame: { made: () => windowFrameMade, restarts: false, changed: () => void broadcastDesktopCapabilities() },
    languageChanged: (language, sender) => {
      for (const win of appWindows()) if (!win.isDestroyed() && win.webContents !== sender) win.webContents.send("desktop-language:changed", language);
    },
    onLanguage: (language) => { if (nativeText.set(language)) applyNativeLanguage(); },
    onShown: (language, sender) => { if (sender === mainWindow?.webContents && nativeText.follow(language)) applyNativeLanguage(); },
    page: (event) => (senderIsLocal(event) ? "local" : (workspaceSenderAllowed(event, mainWindow?.webContents, environmentsState, rendererOrigin()) ? "server" : null)),
  });

  const precreatedPort = SERVER_PORT;
  let precreatedWindow = null;
  if (app.isPackaged) {
    if (!hiddenStart && !activeRemote(environmentsState)) {
      // Spin up the hidden BrowserWindow (renderer + GPU) in parallel with the server boot.
      precreatedWindow = createWindow({ deferNavigation: true });
    }
    const booted = await startServerPackaged();
    if (!booted && !desktopShutdownStarted && bootDataDir !== desktopDataDir()) {
      slog(`boot environment ${bootDataDir} did not start; falling back to the default data dir`);
      persistEnvironments({ ...environmentsState, activeId: LOCAL_ID });
      try {
        desktopDataDirLease?.release();
      } catch (error) {
        slog(`boot fallback lease release failed: ${error?.message ?? error}`);
      }
      desktopDataDirLease = null;
      try {
        desktopDataDirLease = acquireDataDirLease(desktopDataDir(), {
          t: nativeT,
          legacyDataDir: legacyDesktopDataDirs(),
        });
        runningDataDir = desktopDataDir();
      } catch (error) {
        dialog.showErrorBox(
          nativeT("native.boot.unsafe.title"),
          error?.message ?? nativeT("native.boot.unsafe.fallback"),
        );
        app.quit();
        return;
      }
      if (showBootFailure(dialog, nativeT, { retried: await startServerPackaged(), folder: bootDataDir })) app.quit();
    }
    if (!serverReady && !desktopShutdownStarted) serverSupervisor.startLater(startServerPackaged);
  } else {
    const { createDevPaneBridgeClient } = await import("./dev-pane-bridge.mjs");
    devPaneBridge = createDevPaneBridgeClient({
      dataDir: desktopDataDir(),
      browserPanes,
      log: slog,
    });
    await devPaneBridge.start();
  }
  if (desktopShutdownStarted) return;

  setLocalOrigin(rendererOrigin());

  appPermissions = appPermissionHandlers({
    rendererOrigin,
    mainContents: () => (mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null),
    activeRemoteOrigin: () => activeEnvironment(environmentsState)?.origin ?? null,
    activeRemoteMicrophone: () => activeEnvironment(environmentsState)?.microphone === true,
    askRemoteMicrophone,
  });
  session.defaultSession.setPermissionRequestHandler(appPermissions.request);
  session.defaultSession.setPermissionCheckHandler(appPermissions.check);

  if (!hiddenStart) {
    if (precreatedWindow && !precreatedWindow.isDestroyed()) {
      if (SERVER_PORT === precreatedPort) {
        if (serverReady) serverUnavailableWindows.delete(precreatedWindow);
        precreatedWindow.loadURL(
          serverReady
            ? `http://127.0.0.1:${SERVER_PORT}`
            : buildErrorPage({ allPortsOccupied: serverStartConflictOnly, logDir: LOG_DIR, keepTrying: alwaysOnHome.on() }, nativeText),
        );
      } else {
        precreatedWindow.destroy();
        createWindow();
      }
    } else {
      createWindow();
    }
  }
  if (serverReady) browserPaneOverlay.warm();
  alwaysOnHome.start(powerMonitor);
  autoUpdater.start();
  refreshApplicationMenu();
  openWindowForLink = () => {
    if (!mainWindow || mainWindow.isDestroyed()) createWindow();
  };
  app.on("activate", () => {
    if (desktopTray?.show()) return;
    if (startupScreen) {
      activateExistingWindow([startupScreen.window]);
      return;
    }
    if (!mainWindow || mainWindow.isDestroyed()) {
      openWindowForLink();
      return;
    }
    mainWindowCloseControl?.cancelPendingHide();
    activateExistingWindow([mainWindow]);
  });
}).finally(() => allWindowsClosedQuit.settleStartup());

const allWindowsClosedQuit = createAllWindowsClosedQuit({
  app,
  allWindows: () => appWindows(),
  stayOpen: () => hiddenStart || alwaysOnHome.on(),
});

let shutdownCleanedUp = false;
let signalQuitRequested = false;

const requestSignalQuit = () => {
  if (signalQuitRequested) return;
  signalQuitRequested = true;
  app.quit();
};
process.once("SIGINT", requestSignalQuit);
process.once("SIGTERM", requestSignalQuit);

let desktopCleanupPromise = null;
function performDesktopShutdownCleanup() {
  if (desktopCleanupPromise) return desktopCleanupPromise;
  devPaneBridge?.stop();
  desktopShutdownStarted = true;
  autoUpdater.stop();
  startupScreen?.dispose();
  const flushingPanes = Promise.race([
    browserPanes.flushCookies().catch((error) => slog(`browser pane cookie flush failed: ${error?.message ?? error}`)),
    new Promise((resolve) => setTimeout(resolve, 1_500).unref()),
  ]).finally(() => {
    browserPanes.closeAll();
  });
  const stoppingServer = serverSupervisor.shutdown();
  routineWake.stop();
  desktopCleanupPromise = Promise.all([
    flushingPanes,
    stoppingServer.then((stopped) => {
      if (!stopped) slog("server child did not stop before desktop exit; retaining the data-directory lease");
    }),
  ]).then(() => {
    shutdownCleanedUp = true;
  });
  return desktopCleanupPromise;
}

app.on("before-quit", (e) => {
  if (shutdownCleanedUp) {
    browserPanes.closeAll();
    return;
  }
  e.preventDefault();
  performDesktopShutdownCleanup().then(() => {
    app.quit();
  });
});

function releaseDesktopDataDirLease() {
  if (!desktopDataDirLease) return;
  try {
    desktopDataDirLease.release();
    desktopDataDirLease = null;
  } catch (error) {
    slog(`data-directory lease release failed: ${error?.message ?? error}`);
  }
}

// before-quit is too early (this app defers it); will-quit is Electron's last boundary, and the process hook covers app.exit().
app.on("will-quit", releaseDesktopDataDirLease);
app.on("will-quit", () => { desktopTray?.destroy(); linuxTray?.destroy(); });
process.once("exit", releaseDesktopDataDirLease);
