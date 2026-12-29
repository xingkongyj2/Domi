import { useState } from "react";
import { productName } from "@/lib/brand";
import { t } from "@/lib/i18n";
import { useStoreDispatch } from "@/state/store-select";
import { AboutDialog } from "../../AboutDialog";
import { HelpCenterDialog } from "../../HelpCenterDialog";
import { ChatWidthRow, FontRow, SidebarToolsLayoutRow } from "../../AppearanceSelectRows";
import {
  ColorUserBubblesRow, FollowUpRow, PinnedCirclesRow, ReplayTourRow, SendKeyRow, ShowThreadsRow,
  ToolCallsRow, UniversalPinsRow,
} from "../../AppSettingsRows";
import { CustomThemesSettings } from "../../CustomThemesSettings";
import { NotificationRows } from "../../NotificationSettingsRows";
import { OpenAtLoginRow } from "../../OpenAtLoginRow";
import { PinnedPanelsSettings } from "../../PinnedPanelsSettings";
import { SettingRow, SettingsGroup, SettingsLinkRow, SettingsRows, Switch } from "../../SettingsPrimitives";
import { SkinPicker } from "../../SkinPicker";
import { ThemeRow } from "../../ThemeRow";
import { useSettingsShell } from "../settings-shell";
import { InertRow } from "../inert";
import { WindowFrameRow } from "../../WindowFrameRow";
import { FeatureGroup } from "./FeatureGroup";

export function AppPage() {
  const { ctx } = useSettingsShell();
  const dispatch = useStoreDispatch();
  const [about, setAbout] = useState(false);
  const [helpCenter, setHelpCenter] = useState(false);
  return <>
    <SettingsGroup label={t("sidebar.menu.helpShort")} block="help">
      <SettingsRows>
        <SettingsLinkRow title={t("sidebar.menu.help")} onClick={() => setHelpCenter(true)} />
        <SettingsLinkRow title={t("sidebar.menu.shortcuts")} onClick={() => { dispatch({ type: "toggleAppSettings", open: false }); dispatch({ type: "toggleShortcuts", open: true }); }} />
        {!ctx.client && <ReplayTourRow />}
        <div data-settings-block="about" className="contents">
          <SettingsLinkRow title={t("settings.app.about", { app: productName() })} onClick={() => setAbout(true)} />
        </div>
      </SettingsRows>
    </SettingsGroup>
    <HelpCenterDialog open={helpCenter} onClose={() => setHelpCenter(false)} />
    <AboutDialog open={about} onClose={() => setAbout(false)} />
  </>;
}

export function GeneralPage() {
  const { ctx } = useSettingsShell();
  const [autoStart, setAutoStart] = useState<boolean>();
  return <>
    <SettingsGroup label={t("settings.simple.group.typing")} block="typing">
      <SettingsRows selectWidth={208}>
        <SendKeyRow simple />
        <FollowUpRow simple />
      </SettingsRows>
    </SettingsGroup>
    <SettingsGroup label={t("notifications.title")} block="notifications">
      <SettingsRows><NotificationRows /></SettingsRows>
    </SettingsGroup>
    {!ctx.client && <FeatureGroup onAutoStartChange={setAutoStart} />}
    {ctx.desktop && !ctx.client && (
      <SettingsGroup label={t("settings.general.startup")} block="startup">
        <SettingsRows>
          {window.ogb?.openAtLogin
            ? <OpenAtLoginRow simple autoStart={autoStart} />
            : <InertRow title={t("settings.openAtLogin.title")} control={<Switch checked={false} tabIndex={-1} aria-label={t("settings.openAtLogin.title")} />} />}
        </SettingsRows>
      </SettingsGroup>
    )}
  </>;
}

function ThemePickerRow({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <SettingRow title={t("settings.theme.title")}>
      <button type="button" className="ui-button" aria-expanded={open} data-settings-themes="" onClick={onToggle}>{t(open ? "settings.appearance.hideThemes" : "settings.simple.themes.browse")}</button>
    </SettingRow>
  );
}

export function AppearancePage() {
  const { ctx, anchor } = useSettingsShell();
  const [themes, setThemes] = useState(anchor === "themes");
  return <>
    <SettingsGroup label={t("settings.appearance.look")} block="look">
      <SettingsRows>
        <ThemeRow simple />
        <ThemePickerRow open={themes} onToggle={() => setThemes((open) => !open)} />
        {themes && <div data-settings-block="themes" className="p-4"><SkinPicker /></div>}
        <ColorUserBubblesRow simple />
      </SettingsRows>
    </SettingsGroup>
    <CustomThemesSettings />
    <SettingsGroup label={t("settings.appearance.chat")} block="chat">
      <SettingsRows>
        {!ctx.client && <ToolCallsRow />}
        <ChatWidthRow />
        <FontRow />
      </SettingsRows>
    </SettingsGroup>
    <SettingsGroup label={t("settings.appearance.layout")} block="appearance">
      <SettingsRows>
        <WindowFrameRow />
        <ShowThreadsRow />
        <SidebarToolsLayoutRow />
        <PinnedCirclesRow />
        <UniversalPinsRow />
      </SettingsRows>
    </SettingsGroup>
    <PinnedPanelsSettings />
  </>;
}
