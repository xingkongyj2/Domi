import { t } from "@/lib/i18n";
import { productName } from "@/lib/brand";
import { skillsLibraryEnabled } from "@/lib/feature-flags";
import { useStoreSelector } from "@/state/store-select";
import { AutomaticRecoverySettings } from "../../AutomaticRecoverySettings";
import { AiProvidersPanel } from "../../AiProvidersPanel";
import { CacheKeepWarmSettings } from "../../CacheKeepWarmSettings";
import { DecisionModelSettings } from "../../DecisionModelSettings";
import { ImageGenerationSettings } from "../../ImageGenerationSettings";
import { DefaultBotSettings } from "../../NewBotDialog";
import { PlanUsage } from "../../PlanUsage";
import { ProfileFields } from "../../ProfileSettings";
import { RoomTurnTimeoutSettings } from "../../RoomTurnTimeoutSettings";
import { SavedStepsRow } from "../../SavedStepsRow";
import { Card, SettingsGroup, SettingsRows } from "../../SettingsPrimitives";
import { SkillsSection } from "../../SkillsSection";
import { ThreadConcurrencySettings } from "../../ThreadConcurrencySettings";
import { KeysPage } from "../../keys/KeysPage";
import { ExperimentalFeaturesRow, NewBotEffortRow } from "../../AppSettingsRows";
import { useSettingsShell } from "../settings-shell";

export function AiPage() {
  return <>
    <div data-settings-block="providers" className="scroll-mt-4">
      <AiProvidersPanel />
    </div>
    <PlanUsage />
    <SettingsGroup label={t("keys.section.helpers")} block="ai-keys">
      <KeysPage bare flat only={["helpers"]} />
    </SettingsGroup>
    <SettingsGroup label={t("settings.ai.backupModel")} block="backup-model"><AutomaticRecoverySettings /></SettingsGroup>
    <DecisionModelSettings />
    <ImageGenerationSettings />
  </>;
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

export function DesktopsPage() {
  const { ctx } = useSettingsShell();
  return <>
    {ctx.savedSteps && <SettingsGroup label={t("settings.desktops.automation")} block="automation"><SettingsRows><SavedStepsRow /></SettingsRows></SettingsGroup>}
  </>;
}
