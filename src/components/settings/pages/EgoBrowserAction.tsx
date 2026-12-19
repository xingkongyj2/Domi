import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Download } from "lucide-react";
import { t } from "@/lib/i18n";

type BrowserState = Awaited<ReturnType<NonNullable<NonNullable<Window["ogb"]>["egoBrowser"]>["state"]>>;

export function EgoBrowserAction() {
  const bridge = window.ogb?.egoBrowser;
  const [state, setState] = useState<BrowserState | "checking" | "unknown">("checking");
  const [failed, setFailed] = useState(false);
  const revision = useRef(0);
  const busy = useRef(false);

  const check = useCallback(async () => {
    if (!bridge || busy.current) return;
    const id = ++revision.current;
    const result = await bridge.state().catch(() => "unknown" as const);
    if (id === revision.current) setState(result);
  }, [bridge]);

  useEffect(() => {
    void check();
    window.addEventListener("focus", check);
    return () => {
      revision.current++;
      window.removeEventListener("focus", check);
    };
  }, [check]);

  useEffect(() => {
    if (state !== "installing") return;
    const timer = window.setInterval(() => void check(), 1500);
    return () => window.clearInterval(timer);
  }, [check, state]);

  async function install() {
    if (!bridge || busy.current) return;
    busy.current = true;
    const id = ++revision.current;
    setState("installing");
    setFailed(false);
    try {
      await bridge.install();
    } catch {
      if (id === revision.current) setFailed(true);
    } finally {
      busy.current = false;
    }
    if (id !== revision.current) return;
    const result = await bridge.state().catch(() => "unknown" as const);
    if (id === revision.current) {
      setState(result);
      setFailed(result === "missing");
    }
  }

  if (!bridge) return <a className="ui-button ui-button-sm ui-button-pill" href="https://lite.ego.app/zh-cn/download" target="_blank" rel="noreferrer">{t("skillMarket.ego.download")}</a>;
  if (state === "installed") return (
    <span role="status" className="inline-flex items-center gap-1 rounded-full bg-ink/[0.06] px-2.5 py-1 text-[12px] font-medium text-ink-secondary">
      <Check size={13} className="text-success" aria-hidden="true" />{t("skillMarket.ego.installed")}
    </span>
  );
  if (state === "checking" || state === "installing" || state === "unsupported") {
    return <span role="status" className="text-[12px] text-ink-secondary">{t(`skillMarket.ego.${state}`)}</span>;
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {(failed || state === "unknown") && <span role="alert" className="text-[12px] text-danger">{t(state === "unknown" ? "skillMarket.ego.checkFailed" : "skillMarket.ego.failed")}</span>}
      {state === "unknown" ? (
        <button type="button" className="ui-button ui-button-sm ui-button-pill" onClick={() => void check()}>{t("skillMarket.ego.retry")}</button>
      ) : (
        <button type="button" className="ui-button ui-button-sm ui-button-pill ui-button-primary" onClick={() => void install()}>
          <Download size={13} aria-hidden="true" />{t("skillMarket.ego.install")}
        </button>
      )}
    </div>
  );
}
