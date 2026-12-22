import { readFileSync } from "node:fs";
import { DOMI_WORDMARK_SVG } from "./brand-mark.mjs";
import { fileURLToPath } from "node:url";
import nativeText from "./native-text.cjs";
import skinOverlay from "./skin-overlay.cjs";
import { applyWindowIcon } from "./win-icon.mjs";

const { DEFAULT_SKIN, isKnownSkin, skinIsLight } = skinOverlay;
const BRAND_NAME = "Domi";
const attribute = (value) => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

const paperImage = (name) => {
  const path = new URL(`./resources/paper-startup/${name}.webp`, import.meta.url);
  return `<img src="data:image/webp;base64,${readFileSync(path).toString("base64")}" alt="" draggable="false">`;
};

function paperScene() {
  const friend = (name) => `<div class="friend ${name}">${paperImage(name)}</div>`;
  const wave = (depth) => `<div class="paper ${depth}">${paperImage("paper-" + depth)}</div>`;
  return `<div class="scene" aria-hidden="true">
    ${friend("square")}${friend("spark")}${friend("bloom")}
    ${wave("back")}
    ${friend("tomato")}${friend("peak")}
    ${wave("middle")}
    <div class="lead"><div class="mochi">${paperImage("mochi")}
      <svg class="face" viewBox="-132 -132 264 264">
        <path class="lids" d="M-34 -11Q-24 0 -14 -11M14 -11Q24 0 34 -11"/>
        <g class="eyes"><g class="blink">
          <ellipse cx="-24" cy="-9" rx="10.3" ry="19.5"/><ellipse cx="24" cy="-9" rx="10.3" ry="19.5"/>
          <g fill="#fffdf1">
            <ellipse cx="-26" cy="-18" rx="2.8" ry="3.8"/><ellipse cx="22" cy="-18" rx="2.8" ry="3.8"/>
            <circle cx="-22.7" cy="-21" r=".95"/><circle cx="25.3" cy="-21" r=".95"/>
          </g>
        </g></g>
        <path class="smile" d="M-18 17Q-1 41 18 14"/>
        <ellipse class="yawn" cy="20" rx="5" ry="6"/>
      </svg>
    </div></div>
    ${wave("front")}
  </div>`;
}

export function startupScreenHtml(_iconPath, { t = nativeText.t, lang = nativeText.intlTag(), skin = DEFAULT_SKIN, updatedTo = null } = {}) {
  const appName = attribute(t("native.appName"));
  const loadingAria = attribute(updatedTo ? t("native.splash.updatedOpening", { version: `v${updatedTo}` }) : t("native.splash.openingWorkspace"));
  const badgeHtml = updatedTo ? `<div class="updated-pill"><span>${attribute(`v${updatedTo}`)}</span></div>` : "";
  const resolvedSkin = typeof skin === "string" && isKnownSkin(skin) ? skin : DEFAULT_SKIN;
  const colorScheme = skinIsLight(resolvedSkin) ? "light" : "dark";
  const css = readFileSync(new URL("./paper-startup.css", import.meta.url), "utf8");
  return `<!doctype html><html lang="${attribute(lang)}" data-skin="${resolvedSkin}"><head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="${colorScheme}">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
  <title>${appName}</title><style>${css}</style></head><body><main>
  <div role="progressbar" aria-label="${loadingAria}">${paperScene()}</div>
  <h1 class="brand" aria-label="${BRAND_NAME}">${DOMI_WORDMARK_SVG}
    <svg class="brand-smile" viewBox="0 0 141 16" aria-hidden="true">
      <path d="M8 1 Q65 27 135 -1" stroke="#ffc426" fill="none" stroke-linecap="round" stroke-width="5"/>
    </svg>
  </h1>
  <div class="message">${badgeHtml}<div class="status" role="status" aria-live="polite"></div></div>
  <button type="button" aria-label="${attribute(t("native.common.close"))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
  </main></body></html>`;
}

export function createStartupScreen({
  BrowserWindow, iconPath, workArea, platform = process.platform, isQuitting, onQuit,
  onHide, isHidden = () => false, onShow, onFinished, onReveal, log = null, t = nativeText.t, lang, skin = DEFAULT_SKIN, updatedTo = null,
}) {
  let disposed = false, revealed = false, fallback, resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const scale = workArea ? Math.min(1, workArea.width * 0.94 / 900, workArea.height * 0.92 / 560) : 1;
  const splash = new BrowserWindow({
    width: Math.round(900 * scale), height: Math.round(560 * scale), resizable: false, maximizable: false,
    fullscreenable: false, frame: false, transparent: true,
    backgroundColor: "#00000000", show: false, icon: iconPath,
    title: t("native.appName"), autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      preload: fileURLToPath(new URL("./startup-screen-preload.cjs", import.meta.url)),
    },
  });
  splash.setMenu(null);
  applyWindowIcon(splash, iconPath, { platform, log });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    clearTimeout(fallback);
    resolveReady();
    if (!splash.isDestroyed()) splash.destroy();
    onFinished?.();
  };
  splash.on("close", event => {
    if (disposed || isQuitting()) return;
    event.preventDefault();
    if (platform === "win32" && onHide) onHide(splash);
    else onQuit();
  });
  // Renderer window.close() bypasses BrowserWindow's cancellable close path, so the page asks for the native one.
  splash.webContents.on("ipc-message", (_event, channel) => {
    if (channel === "startup-screen:close" && !disposed) splash.close();
  });
  let shown = false;
  const showSplash = () => {
    if (shown || disposed || isQuitting()) return;
    shown = true; splash.show(); resolveReady();
  };
  splash.once("ready-to-show", showSplash);
  // Some Wayland compositors (COSMIC) never paint a hidden window, so ready-to-show never comes.
  splash.webContents.once("did-finish-load", () => {
    const grace = setTimeout(showSplash, 500);
    grace.unref?.();
  });
  splash.on("show", () => onShow?.(splash));
  splash.once("closed", resolveReady);
  // The splash stays until the main window replaces it: as the only window, destroying it would quit the app.
  splash.webContents.once("render-process-gone", resolveReady);
  let said = null;
  const say = () => {
    if (said === null || disposed || splash.isDestroyed()) return;
    void splash.webContents.executeJavaScript(`(() => { const line = document.querySelector('.status'); if (line) line.textContent = ${JSON.stringify(said)}; })()`).catch(() => {});
  };
  splash.webContents.on("did-finish-load", say);
  const startupFallback = setTimeout(resolveReady, 10_000);
  startupFallback.unref?.();
  void splash.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(startupScreenHtml(iconPath, { t, lang, skin, updatedTo })))
    .catch(resolveReady);
  const attach = (win, { maximized = false } = {}) => {
    const reveal = (via) => {
      if (revealed || win.isDestroyed() || isQuitting()) return;
      revealed = true;
      onReveal?.(isHidden() ? "hidden" : via);
      const minimized = !splash.isDestroyed() && splash.isMinimized();
      if (isHidden()) {
        win.setSkipTaskbar(true);
        win.hide();
        if (maximized) win.once("show", () => win.maximize());
      } else {
        if (maximized) win.maximize();
        if (minimized) { win.showInactive(); win.minimize(); }
        else { win.show(); win.focus(); }
      }
      dispose();
    };
    win.webContents.on("did-finish-load", () => {
      if (revealed || win.isDestroyed() || isQuitting()) return;
      void win.webContents.executeJavaScript(`new Promise(resolve => {
        const root = document.getElementById('root');
        if (!root || root.childElementCount) { resolve(); return; }
        const observer = new MutationObserver(() => {
          if (root.childElementCount) { observer.disconnect(); resolve(); }
        });
        observer.observe(root, { childList: true });
      })`).then(() => reveal("painted"), () => reveal("shown"));
    });
    win.webContents.once("render-process-gone", () => reveal("crashed"));
    win.once("show", () => { if (!revealed) { revealed = true; onReveal?.("shown"); dispose(); } });
    win.once("closed", dispose);
    fallback = setTimeout(() => reveal("timeout"), 10_000);
    fallback.unref?.();
  };
  /** Optional status line under the wordmark when startup waits on a specific host action. */
  const status = (text) => { said = String(text); say(); };
  return { ready, attach, dispose, status, window: splash };
}
