import { t } from "@/lib/i18n";

export type PlaceKind = "computer" | "server";

export interface SettingsPlace {
  name: string;
  kind: PlaceKind;
  color: string | null;
  /** a renamed workspace of this computer's own draws its initials */
  named: boolean;
}

export function useSettingsPlace(): SettingsPlace {
  return { name: t("rail.thisComputer"), kind: "computer", color: null, named: false };
}
