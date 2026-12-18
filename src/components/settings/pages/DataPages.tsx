import { t } from "@/lib/i18n";
import { AttachmentStorageSettings } from "../../AttachmentStorageSettings";
import { DataResetSettings } from "../../DataResetSettings";
import { ImportSettings } from "../../ImportSettings";
import { SettingsGroup, SettingsRows } from "../../SettingsPrimitives";
import { ThreadCleanupSettings } from "../../ThreadCleanupSettings";
import { WorkspaceBackupSettings } from "../../WorkspaceBackupSettings";
import { AdvancedPagePart } from "../AdvancedSection";
import { useSettingsShell } from "../settings-shell";

export function ImportExportPage() {
  return (
    <WorkspaceBackupSettings layout={({ importRow, exportRow }) => <>
      <SettingsGroup label={t("settings.data.bringIn")} block="bring-in">
        <ImportSettings>{importRow}</ImportSettings>
      </SettingsGroup>
      <SettingsGroup label={t("settings.data.takeOut")} block="take-out">
        <SettingsRows>{exportRow}</SettingsRows>
      </SettingsGroup>
      {exportRow && <DataResetSettings />}
    </>} />
  );
}

export function DataPage() {
  const { ctx } = useSettingsShell();
  return <>
    <AdvancedPagePart anchor="storage"><SettingsGroup label={t("settings.data.storage")} block="storage">
      <SettingsRows><AttachmentStorageSettings /></SettingsRows>
    </SettingsGroup></AdvancedPagePart>
    {ctx.advanced && <ThreadCleanupSettings />}
  </>;
}
