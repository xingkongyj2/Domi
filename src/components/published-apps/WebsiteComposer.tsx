import { Check, Globe, X } from "lucide-react";
import { isWebsiteBuilder } from "../../../shared/default-bot";
import { t } from "@/lib/i18n";
import type { WebsiteDraft } from "@/lib/drafts";
import type { Bot, InstanceInfo } from "@/state/store";
import type { SidebarMenuItem } from "../SidebarPopoverMenu";

export function canBuildWebsite(bot: Bot, instances: readonly InstanceInfo[]): boolean {
  return isWebsiteBuilder(bot) && !bot.toolsOff?.includes("pages") && instances.some((one) => one.instanceId === bot.modelSelection?.instanceId && one.capabilities?.agentsMcp);
}

export function websiteItems(active: boolean, toggle: () => void): SidebarMenuItem[] {
  return [{
    key: "website", icon: <Globe size={16} aria-hidden="true" />, label: t("websites.create"), onSelect: toggle, active,
    trailing: active ? <Check size={16} className="text-accent" aria-hidden="true" /> : undefined,
  }];
}

const ideas = ["portfolio", "shop", "event"] as const;

export function WebsiteComposer({ draft, onCancel, onExample, available }: {
  draft: WebsiteDraft;
  onCancel(): void;
  onExample?: (text: string) => void;
  available: boolean;
}) {
  const creating = draft.website === "new";
  const name = creating ? t("websites.create") : draft.name ? t("websites.editName", { name: draft.name }) : t("websites.edit");
  return (
    <div data-website-mode={draft.website} className="mb-2 flex min-w-0 flex-wrap items-center gap-2">
      <button type="button" title={name} aria-label={t("websites.cancel")} onClick={onCancel}
        className="ui-pill max-w-full gap-1.5 text-ink touch:min-h-10">
        <Globe size={14} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 truncate" dir="auto">{name}</span>
        <X size={14} aria-hidden="true" className="shrink-0" />
      </button>
      {!available ? <p role="alert" className="text-[13px] text-danger">{t("websites.unavailable")}</p>
        : creating && onExample ? ideas.map((idea) => (
          <button type="button" key={idea} className="ui-pill touch:min-h-10" onClick={() => onExample(t(`websites.${idea}.prompt`))}>
            {t(`websites.${idea}.name`)}
          </button>
        )) : <span className="text-[12px] text-ink-secondary">{t(creating ? "websites.autoSave" : "websites.revise")}</span>}
    </div>
  );
}
