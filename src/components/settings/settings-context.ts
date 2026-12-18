import { useMemo } from "react";
import { savedStepsHere, skillsLibraryEnabled } from "@/lib/feature-flags";
export { useSettingsPlace, type PlaceKind, type SettingsPlace } from "./settings-place";
import { useStoreSelector } from "@/state/store-select";
import type { SettingsContext } from "./settings-index";

export function useSettingsContext(): SettingsContext {
  const config = useStoreSelector((state) => state.config);
  const ogb = typeof window === "undefined" ? undefined : window.ogb;
  const desktop = Boolean(ogb);
  const skills = skillsLibraryEnabled(config), savedSteps = savedStepsHere(config);
  return useMemo(() => ({ desktop, here: true, home: true, client: false, admin: true, places: false, environments: false, skills, savedSteps }),
    [desktop, skills, savedSteps]);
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
