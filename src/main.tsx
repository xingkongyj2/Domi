import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { readSessionState } from "./lib/session";
import { productName } from "./lib/brand";
import { loadPageLanguage } from "./lib/language-preference";
import { applySkinChoice, migrateDefaultBrandSkin, readSkinChoice } from "./lib/skins";
import { applyChatWidth, readChatWidth } from "./lib/chat-width";
import { applyFont, readFont } from "./lib/fonts";
import { applySoftwareRendering } from "./lib/software-rendering";
import { loadTheme, startTheme } from "./lib/theme/runtime";
import { settleInterfaceMode } from "./lib/new-look";
import { PageBoundary } from "./components/PageBoundary";
import { forgetEndedSession } from "./lib/session-ended";
import { startDesktopLaunchMarks } from "./lib/launch-marks";
import "./styles.css";

// Before first paint; settleInterfaceMode must run before applySkin writes omb-skin.
settleInterfaceMode();
migrateDefaultBrandSkin();
applySkinChoice(readSkinChoice());
applyFont(readFont());
applySoftwareRendering();
applyChatWidth(readChatWidth());
startTheme();
const pageLanguage = loadPageLanguage();

const PAGES_WITHOUT_THE_APP = new Set(["/local-app"]);
const loadApp = () => import("./App").catch((error: unknown) => ({ default: (): never => { throw error; } }));
const appPage = PAGES_WITHOUT_THE_APP.has(location.pathname) ? null : loadApp();
if (appPage) startDesktopLaunchMarks();

async function chooseRoot(): Promise<React.ReactNode> {
  await readSessionState().catch(() => {});
  forgetEndedSession();
  if (location.pathname === "/local-app") {
    const { LocalAppWindow } = await import("./local-app-window");
    await pageLanguage;
    return <LocalAppWindow id={new URLSearchParams(location.search).get("id") ?? ""} />;
  }
  const { default: App } = await (appPage ?? loadApp());
  void loadTheme();
  return <App />;
}

document.title = productName();
void Promise.all([chooseRoot(), pageLanguage]).then(([root]) => {
  createRoot(document.getElementById("root")!).render(<StrictMode><PageBoundary>{root}</PageBoundary></StrictMode>);
});
