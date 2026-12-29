import { Check, Link2 } from "lucide-react";
import { launcherLink } from "../../../electron/app-link.mjs";
import { useCopyFeedback } from "@/lib/copy-text";
import { t } from "@/lib/i18n";

export function websiteUrl(id: string) {
  const url = new URL("/local-app", window.location.origin);
  url.searchParams.set("id", id);
  return url.href;
}

export function WebsiteLink({ id }: { id: string }) {
  const desktop = Boolean(window.ogb?.localApps);
  const { state, copy } = useCopyFeedback(desktop ? launcherLink(id) : websiteUrl(id));
  const label = t(state === "copied" ? "websites.copied" : state === "failed" ? "websites.copyFailed" : "websites.copy");
  return (
    <button type="button" onClick={copy} className="ui-button ui-button-md touch:min-h-10" aria-label={label}
      title={t(desktop ? "websites.copyDesktop" : "websites.copyBrowser")}>
      {state === "copied" ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
      <span role="status" className="max-sm:sr-only">{label}</span>
    </button>
  );
}
