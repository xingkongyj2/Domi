import { useMemo } from "react";
import { appVersion } from "@/lib/app-links";
import { savedStepsHere, skillsLibraryEnabled } from "@/lib/feature-flags";
import { t } from "@/lib/i18n";
export { useSettingsPlace, type PlaceKind, type SettingsPlace } from "./settings-place";
import { useAdvancedMode } from "@/lib/interface-mode";
import { useStoreSelector } from "@/state/store-select";
import type { SettingsContext } from "./settings-index";

export function useSettingsContext(): SettingsContext {
  const config = useStoreSelector((state) => state.config);
  const advanced = useAdvancedMode();
  const ogb = typeof window === "undefined" ? undefined : window.ogb;
  const desktop = Boolean(ogb);
  const skills = skillsLibraryEnabled(config), savedSteps = savedStepsHere(config);
  return useMemo(() => ({ desktop, here: true, home: true, client: false, admin: true, places: false, environments: false, skills, advanced, savedSteps }),
    [desktop, skills, advanced, savedSteps]);
}

export interface OtherPlace {
  key: string;
  name: string;
  kind: "computer" | "server";
  color: string | null;
  open: () => void;
}

export function useOtherPlaces(_page?: string): OtherPlace[] {
  return [];
}

export const versionLine = (version = appVersion()): string => t("settings.overview.version", { version });
