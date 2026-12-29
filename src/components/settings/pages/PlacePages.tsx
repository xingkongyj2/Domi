import { t } from "@/lib/i18n";
import { productName } from "@/lib/brand";
import { skillsLibraryEnabled } from "@/lib/feature-flags";
import { useStoreSelector } from "@/state/store-select";
import { AiProvidersPanel } from "../../AiProvidersPanel";
import { CacheKeepWarmSettings } from "../../CacheKeepWarmSettings";
import { DefaultBotSettings } from "../../NewBotDialog";
import { ProfileFields } from "../../ProfileSettings";
import { RoomTurnTimeoutSettings } from "../../RoomTurnTimeoutSettings";
import { Card, SettingsGroup, SettingsRows } from "../../SettingsPrimitives";
import { SkillsSection } from "../../SkillsSection";
import { ThreadConcurrencySettings } from "../../ThreadConcurrencySettings";
import { ExperimentalFeaturesRow, NewBotEffortRow } from "../../AppSettingsRows";
import { useSettingsShell } from "../settings-shell";

export function AiPage() {
  return <AiProvidersPanel />;
}

export function BotsPage() {
  const { ctx } = useSettingsShell();
  const config = useStoreSelector((state) => state.config);
  return <>
    <SettingsGroup label={t("settings.bots.aboutYou")} block="about-you"
      footnote={ctx.here || !ctx.desktop ? t("settings.bots.aboutYouHome", { app: productName() }) : undefined}>
      <Card><ProfileFields /></Card>
    </SettingsGroup>
    <SettingsGroup label={t("settings.bots.newBots")} block="new-bots">
      <SettingsRows><NewBotEffortRow /><DefaultBotSettings simple /></SettingsRows>
    </SettingsGroup>
    <SettingsGroup label={t("settings.simple.more.limits")} block="limits">
      <SettingsRows selectWidth={160}>
        <div data-settings-block="group-turns" className="contents"><RoomTurnTimeoutSettings /></div>
        <ThreadConcurrencySettings />
        <div data-settings-block="keep-warm" className="contents"><CacheKeepWarmSettings /></div>
      </SettingsRows>
    </SettingsGroup>
    {skillsLibraryEnabled(config) && <div data-settings-block="skills"><SkillsSection /></div>}
    <div data-settings-block="early"><ExperimentalFeaturesRow /></div>
  </>;
}
