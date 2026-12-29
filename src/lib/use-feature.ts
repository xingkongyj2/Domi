import { skillBurgerEnabled, suggestedRepliesEnabled } from "@/lib/feature-flags";
import type { ConfigStatus } from "@/state/store";
import { useStoreSelector } from "@/state/store-select";

/** Stored in the place's config.json under `features.<name>`. */
export type Feature = "skillBurger" | "suggestedReplies";

const FEATURES: Record<Feature, (config: ConfigStatus | null | undefined) => boolean> = {
  skillBurger: skillBurgerEnabled,
  suggestedReplies: suggestedRepliesEnabled,
};

export function useFeature(name: Feature): boolean {
  return useStoreSelector((state) => FEATURES[name](state.config));
}
