import { SettingsWindow, type SettingsWindowProps } from "./settings/SettingsWindow";

export function SettingsModal(props: SettingsWindowProps = {}) {
  return <SettingsWindow {...props} />;
}
