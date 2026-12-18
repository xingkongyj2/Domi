import { t } from "@/lib/i18n";
import { useStoreSelector } from "@/state/store-select";
import { DefaultBotSidebarRow } from "../../DefaultBotControls";
import { lazyScreen } from "../../lazy-screens";
import { SettingsGroup, SettingsLinkRow, SettingsRows } from "../../SettingsPrimitives";
import { AdvancedSection } from "../AdvancedSection";
import { useSettingsShell } from "../settings-shell";

const CustomDomainSettings = lazyScreen(
  "CustomDomainSettings",
  async () => (await import("../../CustomDomainSettings")).CustomDomainSettings,
);

export function OverviewPage() {
  const { ctx, place, go } = useSettingsShell();
  const engines = useStoreSelector((state) => state.instances.filter((instance) => instance.snapshot.state === "available").length);
  return <>
    <SettingsGroup label={t("settings.overview.glance")} block="glance">
      <SettingsRows>
        {!ctx.client && <SettingsLinkRow title={t("settings.group.ai")} onClick={() => go("ai", "providers")} data={{ "data-glance": "ai" }}
          value={engines > 0 ? t("settings.glance.aiReady", { count: engines }) : t("settings.glance.aiStart")} />}
      </SettingsRows>
    </SettingsGroup>
    <SettingsGroup label={t("settings.overview.sidebar")} block="sidebar">
      <SettingsRows><DefaultBotSidebarRow /></SettingsRows>
    </SettingsGroup>
    {place.kind === "server" && !ctx.client && <AdvancedSection anchor="address"><CustomDomainSettings /></AdvancedSection>}
  </>;
}
